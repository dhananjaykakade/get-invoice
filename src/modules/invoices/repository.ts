import "server-only";

import { createHash } from "node:crypto";
import { Pool, type PoolClient } from "pg";
import { evaluate, type ClientRule, type Invoice, type Template } from "./domain";
import { generateInvoice, type InvoiceGenerationSnapshot } from "./generation";

export class InvoiceError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}

let pool: Pool | undefined;

export async function transaction<T>(actor: string, work: (db: PoolClient) => Promise<T>) {
  const url = process.env.INVOICE_DATABASE_URL;
  if (!url) throw new InvoiceError(503, "WORKSPACE_UNAVAILABLE");
  pool ??= new Pool({ connectionString: url, max: 6, connectionTimeoutMillis: 4_000, idleTimeoutMillis: 10_000 });
  const db = await pool.connect();
  let discard = false;
  try {
    await db.query("begin");
    await db.query("set local role invoice_app; set local search_path = invoice_workbench, pg_catalog; set local statement_timeout = '6s'; set local idle_in_transaction_session_timeout = '50s'");
    await db.query("select set_config('invoice.actor', $1, true)", [actor]);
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

export type Agency = { id: string; name: string; role: "owner" | "billing" };
export type SavedTemplate = Template & { id: string; is_default: boolean };
export type RuleVersion = { client_key: string; version: number; requirements: ClientRule };
export type DirectoryRuleVersion = { client_id: string; version: number; requirements: ClientRule };
export type HistoryEntry = { id: string; number: string; version: number; created_at: string; client: string; pages: number };

export type Tenant = { actor: string; agency: string };

export async function requireMembership(db: PoolClient, tenant: Tenant, ownerOnly = false) {
  const { rows } = await db.query<{ role: string }>("select role from memberships where agency_id=$1 and user_id=$2 and active", [tenant.agency, tenant.actor]);
  if (!rows[0]) throw new InvoiceError(404, "AGENCY_NOT_FOUND");
  if (ownerOnly && rows[0].role !== "owner") throw new InvoiceError(403, "OWNER_REQUIRED");
}

export function normalizeClientKey(client: string) { return client.trim().toLowerCase(); }

export function listAgencies(actor: string) {
  return transaction(actor, async (db) => (await db.query<Agency>(
    "select a.id, a.name, m.role from agencies a join memberships m on m.agency_id=a.id where m.user_id=$1 and m.active order by a.name,a.id",
    [actor])).rows);
}

export function createAgency(actor: string, name: string) {
  return transaction(actor, async (db) => {
    await db.query("insert into agencies (owner_id,name) values ($1,$2) on conflict (owner_id) do nothing", [actor,name]);
    const { rows } = await db.query<{ id: string }>("select id from agencies where owner_id=$1", [actor]);
    const id = rows[0].id;
    await db.query("insert into memberships (agency_id,user_id,role) values ($1,$2,'owner') on conflict do nothing", [id,actor]);
    return { id };
  });
}

export function readCatalog(tenant: Tenant) {
  return transaction(tenant.actor, async (db) => {
    await requireMembership(db, tenant);
    const { rows: templates } = await db.query<SavedTemplate>("select id,name,settings,company,is_default from templates where agency_id=$1 order by is_default desc, name", [tenant.agency]);
    const { rows: rules } = await db.query<RuleVersion>("select distinct on (client_key) client_key,version,requirements from client_rules where agency_id=$1 order by client_key,version desc", [tenant.agency]);
    const { rows: directoryRules } = await db.query<DirectoryRuleVersion>("select distinct on (client_id) client_id,version,requirements from directory_client_rules where agency_id=$1 order by client_id,version desc", [tenant.agency]);
    const { rows: history } = await db.query<HistoryEntry>(`select v.id,i.number,v.version,v.created_at,v.snapshot #>> '{invoice,client,name}' as client,
      (v.snapshot->>'pages')::int as pages from versions v join invoices i on i.agency_id=v.agency_id and i.id=v.invoice_id
      where v.agency_id=$1 order by v.created_at desc, v.id desc`, [tenant.agency]);
    return { templates, rules, directoryRules, history };
  });
}

async function agencyLock(db: PoolClient, agency: string, section: string) {
  if (section === "versions") await db.query("set local statement_timeout = '42s'");
  await db.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [`invoice:${section}:${agency}`]);
  if (section === "versions") await db.query("set local statement_timeout = '6s'");
}

export async function event(db: PoolClient, tenant: Tenant, action: string, subject: string) {
  await db.query("insert into events (agency_id,actor_id,action,subject) values ($1,$2,$3,$4)", [tenant.agency,tenant.actor,action,subject]);
}

type TemplateChange = { action: "create"; template: Template } | { action: "update"; id: string; template: Template } |
  { action: "duplicate" | "rename"; id: string; name: string } | { action: "delete" | "default"; id: string };

export function changeTemplate(tenant: Tenant, change: TemplateChange) {
  return transaction(tenant.actor, async (db) => {
    await requireMembership(db, tenant, true);
    await agencyLock(db, tenant.agency, "templates");
    const template = "id" in change ? (await db.query<SavedTemplate>("select * from templates where agency_id=$1 and id=$2", [tenant.agency,change.id])).rows[0] : null;
    if ("id" in change && !template) throw new InvoiceError(404, "TEMPLATE_NOT_FOUND");

    switch (change.action) {
      case "create":
      case "duplicate": {
        const { rows } = await db.query<{ count: number }>("select count(*)::int from templates where agency_id=$1", [tenant.agency]);
        if (rows[0].count >= 30) throw new InvoiceError(409, "TEMPLATE_QUOTA");
        const value = change.action === "create" ? change.template : { ...template!, name: change.name };
        const added = await db.query<{ id: string }>("insert into templates (agency_id,name,settings,company) values ($1,$2,$3,$4) returning id", [tenant.agency,value.name,value.settings,value.company]);
        await event(db, tenant, "template.created", added.rows[0].id);
        return { id: added.rows[0].id };
      }
      case "update":
        await db.query("update templates set name=$3,settings=$4,company=$5 where agency_id=$1 and id=$2", [tenant.agency,change.id,change.template.name,change.template.settings,change.template.company]);
        await event(db, tenant, "template.updated", change.id);
        break;
      case "rename":
        await db.query("update templates set name=$3 where agency_id=$1 and id=$2", [tenant.agency,change.id,change.name]);
        await event(db, tenant, "template.renamed", change.id);
        break;
      case "delete":
        await db.query("delete from templates where agency_id=$1 and id=$2", [tenant.agency,change.id]);
        await event(db, tenant, "template.deleted", change.id);
        break;
      case "default":
        await db.query("update templates set is_default=false where agency_id=$1 and is_default and id<>$2", [tenant.agency,change.id]);
        await db.query("update templates set is_default=true where agency_id=$1 and id=$2", [tenant.agency,change.id]);
        await event(db, tenant, "template.default", change.id);
        break;
    }
    return { id: change.id };
  });
}

export function saveRule(tenant: Tenant, client: string, requirements: ClientRule) {
  return transaction(tenant.actor, async (db) => {
    await requireMembership(db, tenant, true);
    await agencyLock(db, tenant.agency, "rules");
    const key = normalizeClientKey(client);
    const { rows } = await db.query<{ count: number }>("select count(*)::int from client_rules where agency_id=$1", [tenant.agency]);
    if (rows[0].count >= 300) throw new InvoiceError(409, "RULE_QUOTA");
    const versioned = await db.query<{ version: number }>(`insert into client_rules (agency_id,client_key,version,requirements)
      select $1,$2,coalesce(max(version),0)+1,$3 from client_rules where agency_id=$1 and client_key=$2 returning version`, [tenant.agency,key,requirements]);
    await event(db, tenant, "rule.saved", key);
    return versioned.rows[0];
  });
}

export function saveDirectoryRule(tenant: Tenant, id: string, expectedVersion: number, requirements: ClientRule) {
  return transaction(tenant.actor, async (db) => {
    await requireMembership(db, tenant, true);
    await agencyLock(db, tenant.agency, "rules");
    const { rows: [client] } = await db.query<{ archived: boolean }>("select archived from clients where agency_id=$1 and id=$2 for share", [tenant.agency, id]);
    if (!client) throw new InvoiceError(404, "CLIENT_NOT_FOUND");
    if (client.archived) throw new InvoiceError(409, "CLIENT_ARCHIVED");
    const { rows: [previous] } = await db.query<{ version: number; unchanged: boolean }>(
      "select version, requirements = $3::jsonb as unchanged from directory_client_rules where agency_id=$1 and client_id=$2 order by version desc limit 1",
      [tenant.agency, id, requirements]);
    if (previous?.unchanged) return { version: previous.version };
    if ((previous?.version ?? 0) !== expectedVersion) throw new InvoiceError(409, "RULE_CHANGED");
    const { rows } = await db.query<{ count: number }>("select count(*)::int from directory_client_rules where agency_id=$1", [tenant.agency]);
    if (rows[0].count >= 300) throw new InvoiceError(409, "RULE_QUOTA");
    const version = (previous?.version ?? 0) + 1;
    await db.query("insert into directory_client_rules (agency_id,client_id,version,requirements) values ($1,$2,$3,$4)",
      [tenant.agency, id, version, requirements]);
    await event(db, tenant, "rule.saved", id);
    return { version };
  });
}

async function currentRule(db: PoolClient, agency: string, invoice: Invoice) {
  if (invoice.clientId) {
    const client = await db.query("select 1 from clients where agency_id=$1 and id=$2", [agency, invoice.clientId]);
    if (!client.rowCount) throw new InvoiceError(404, "CLIENT_NOT_FOUND");
    const { rows } = await db.query<DirectoryRuleVersion>("select client_id,version,requirements from directory_client_rules where agency_id=$1 and client_id=$2 order by version desc limit 1", [agency, invoice.clientId]);
    return rows[0] ?? null;
  }
  const { rows } = await db.query<RuleVersion>("select client_key,version,requirements from client_rules where agency_id=$1 and client_key=$2 order by version desc limit 1", [agency,normalizeClientKey(invoice.client.name)]);
  return rows[0] ?? null;
}

export function reviewDraft(tenant: Tenant, snapshot: InvoiceGenerationSnapshot) {
  return transaction(tenant.actor, async (db) => {
    await requireMembership(db, tenant);
    const rule = await currentRule(db, tenant.agency, snapshot.invoice);
    return { findings: evaluate(snapshot.invoice, rule?.requirements ?? null), totals: snapshot.totals };
  });
}

export function generateDraft(tenant: Tenant, generation: InvoiceGenerationSnapshot) {
  return transaction(tenant.actor, async (db) => {
    await requireMembership(db, tenant);
    await agencyLock(db, tenant.agency, "versions");
    const { invoice, rendererRevision: revision, totals } = generation;
    const rule = await currentRule(db, tenant.agency, invoice);
    const hash = createHash("sha256").update(JSON.stringify([revision, invoice, rule?.version ?? null])).digest("hex");
    const { rows: existing } = await db.query<{ id: string; version: number }>("select id,version from versions where agency_id=$1 and content_hash=$2", [tenant.agency,hash]);
    if (existing[0]) return { ...existing[0], reused: true };

    const { rows: quota } = await db.query<{ count: number; bytes: number }>("select count(*)::int as count, coalesce(sum(octet_length(pdf)+octet_length(tex)+octet_length(source_zip)+pg_column_size(snapshot)),0)::int as bytes from versions where agency_id=$1", [tenant.agency]);
    if (quota[0].count >= 100 || quota[0].bytes >= 25_000_000) throw new InvoiceError(409, "VERSION_QUOTA");

    const rendered = await generateInvoice(generation);
    const { rows: persisted } = await db.query<{ id: string }>("select id from invoices where agency_id=$1 and number=$2", [tenant.agency,invoice.number]);
    const invoiceId = persisted[0]?.id ?? (await db.query<{ id: string }>("insert into invoices (agency_id,number) values ($1,$2) returning id", [tenant.agency,invoice.number])).rows[0].id;
    const snapshot = JSON.stringify({ invoice, findings: evaluate(invoice, rule?.requirements ?? null), totals, pages: rendered.pages });
    if (quota[0].bytes + Buffer.byteLength(snapshot) + rendered.pdf.byteLength + Buffer.byteLength(rendered.tex) + rendered.zip.byteLength > 25_000_000) throw new InvoiceError(409, "VERSION_QUOTA");
    const legacyRule = rule && "client_key" in rule ? rule : null;
    const directoryRule = rule && "client_id" in rule ? rule : null;
    const result = await db.query<{ id: string; version: number }>(`insert into versions
      (agency_id,invoice_id,actor_id,version,content_hash,renderer_revision,client_key,rule_version,snapshot,pdf,tex,source_zip,client_id,directory_rule_version)
      select $1,$2,$3,coalesce(max(version),0)+1,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13
      from versions where agency_id=$1 and invoice_id=$2 returning id,version`,
    [tenant.agency,invoiceId,tenant.actor,hash,revision,legacyRule?.client_key ?? null,legacyRule?.version ?? null,snapshot,rendered.pdf,rendered.tex,rendered.zip,invoice.clientId ?? null,directoryRule?.version ?? null]);
    await event(db, tenant, "draft.generated", result.rows[0].id);
    return { ...result.rows[0], reused: false };
  });
}

export function readVersion(tenant: Tenant, id: string, format: "pdf" | "tex" | "zip" | "snapshot") {
  return transaction(tenant.actor, async (db) => {
    await requireMembership(db, tenant);
    const column = { pdf: "pdf", tex: "tex", zip: "source_zip", snapshot: "snapshot" }[format];
    const { rows } = await db.query<{ content: Buffer | string | { invoice: Invoice } }>(`select ${column} as content from versions where agency_id=$1 and id=$2`, [tenant.agency,id]);
    if (!rows[0]) throw new InvoiceError(404, "VERSION_NOT_FOUND");
    return rows[0].content;
  });
}
