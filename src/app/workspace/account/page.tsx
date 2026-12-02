import type { Metadata } from "next";
import { SignOutButton } from "../../../modules/auth/sign-out-button";
import { requireWorkspaceEmail } from "../../../modules/workspace/identity";

export const metadata: Metadata = { title: "Account" };
export const dynamic = "force-dynamic";

export default async function Account() {
  const email = await requireWorkspaceEmail();
  return (
    <section className="workspace-account" aria-labelledby="account-title">
      <h1 id="account-title">Account</h1>
      <p className="form-intro">You’re signed in as <strong>{email}</strong>.</p>
      <SignOutButton />
    </section>
  );
}
