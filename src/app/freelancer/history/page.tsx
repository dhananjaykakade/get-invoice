import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getFreelancerUserId } from "../../../modules/freelancer/auth";
import { InvoiceHistory } from "../../../modules/freelancer/history";
import { listFreelancerInvoices } from "../../../modules/invoices/documents";

export const metadata: Metadata = { title: "Invoice history" };

export default async function FreelancerHistoryPage() {
  const accountId = await getFreelancerUserId();
  if (!accountId) redirect("/freelancer/sign-in");

  const invoices = await listFreelancerInvoices(accountId).catch(() => {
    console.error(JSON.stringify({ event: "freelancer.history_failed", requestId: crypto.randomUUID() }));
    throw new Error("Invoice history is unavailable");
  });
  return <InvoiceHistory invoices={invoices} today={new Date().toISOString().slice(0, 10)} />;
}
