import { freelancerInvoicePost } from "../../../../modules/freelancer/http";
import { publishInvoiceDocument } from "../../../../modules/invoices/documents";

export const runtime = "nodejs";
export const POST = freelancerInvoicePost("publish", 6, (accountId, invoice) =>
  publishInvoiceDocument({ accountId, identity: "freelancer" }, invoice));
