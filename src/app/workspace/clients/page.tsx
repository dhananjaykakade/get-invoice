import type { Metadata } from "next";
import { ClientDirectory } from "../../../modules/clients/directory";
import { requireWorkspaceEmail } from "../../../modules/workspace/identity";
import "../../../modules/clients/clients.css";

export const metadata: Metadata = { title: "Clients" };
export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  await requireWorkspaceEmail();
  return <ClientDirectory />;
}
