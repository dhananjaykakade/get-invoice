import "server-only";

import type { PoolClient } from "pg";
import { InvoiceError, transaction } from "../invoices/database";
import { hasNoInvoiceBalance, type PaymentState } from "./payment-status";

export async function lockInvoicePayment(db: PoolClient, accountId: string, id: string) {
  await db.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [`freelancer:payment:${accountId}:${id}`]);
}

export async function currentInvoicePayment(db: PoolClient, accountId: string, id: string) {
  const { rows: [latest] } = await db.query<PaymentState>(`
    select paid, version from freelancer_invoice_payment_events
    where account_id=$1 and document_id=$2 order by version desc limit 1
  `, [accountId, id]);
  return latest ?? { paid: false, version: 0 };
}

export function setInvoicePayment(accountId: string, id: string, paid: boolean, expectedVersion: number) {
  return transaction(accountId, async (db) => {
    const { rows: [document] } = await db.query<{ balance: string }>(`
      select snapshot #>> '{totals,balance}' as balance
      from freelancer_invoice_documents where account_id=$1 and id=$2
    `, [accountId, id]);
    if (!document) throw new InvoiceError(404, "DOCUMENT_NOT_FOUND");

    if (hasNoInvoiceBalance(document.balance)) {
      if (!paid) throw new InvoiceError(409, "INVOICE_HAS_NO_BALANCE");
      return { paid: true, version: 0, changed: false };
    }

    await lockInvoicePayment(db, accountId, id);
    const current = await currentInvoicePayment(db, accountId, id);
    if (current.paid === paid) return { ...current, changed: false };
    if (current.version !== expectedVersion) throw new InvoiceError(409, "PAYMENT_CHANGED");

    const version = current.version + 1;
    await db.query(`
      insert into freelancer_invoice_payment_events (account_id, document_id, version, paid)
      values ($1,$2,$3,$4)
    `, [accountId, id, version, paid]);
    return { paid, version, changed: true };
  }, "freelancer");
}
