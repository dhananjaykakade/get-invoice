import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignOutButton } from "../../modules/auth/sign-out-button";
import { getVerifiedUser } from "../../modules/auth/supabase";

export const metadata: Metadata = { title: "Workspace" };
export const dynamic = "force-dynamic";

export default async function Workspace() {
  const user = await getVerifiedUser();
  if (!user?.email) redirect("/sign-in");

  return (
    <section className="workspace-content" aria-labelledby="workspace-title">
      <h1 id="workspace-title">You’re signed in</h1>
      <p className="form-intro">Signed in as <strong>{user.email}</strong>.</p>
      <SignOutButton />
    </section>
  );
}
