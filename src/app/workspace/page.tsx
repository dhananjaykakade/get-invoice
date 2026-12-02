import type { Metadata } from "next";
import { requireWorkspaceEmail } from "../../modules/workspace/identity";
import { InvoiceQueue } from "../../modules/workspace/invoice-queue";

export const metadata: Metadata = { title: "Invoice reviews" };
export const dynamic = "force-dynamic";

export default async function Workspace() {
  await requireWorkspaceEmail();
  return <InvoiceQueue />;
}
