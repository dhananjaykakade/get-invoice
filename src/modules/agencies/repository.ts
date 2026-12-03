import "server-only";

import { InvoiceError, requireMembership, transaction, type Tenant } from "../invoices/repository";
import type { AgencyMember, MembershipChange } from "./memberships";

export function listMembers(tenant: Tenant) {
  return transaction(tenant.actor, async (db) => {
    await requireMembership(db, tenant, true);
    const { rows } = await db.query<AgencyMember>("select * from list_agency_members($1)", [tenant.agency]);
    return rows;
  });
}

export function changeMembership(tenant: Tenant, change: MembershipChange) {
  return transaction(tenant.actor, async (db) => {
    await requireMembership(db, tenant, true);
    const target = change.action === "grant" ? [change.email, null, null] : [null, change.memberId, change.active];
    const { rows: [{ result }] } = await db.query<{ result: string }>(
      "select change_agency_member($1,$2,$3,$4) as result", [tenant.agency, ...target]);
    switch (result) {
      case "CHANGED": return { changed: true };
      case "UNCHANGED": return { changed: false };
      case "ACCOUNT_NOT_FOUND":
      case "MEMBER_NOT_FOUND": throw new InvoiceError(404, result);
      case "OWNER_PROTECTED": throw new InvoiceError(403, result);
      case "MEMBER_REVOKED": throw new InvoiceError(409, result);
      default: throw new Error("Unexpected membership result");
    }
  });
}
