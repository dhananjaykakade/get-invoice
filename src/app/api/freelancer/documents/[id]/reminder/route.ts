import type { NextRequest } from "next/server";
import { z } from "zod";
import { AuthRequestError, readBody } from "../../../../../../modules/auth/http";
import { getFreelancerAuthConfig, getFreelancerUserId } from "../../../../../../modules/freelancer/auth";
import { privateReply } from "../../../../../../modules/freelancer/http";
import { getReminderDelivery } from "../../../../../../modules/freelancer/reminder-mail";
import { finishReminder, previewReminder, reserveReminder } from "../../../../../../modules/freelancer/reminders";
import { InvoiceError } from "../../../../../../modules/invoices/database";

export const runtime = "nodejs";
const documentId = z.uuid().transform((id) => id.toLowerCase());
const reminderBody = z.strictObject({ key: documentId });

async function handle(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { requestId, headers, fail } = privateReply();

  try {
    const config = getFreelancerAuthConfig();
    if (!config) return fail(503, "AUTH_UNAVAILABLE");
    const accountId = await getFreelancerUserId();
    if (!accountId) return fail(401, "AUTH_REQUIRED");
    const id = documentId.safeParse((await params).id);
    if (!id.success) return fail(400, "INVALID_DOCUMENT_ID");

    if (request.method === "GET") {
      const message = await previewReminder(accountId, id.data);
      if (!getReminderDelivery()) return fail(503, "REMINDER_MAIL_UNAVAILABLE");
      return Response.json({ message }, { headers });
    }

    if (request.headers.get("origin") !== config.origin) return fail(403, "ORIGIN_FORBIDDEN");
    const { key } = reminderBody.parse(await readBody(request, 512));
    const deliver = getReminderDelivery();
    if (!deliver) return fail(503, "REMINDER_MAIL_UNAVAILABLE");
    const reservation = await reserveReminder(accountId, id.data, key);
    if (reservation.state !== "reserved") return Response.json({ state: reservation.state }, { headers });

    const state = await deliver(reservation.message, reservation.replyTo).catch(() => "unconfirmed" as const);
    await finishReminder(accountId, key, state);
    return Response.json({ state }, { headers });
  } catch (error) {
    if (error instanceof InvoiceError) return fail(error.status, error.code);
    if (error instanceof AuthRequestError) {
      if (error.code === "UNSUPPORTED_MEDIA_TYPE") return fail(415, error.code);
      if (error.code === "BODY_TOO_LARGE") return fail(413, error.code);
      return fail(400, "INVALID_REMINDER");
    }
    if (error instanceof z.ZodError) return fail(400, "INVALID_REMINDER");
    console.error(JSON.stringify({ event: "freelancer.reminder_failed", requestId }));
    return fail(503, "REMINDER_UNAVAILABLE");
  }
}

export const GET = handle;
export const POST = handle;
