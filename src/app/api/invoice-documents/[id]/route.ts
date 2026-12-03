import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getVerifiedUser } from "../../../../modules/auth/supabase";
import { invoiceAttachment, parseAttachmentFormat } from "../../../../modules/invoices/attachments";
import { InvoiceError } from "../../../../modules/invoices/database";
import { readInvoiceDocument } from "../../../../modules/invoices/documents";

export const runtime = "nodejs";
const documentId = z.uuid();

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const requestId = randomUUID();
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Request-Id": requestId,
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
  };
  const fail = (status: number, code: string) => Response.json({ error: { code, requestId } }, { status, headers });

  try {
    const user = await getVerifiedUser();
    if (!user) return fail(401, "AUTH_REQUIRED");
    const { id } = await context.params;
    if (!documentId.safeParse(id).success) return fail(400, "INVALID_DOCUMENT_ID");
    const format = parseAttachmentFormat(request.nextUrl.searchParams.get("format"));
    if (!format) return fail(400, "INVALID_DOWNLOAD_FORMAT");

    const content = await readInvoiceDocument({ accountId: user.id }, id, format);
    return invoiceAttachment(id, format, content, headers);
  } catch (error) {
    if (error instanceof InvoiceError) return fail(error.status, error.code);
    console.error(JSON.stringify({ event: "invoice_document.download_failed", requestId }));
    return fail(503, "DOWNLOAD_UNAVAILABLE");
  }
}
