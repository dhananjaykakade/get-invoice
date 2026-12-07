import type { NextRequest } from "next/server";
import { z } from "zod";
import { AuthRequestError, readBody } from "../../../../modules/auth/http";
import { getFreelancerAuthConfig, getFreelancerUserId } from "../../../../modules/freelancer/auth";
import { contactSchema, type SavedContact } from "../../../../modules/freelancer/contact-schema";
import { privateReply } from "../../../../modules/freelancer/http";
import { InvoiceError, transaction } from "../../../../modules/invoices/database";

export const runtime = "nodejs";
const maxClients = 200;

async function handle(request: NextRequest) {
  const { requestId, headers, fail } = privateReply();
  try {
    const config = getFreelancerAuthConfig();
    if (!config) return fail(503, "AUTH_UNAVAILABLE");
    const account = await getFreelancerUserId();
    if (!account) return fail(401, "AUTH_REQUIRED");

    if (request.method === "GET") {
      const contacts = await transaction(account, async (db) => {
        const { rows } = await db.query<SavedContact>(
          "select id, kind, details from freelancer_contacts where account_id=$1 order by details->>'name', id", [account]);
        return rows;
      }, "freelancer");
      return Response.json({ contacts }, { headers });
    }

    if (request.headers.get("origin") !== config.origin) return fail(403, "ORIGIN_FORBIDDEN");
    const contact = contactSchema.parse(await readBody(request, 8_192));
    await transaction(account, async (db) => {
      await db.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [`freelancer:contacts:${account}`]);
      if (contact.kind === "client") {
        const { rows: [usage] } = await db.query<{ count: number }>(
          "select count(*)::int as count from freelancer_contacts where account_id=$1 and kind='client' and id<>$2", [account, contact.id]);
        if (usage.count >= maxClients) throw new InvoiceError(409, "CONTACT_LIMIT");
      }
      await db.query(`insert into freelancer_contacts (account_id,id,kind,details) values ($1,$2,$3,$4)
        on conflict (account_id,id) do update set details=excluded.details
        where freelancer_contacts.details is distinct from excluded.details`, [account, contact.id, contact.kind, contact.details]);
    }, "freelancer");
    return Response.json({ contact }, { headers });
  } catch (error) {
    if (error instanceof z.ZodError) return fail(400, "INVALID_CONTACT");
    if (error instanceof AuthRequestError) {
      if (error.code === "UNSUPPORTED_MEDIA_TYPE") return fail(415, error.code);
      if (error.code === "BODY_TOO_LARGE") return fail(413, error.code);
      return fail(400, "INVALID_CONTACT");
    }
    if (error instanceof InvoiceError) return fail(error.status, error.code);
    console.error(JSON.stringify({ event: "freelancer.contacts_failed", requestId }));
    return fail(503, "CONTACTS_UNAVAILABLE");
  }
}

export const GET = handle;
export const PUT = handle;
