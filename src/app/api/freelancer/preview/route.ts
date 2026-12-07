import { freelancerInvoicePost } from "../../../../modules/freelancer/http";
import { previewInvoice } from "../../../../modules/invoices/generation";

export const runtime = "nodejs";
export const POST = freelancerInvoicePost("preview", 12, (_, invoice) => previewInvoice(invoice));
