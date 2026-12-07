import type { NextRequest } from "next/server";
import { z } from "zod";
import { getFreelancerAuthConfig, getFreelancerUserId } from "../../../../../modules/freelancer/auth";
import { privateReply } from "../../../../../modules/freelancer/http";
import { invoiceAttachment, parseAttachmentFormat } from "../../../../../modules/invoices/attachments";
import { InvoiceError } from "../../../../../modules/invoices/database";
import { readInvoiceDocument } from "../../../../../modules/invoices/documents";

export const runtime = "nodejs";
const documentId = z.uuid();

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { requestId, headers, fail } = privateReply();
  try {
    if (!getFreelancerAuthConfig()) return fail(503, "AUTH_UNAVAILABLE");
    const accountId = await getFreelancerUserId();
    if (!accountId) return fail(401, "AUTH_REQUIRED");
    const { id } = await context.params;
    if (!documentId.safeParse(id).success) return fail(400, "INVALID_DOCUMENT_ID");
    const format = parseAttachmentFormat(request.nextUrl.searchParams.get("format"));
    if (!format) return fail(400, "INVALID_DOWNLOAD_FORMAT");

    const content = await readInvoiceDocument({ accountId, identity: "freelancer" }, id, format);
    return invoiceAttachment(id, format, content, headers);
  } catch (error) {
    if (error instanceof InvoiceError) return fail(error.status, error.code);
    console.error(JSON.stringify({ event: "freelancer.download_failed", requestId }));
    return fail(503, "DOWNLOAD_UNAVAILABLE");
  }
}
