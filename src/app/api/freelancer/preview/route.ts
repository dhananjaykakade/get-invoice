import type { NextRequest } from "next/server";
import { z } from "zod";
import { AuthRequestError, readBody } from "../../../../modules/auth/http";
import { getFreelancerAuthConfig, getFreelancerUserId } from "../../../../modules/freelancer/auth";
import { invoiceGenerationSchema, previewInvoice } from "../../../../modules/invoices/generation";
import { RenderError } from "../../../../modules/invoices/renderer";

export const runtime = "nodejs";

const previewBody = z.strictObject({ invoice: invoiceGenerationSchema("finished") });
const requests = new Map<string, { count: number; until: number }>();

function consumePreview(userId: string) {
  const now = Date.now();
  for (const [id, entry] of requests) if (entry.until <= now) requests.delete(id);
  const current = requests.get(userId);
  if (current && current.count >= 12) return false;
  requests.set(userId, { count: (current?.count ?? 0) + 1, until: current?.until ?? now + 60_000 });
  return true;
}

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const headers = { "Cache-Control": "private, no-store", "X-Request-Id": requestId, "X-Content-Type-Options": "nosniff" };
  const fail = (status: number, code: string) => Response.json({ error: { code, requestId } }, { status, headers });

  try {
    const config = getFreelancerAuthConfig();
    if (!config) return fail(503, "AUTH_UNAVAILABLE");
    const userId = await getFreelancerUserId();
    if (!userId) return fail(401, "AUTH_REQUIRED");
    if (request.headers.get("origin") !== config.origin) return fail(403, "ORIGIN_FORBIDDEN");
    const { invoice } = previewBody.parse(await readBody(request, 1_080_000));
    if (!consumePreview(userId)) return fail(429, "RATE_LIMITED");
    return Response.json(await previewInvoice(invoice), { headers });
  } catch (error) {
    if (error instanceof z.ZodError) return fail(400, "INVALID_INPUT");
    if (error instanceof AuthRequestError) {
      if (error.code === "UNSUPPORTED_MEDIA_TYPE") return fail(415, error.code);
      if (error.code === "BODY_TOO_LARGE") return fail(413, error.code);
      return fail(400, "INVALID_INPUT");
    }
    if (error instanceof RenderError) return fail(error.code === "INVALID_IMAGE" || error.code === "PDF_LAYOUT_UNSUPPORTED" ? 422 : 503, error.code);
    console.error(JSON.stringify({ event: "freelancer.preview_failed", requestId }));
    return fail(503, "PREVIEW_UNAVAILABLE");
  }
}
