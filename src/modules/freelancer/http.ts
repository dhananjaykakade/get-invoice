import "server-only";

import type { NextRequest } from "next/server";
import { z } from "zod";
import { AuthRequestError, readBody } from "../auth/http";
import { InvoiceError } from "../invoices/database";
import { invoiceGenerationSchema, type InvoiceGenerationSnapshot } from "../invoices/generation";
import { RenderError } from "../invoices/renderer";
import { getFreelancerAuthConfig, getFreelancerUserId } from "./auth";

const invoiceBody = z.strictObject({ invoice: invoiceGenerationSchema("finished") });

export function privateReply() {
  const requestId = crypto.randomUUID();
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Request-Id": requestId,
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
  };
  return {
    requestId,
    headers,
    fail: (status: number, code: string) => Response.json({ error: { code, requestId } }, { status, headers }),
  };
}

export function freelancerInvoicePost(
  operation: "preview" | "publish",
  limit: number,
  work: (userId: string, invoice: InvoiceGenerationSnapshot) => Promise<unknown>,
) {
  const requests = new Map<string, { count: number; until: number }>();

  return async (request: NextRequest) => {
    const { requestId, headers, fail } = privateReply();
    try {
      const config = getFreelancerAuthConfig();
      if (!config) return fail(503, "AUTH_UNAVAILABLE");
      const userId = await getFreelancerUserId();
      if (!userId) return fail(401, "AUTH_REQUIRED");
      if (request.headers.get("origin") !== config.origin) return fail(403, "ORIGIN_FORBIDDEN");
      const { invoice } = invoiceBody.parse(await readBody(request, 1_080_000));

      const now = Date.now();
      for (const [id, entry] of requests) if (entry.until <= now) requests.delete(id);
      const current = requests.get(userId);
      if (current && current.count >= limit) return fail(429, "RATE_LIMITED");
      requests.set(userId, { count: (current?.count ?? 0) + 1, until: current?.until ?? now + 60_000 });

      return Response.json(await work(userId, invoice), { headers });
    } catch (error) {
      if (error instanceof z.ZodError) return fail(400, "INVALID_INPUT");
      if (error instanceof AuthRequestError) {
        if (error.code === "UNSUPPORTED_MEDIA_TYPE") return fail(415, error.code);
        if (error.code === "BODY_TOO_LARGE") return fail(413, error.code);
        return fail(400, "INVALID_INPUT");
      }
      if (error instanceof InvoiceError) return fail(error.status, error.code);
      if (error instanceof RenderError) return fail(error.code === "INVALID_IMAGE" || error.code === "PDF_LAYOUT_UNSUPPORTED" ? 422 : 503, error.code);
      console.error(JSON.stringify({ event: `freelancer.${operation}_failed`, requestId }));
      return fail(503, operation === "preview" ? "PREVIEW_UNAVAILABLE" : "PUBLISH_UNAVAILABLE");
    }
  };
}
