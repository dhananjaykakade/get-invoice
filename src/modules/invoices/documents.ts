import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { hasNoInvoiceBalance, type PaymentState } from "../freelancer/payment-status";
import type { AttachmentFormat } from "./attachments";
import { InvoiceError, transaction } from "./database";
import { generateInvoice, type InvoiceGenerationSnapshot } from "./generation";

type AccountContext = { accountId: string; identity?: "agency" | "freelancer" };
const documentTables = { agency: "invoice_documents", freelancer: "freelancer_invoice_documents" } as const;

const maxDocuments = 100;
const maxAccountBytes = 25_000_000;
const attachmentColumn = { pdf: "pdf", tex: "tex", zip: "source_zip" } as const;

async function findDocument(db: PoolClient, table: typeof documentTables[keyof typeof documentTables], accountId: string, hash: string) {
  const { rows } = await db.query<{ id: string }>(`select id from ${table} where account_id=$1 and content_hash=$2`, [accountId, hash]);
  return rows[0];
}

export async function publishInvoiceDocument({ accountId, identity = "agency" }: AccountContext, generation: InvoiceGenerationSnapshot) {
  const { invoice, presentation, rendererRevision, totals } = generation;
  if (presentation !== "finished") throw new InvoiceError(400, "FINISHED_DOCUMENT_REQUIRED");

  const hash = createHash("sha256").update(JSON.stringify([rendererRevision, invoice])).digest("hex");
  const table = documentTables[identity];
  const prior = await transaction(accountId, (db) => findDocument(db, table, accountId, hash), identity);
  if (prior) return { id: prior.id, reused: true };

  const { pdf, tex, zip, pages } = await generateInvoice(generation);
  const snapshot = JSON.stringify({ invoice, presentation, totals, pages });
  const artifactBytes = pdf.byteLength + Buffer.byteLength(tex) + zip.byteLength;

  return transaction(accountId, async (db) => {
    await db.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [`invoice:documents:${accountId}`]);
    const existing = await findDocument(db, table, accountId, hash);
    if (existing) return { id: existing.id, reused: true };

    const { rows: [usage] } = await db.query<{ count: number; bytes_with_snapshot: number }>(`select count(*)::int as count,
      (coalesce(sum(octet_length(pdf) + octet_length(tex) + octet_length(source_zip) + octet_length(snapshot::text)),0)
        + octet_length($2::jsonb::text))::int as bytes_with_snapshot
      from ${table} where account_id=$1`, [accountId, snapshot]);
    if (usage.count >= maxDocuments || usage.bytes_with_snapshot + artifactBytes > maxAccountBytes) throw new InvoiceError(409, "DOCUMENT_QUOTA");

    const { rows } = await db.query<{ id: string }>(`insert into ${table}
      (account_id, content_hash, renderer_revision, snapshot, pdf, tex, source_zip)
      values ($1,$2,$3,$4,$5,$6,$7) returning id`, [accountId, hash, rendererRevision, snapshot, pdf, tex, zip]);
    return { id: rows[0].id, reused: false };
  }, identity);
}

export function readInvoiceDocument({ accountId, identity = "agency" }: AccountContext, id: string, format: AttachmentFormat) {
  return transaction(accountId, async (db) => {
    const { rows } = await db.query<{ content: Buffer | string }>(`select ${attachmentColumn[format]} as content
      from ${documentTables[identity]} where account_id=$1 and id=$2`, [accountId, id]);
    if (!rows[0]) throw new InvoiceError(404, "DOCUMENT_NOT_FOUND");
    return rows[0].content;
  }, identity);
}

export type FreelancerInvoiceSummary = {
  id: string;
  number: string;
  client: string;
  invoiceDate: string;
  dueDate: string;
  savedAt: string;
  currency: string;
  total: string;
  payment: PaymentState;
  noBalance: boolean;
};

export function listFreelancerInvoices(accountId: string) {
  return transaction(accountId, async (db) => {
    const { rows } = await db.query<Omit<FreelancerInvoiceSummary, "savedAt" | "payment" | "noBalance"> & {
      savedAt: Date; balance: string; paid: boolean | null; version: number;
    }>(`
      select document.id, snapshot #>> '{invoice,number}' as number,
        snapshot #>> '{invoice,client,name}' as client,
        snapshot #>> '{invoice,invoiceDate}' as "invoiceDate",
        snapshot #>> '{invoice,dueDate}' as "dueDate",
        created_at as "savedAt", snapshot #>> '{invoice,currency}' as currency,
        snapshot #>> '{totals,total}' as total, snapshot #>> '{totals,balance}' as balance,
        payment.paid, coalesce(payment.version, 0) as version
      from freelancer_invoice_documents as document
      left join lateral (
        select paid, version from freelancer_invoice_payment_events
        where account_id=document.account_id and document_id=document.id order by version desc limit 1
      ) as payment on true
      where document.account_id=$1
      order by created_at desc, document.id desc
    `, [accountId]);
    return rows.map(({ savedAt, balance, paid, version, ...summary }): FreelancerInvoiceSummary => {
      const noBalance = hasNoInvoiceBalance(balance);
      return { ...summary, savedAt: savedAt.toISOString(), noBalance, payment: { paid: noBalance || paid === true, version } };
    });
  }, "freelancer");
}
