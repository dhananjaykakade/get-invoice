import type { Metadata } from "next";
import { AgencyMembers } from "../../../modules/agencies/members-view";
import { requireWorkspaceEmail } from "../../../modules/workspace/identity";
import "../../../modules/agencies/members.css";

export const metadata: Metadata = { title: "Agency members" };
export const dynamic = "force-dynamic";

export default async function MembersPage() {
  await requireWorkspaceEmail();
  return <AgencyMembers />;
}
