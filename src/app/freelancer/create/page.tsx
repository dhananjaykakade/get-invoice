import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getFreelancerUserId } from "../../../modules/freelancer/auth";
import { FreelancerEditor } from "../../../modules/freelancer/editor";
import "@astryxdesign/core/astryx.css";
import "@astryxdesign/theme-neutral/theme.css";

export const metadata: Metadata = { title: "Create invoice" };

export default async function CreateInvoicePage() {
  if (!await getFreelancerUserId()) redirect("/freelancer/sign-in");
  return <FreelancerEditor today={new Date().toISOString().slice(0, 10)} />;
}
