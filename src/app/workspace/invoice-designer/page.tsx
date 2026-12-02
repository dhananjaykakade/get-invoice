import type { Metadata } from "next";
import { InvoiceDesigner } from "../../../modules/invoices/editor";
import { requireWorkspaceEmail } from "../../../modules/workspace/identity";
import "../../../modules/invoices/editor.css";

export const metadata: Metadata = { title: "Invoice designer" };
export const dynamic = "force-dynamic";

export default async function InvoiceDesignerPage() {
  await requireWorkspaceEmail();
  return <InvoiceDesigner today={new Date().toISOString().slice(0, 10)} />;
}
