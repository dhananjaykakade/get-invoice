import type { NextRequest } from "next/server";
import { z } from "zod";
import { AuthRequestError, readBody } from "../../../../../../modules/auth/http";
import { getFreelancerAuthConfig, getFreelancerUserId } from "../../../../../../modules/freelancer/auth";
import { privateReply } from "../../../../../../modules/freelancer/http";
import { setInvoicePayment } from "../../../../../../modules/freelancer/payments";
import { InvoiceError } from "../../../../../../modules/invoices/database";

export const runtime = "nodejs";
const documentId = z.uuid().transform((id) => id.toLowerCase());
const paymentBody = z.strictObject({ paid: z.boolean(), expectedVersion: z.int().min(0).max(2_147_483_647) });

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { requestId, headers, fail } = privateReply();

  try {
    const config = getFreelancerAuthConfig();
    if (!config) return fail(503, "AUTH_UNAVAILABLE");
    const accountId = await getFreelancerUserId();
    if (!accountId) return fail(401, "AUTH_REQUIRED");
    if (request.headers.get("origin") !== config.origin) return fail(403, "ORIGIN_FORBIDDEN");
    const id = documentId.safeParse((await params).id);
    if (!id.success) return fail(400, "INVALID_DOCUMENT_ID");
    const input = paymentBody.parse(await readBody(request, 512));
    return Response.json(await setInvoicePayment(accountId, id.data, input.paid, input.expectedVersion), { headers });
  } catch (error) {
    if (error instanceof InvoiceError) return fail(error.status, error.code);
    if (error instanceof AuthRequestError) {
      if (error.code === "UNSUPPORTED_MEDIA_TYPE") return fail(415, error.code);
      if (error.code === "BODY_TOO_LARGE") return fail(413, error.code);
      return fail(400, "INVALID_PAYMENT");
    }
    if (error instanceof z.ZodError) return fail(400, "INVALID_PAYMENT");
    console.error(JSON.stringify({ event: "freelancer.payment_failed", requestId }));
    return fail(503, "PAYMENT_UNAVAILABLE");
  }
}
