import { NextRequest, NextResponse } from "next/server";
import { createAuthClient, getAuthConfig, isSessionCookie } from "./modules/auth/supabase";

export async function proxy(request: NextRequest) {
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

export const config = { matcher: ["/workspace/:path*", "/api/invoices/:path*"] };
