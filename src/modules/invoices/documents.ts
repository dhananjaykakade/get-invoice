import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import type { AttachmentFormat } from "./attachments";
import { InvoiceError, transaction } from "./database";
import { generateInvoice, type InvoiceGenerationSnapshot } from "./generation";

type AccountContext = { accountId: string };

const maxDocuments = 100;
const maxAccountBytes = 25_000_000;
const attachmentColumn = { pdf: "pdf", tex: "tex", zip: "source_zip" } as const;

async function findDocument(db: PoolClient, accountId: string, hash: string) {
  const { rows } = await db.query<{ id: string }>("select id from invoice_documents where account_id=$1 and content_hash=$2", [accountId, hash]);
  return rows[0];
}

export async function publishInvoiceDocument({ accountId }: AccountContext, generation: InvoiceGenerationSnapshot) {
  const { invoice, presentation, rendererRevision, totals } = generation;
  if (presentation !== "finished") throw new InvoiceError(400, "FINISHED_DOCUMENT_REQUIRED");

  const hash = createHash("sha256").update(JSON.stringify([rendererRevision, invoice])).digest("hex");
  const prior = await transaction(accountId, (db) => findDocument(db, accountId, hash));
  if (prior) return { id: prior.id, reused: true };

  const { pdf, tex, zip, pages } = await generateInvoice(generation);
  const snapshot = JSON.stringify({ invoice, presentation, totals, pages });
  const artifactBytes = pdf.byteLength + Buffer.byteLength(tex) + zip.byteLength;

  return transaction(accountId, async (db) => {
    await db.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [`invoice:documents:${accountId}`]);
    const existing = await findDocument(db, accountId, hash);
    if (existing) return { id: existing.id, reused: true };

    const { rows: [usage] } = await db.query<{ count: number; bytes_with_snapshot: number }>(`select count(*)::int as count,
      (coalesce(sum(octet_length(pdf) + octet_length(tex) + octet_length(source_zip) + octet_length(snapshot::text)),0)
        + octet_length($2::jsonb::text))::int as bytes_with_snapshot
      from invoice_documents where account_id=$1`, [accountId, snapshot]);
    if (usage.count >= maxDocuments || usage.bytes_with_snapshot + artifactBytes > maxAccountBytes) throw new InvoiceError(409, "DOCUMENT_QUOTA");

    const { rows } = await db.query<{ id: string }>(`insert into invoice_documents
      (account_id, content_hash, renderer_revision, snapshot, pdf, tex, source_zip)
      values ($1,$2,$3,$4,$5,$6,$7) returning id`, [accountId, hash, rendererRevision, snapshot, pdf, tex, zip]);
    return { id: rows[0].id, reused: false };
  });
}

export function readInvoiceDocument({ accountId }: AccountContext, id: string, format: AttachmentFormat) {
  return transaction(accountId, async (db) => {
    const { rows } = await db.query<{ content: Buffer | string }>(`select ${attachmentColumn[format]} as content
      from invoice_documents where account_id=$1 and id=$2`, [accountId, id]);
    if (!rows[0]) throw new InvoiceError(404, "DOCUMENT_NOT_FOUND");
    return rows[0].content;
  });
}
