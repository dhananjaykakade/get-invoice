import { Pool, type PoolClient } from "pg";

export class InvoiceError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}

let pool: Pool | undefined;

export async function transaction<T>(actor: string, work: (db: PoolClient) => Promise<T>, identity: "agency" | "freelancer" = "agency") {
  const url = process.env.INVOICE_DATABASE_URL;
  if (!url) throw new InvoiceError(503, "WORKSPACE_UNAVAILABLE");
  pool ??= new Pool({ connectionString: url, max: 6, connectionTimeoutMillis: 4_000, idleTimeoutMillis: 10_000 });
  const db = await pool.connect();
  let discard = false;
  try {
    await db.query("begin");
    await db.query("set local role invoice_app; set local search_path = invoice_workbench, pg_catalog; set local statement_timeout = '6s'; set local idle_in_transaction_session_timeout = '50s'");
    await db.query("select set_config('invoice.actor', $1, true), set_config('invoice.freelancer', $2, true)",
      identity === "freelancer" ? ["", actor] : [actor, ""]);
    const result = await work(db);
    await db.query("commit");
    return result;
  } catch (error) {
    try { await db.query("rollback"); } catch { discard = true; }
    if ((error as { code?: string }).code === "23505") throw new InvoiceError(409, "NAME_OR_VERSION_EXISTS");
    if ((error as { code?: string }).code === "57014") throw new InvoiceError(503, "WORKSPACE_BUSY");
    throw error;
  } finally {
    db.release(discard);
  }
}
