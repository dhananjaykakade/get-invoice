import "server-only";

import type { PoolClient } from "pg";
import { z } from "zod";
import { InvoiceError, transaction } from "../invoices/database";
import { hasNoInvoiceBalance } from "./payment-status";
import { currentInvoicePayment, lockInvoicePayment } from "./payments";
import { reminderMessage, type ReminderInvoice, type ReminderState } from "./reminder-message";

const recipientEmail = z.email();

async function readInvoice(db: PoolClient, accountId: string, id: string) {
  const { rows: [invoice] } = await db.query<ReminderInvoice>(`
    select snapshot #>> '{invoice,number}' as number, snapshot #>> '{invoice,client,name}' as client,
      snapshot #>> '{invoice,client,email}' as email, snapshot #>> '{invoice,company,name}' as company,
      snapshot #>> '{invoice,company,email}' as "companyEmail", snapshot #>> '{invoice,currency}' as currency,
      snapshot #>> '{totals,balance}' as balance, snapshot #>> '{invoice,dueDate}' as "dueDate"
    from freelancer_invoice_documents where account_id=$1 and id=$2
  `, [accountId, id]);
  if (!invoice) throw new InvoiceError(404, "DOCUMENT_NOT_FOUND");
  return invoice;
}

async function assertEligible(db: PoolClient, accountId: string, id: string, invoice: ReminderInvoice) {
  if (hasNoInvoiceBalance(invoice.balance) || (await currentInvoicePayment(db, accountId, id)).paid) {
    throw new InvoiceError(409, "INVOICE_PAID");
  }
  if (!recipientEmail.safeParse(invoice.email).success) throw new InvoiceError(409, "REMINDER_MISSING_EMAIL");

  const { rows: [recent] } = await db.query(`
    select 1 from freelancer_invoice_reminders where account_id=$1 and document_id=$2
      and state in ('pending','sent','unconfirmed') and created_at > now() - interval '24 hours'
    limit 1
  `, [accountId, id]);
  if (recent) throw new InvoiceError(429, "REMINDER_RECENT");
}

export function previewReminder(accountId: string, id: string) {
  return transaction(accountId, async (db) => {
    const invoice = await readInvoice(db, accountId, id);
    await assertEligible(db, accountId, id, invoice);
    return reminderMessage(invoice);
  }, "freelancer");
}

export function reserveReminder(accountId: string, id: string, key: string) {
  return transaction(accountId, async (db) => {
    const invoice = await readInvoice(db, accountId, id);
    await db.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [`freelancer:reminders:${accountId}`]);
    await lockInvoicePayment(db, accountId, id);

    const { rows: [prior] } = await db.query<{ documentId: string; state: ReminderState }>(`
      select document_id as "documentId",
        case when state='pending' and created_at < now() - interval '2 minutes' then 'unconfirmed' else state end as state
      from freelancer_invoice_reminders where account_id=$1 and request_key=$2
    `, [accountId, key]);
    if (prior) {
      if (prior.documentId !== id) throw new InvoiceError(409, "REMINDER_REQUEST_CONFLICT");
      return { state: prior.state } as const;
    }

    await assertEligible(db, accountId, id, invoice);
    const { rows: [usage] } = await db.query<{ count: number }>(`
      select count(*)::int as count from freelancer_invoice_reminders
      where account_id=$1 and created_at > now() - interval '1 hour'
    `, [accountId]);
    if (usage.count >= 20) throw new InvoiceError(429, "REMINDER_RATE_LIMIT");
    await db.query("insert into freelancer_invoice_reminders (account_id, document_id, request_key) values ($1,$2,$3)", [accountId, id, key]);
    return { state: "reserved", message: reminderMessage(invoice), replyTo: invoice.companyEmail } as const;
  }, "freelancer");
}

export function finishReminder(accountId: string, key: string, state: Exclude<ReminderState, "pending">) {
  return transaction(accountId, async (db) => {
    await db.query("update freelancer_invoice_reminders set state=$3 where account_id=$1 and request_key=$2 and state='pending'", [accountId, key, state]);
  }, "freelancer");
}
