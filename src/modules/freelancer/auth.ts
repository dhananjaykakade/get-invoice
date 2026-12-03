import "server-only";

import { auth } from "@clerk/nextjs/server";
import { configuredUrl } from "../auth/origin";

export function getFreelancerAuthConfig() {
  const { APP_ORIGIN, NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: publishableKey, CLERK_SECRET_KEY } = process.env;
  const app = configuredUrl(APP_ORIGIN);
  if (!app || !publishableKey || !CLERK_SECRET_KEY) return null;
  return { origin: app.origin, publishableKey };
}

export async function getFreelancerUserId() {
  if (!getFreelancerAuthConfig()) return null;
  const session = await auth();
  return session.isAuthenticated ? session.userId : null;
}
