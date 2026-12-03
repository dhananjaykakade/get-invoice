import "server-only";

import { InvoiceError, event, requireMembership, transaction, type Tenant } from "../invoices/repository";
import type { ClientChange, ClientRecord } from "./contracts";

const columns = 'id, name, address, email, tax_id as "taxId", archived, revision';

export function listClients(tenant: Tenant) {
  return transaction(tenant.actor, async (db) => {
    await requireMembership(db, tenant);
    const { rows } = await db.query<ClientRecord>(`select ${columns} from clients where agency_id = $1 order by archived, lower(name), id`, [tenant.agency]);
    return rows;
  });
}

export function changeClient(tenant: Tenant, change: ClientChange) {
  return transaction(tenant.actor, async (db) => {
    await requireMembership(db, tenant, true);
    if (change.action === "create") {
      const { name, address, email, taxId } = change.details;
      const { rows: [created] } = await db.query<ClientRecord>(
        `insert into clients (agency_id, name, address, email, tax_id) values ($1,$2,$3,$4,$5) returning ${columns}`,
        [tenant.agency, name, address, email, taxId]);
      await event(db, tenant, "client.created", created.id);
      return created;
    }

    const { rows: [current] } = await db.query<ClientRecord>(
      `select ${columns} from clients where agency_id = $1 and id = $2 for update`, [tenant.agency, change.id]);
    if (!current) throw new InvoiceError(404, "CLIENT_NOT_FOUND");
    if (change.action === "set_archived" && current.archived === change.archived) return current;
    if (current.revision !== change.revision) throw new InvoiceError(409, "CLIENT_CHANGED");

    if (change.action === "set_archived") {
      const { rows: [updated] } = await db.query<ClientRecord>(
        `update clients set archived=$3, revision=revision+1 where agency_id=$1 and id=$2 returning ${columns}`,
        [tenant.agency, current.id, change.archived]);
      await event(db, tenant, change.archived ? "client.archived" : "client.restored", updated.id);
      return updated;
    }

    if (current.archived) throw new InvoiceError(409, "CLIENT_ARCHIVED");
    const { name, address, email, taxId } = change.details;
    if (name === current.name && address === current.address && email === current.email && taxId === current.taxId) return current;
    const { rows: [updated] } = await db.query<ClientRecord>(
      `update clients set name=$3, address=$4, email=$5, tax_id=$6, revision=revision+1 where agency_id=$1 and id=$2 returning ${columns}`,
      [tenant.agency, current.id, name, address, email, taxId]);
    await event(db, tenant, "client.updated", updated.id);
    return updated;
  });
}
