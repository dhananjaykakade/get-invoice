import { clerkMiddleware } from "@clerk/nextjs/server";
import { type NextFetchEvent, NextRequest, NextResponse } from "next/server";
import { createAuthClient, getAuthConfig, isSessionCookie } from "./modules/auth/supabase";
import { getFreelancerAuthConfig } from "./modules/freelancer/auth";

export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const path = request.nextUrl.pathname;
  if (path === "/freelancer" || path.startsWith("/freelancer/") || path.startsWith("/api/freelancer/")) {
    const config = getFreelancerAuthConfig();
    const response = config
      ? await clerkMiddleware({ publishableKey: config.publishableKey, authorizedParties: [config.origin] })(request, event)
      : NextResponse.next();
    if (response instanceof Response) response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  const config = getAuthConfig();
  let response = NextResponse.next();

  if (config && request.cookies.getAll().some(({ name }) => isSessionCookie(name, config.cookieOptions.name))) {
    const client = createAuthClient(config, {
      getAll: () => request.cookies.getAll(),
      setAll(cookies, headers) {
        for (const { name, value } of cookies) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        for (const { name, value, options } of cookies) response.cookies.set(name, value, options);
      },
    });
    await client.auth.getClaims();
  }

  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/workspace/:path*", "/api/invoices/:path*", "/freelancer/:path*", "/api/freelancer/:path*"] };
