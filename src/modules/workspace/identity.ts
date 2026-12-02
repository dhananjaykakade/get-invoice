import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getVerifiedUser } from "../auth/supabase";

export const requireWorkspaceEmail = cache(async () => {
  const user = await getVerifiedUser();
  if (!user?.email) redirect("/sign-in");
  return user.email;
});
