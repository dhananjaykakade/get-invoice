import "server-only";

import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { cookies } from "next/headers";

function isLoopback(url: URL) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

function configuredUrl(value: string | undefined): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && !(isLoopback(url) && url.protocol === "http:")) return null;
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return url;
  } catch {
    return null;
  }
}

export function getAuthConfig() {
  const app = configuredUrl(process.env.APP_ORIGIN);
  const provider = configuredUrl(process.env.SUPABASE_URL);
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!app || !provider || !key) return null;

  const secure = app.protocol === "https:";
  return {
    origin: app.origin,
    providerUrl: provider.origin,
    localInbox: isLoopback(app) && isLoopback(provider) && provider.port === "54321"
      ? "http://127.0.0.1:54324/"
      : null,
    key,
    cookieOptions: {
      name: secure ? "__Host-invoice-session" : "invoice-session",
      path: "/",
      httpOnly: true,
      sameSite: "lax" as const,
      secure,
    },
  };
}

type AuthConfig = NonNullable<ReturnType<typeof getAuthConfig>>;

export function createAuthClient(config: AuthConfig, storage: CookieMethodsServer) {
  return createServerClient(config.providerUrl, config.key, {
    cookies: storage,
    cookieOptions: config.cookieOptions,
    global: {
      fetch(input, init) {
        const timeout = AbortSignal.timeout(5_000);
        const signal = init?.signal ? AbortSignal.any([timeout, init.signal]) : timeout;
        return fetch(input, { ...init, signal, cache: "no-store" });
      },
    },
  });
}

export async function getVerifiedUser() {
  const config = getAuthConfig();
  if (!config) return null;

  const store = await cookies();
  if (!store.getAll().some(({ name }) => isSessionCookie(name, config.cookieOptions.name))) return null;

  const client = createAuthClient(config, { getAll: () => store.getAll() });
  const { data, error } = await client.auth.getUser();
  if (!error) return data.user;
  if (isAuthRetryableFetchError(error) || (error.status && error.status >= 500)) {
    throw new Error("Identity service unavailable");
  }
  return null;
}

export function isSessionCookie(name: string, base: string) {
  return name === base || (name.startsWith(`${base}.`) && /^\d+$/.test(name.slice(base.length + 1)));
}
