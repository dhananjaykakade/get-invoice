import "server-only";

import type { SetAllCookies } from "@supabase/ssr";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { isAgencySignInEnabled } from "./agency-access";
import { createAuthClient, getAuthConfig, isSessionCookie } from "./supabase";
import { parseCode, parseEmail, resendDelaySeconds } from "./validation";

type Operation = "code" | "verify" | "sign-out";

const errorStatuses = {
  AUTH_ROUTE_NOT_FOUND: 404,
  AGENCY_SIGN_IN_CLOSED: 403,
  ORIGIN_FORBIDDEN: 403,
  UNSUPPORTED_MEDIA_TYPE: 415,
  BODY_TOO_LARGE: 413,
  INVALID_AUTH_INPUT: 400,
  INVALID_CODE: 401,
  TOO_MANY_REQUESTS: 429,
  AUTH_UNAVAILABLE: 503,
} as const;

export class AuthRequestError extends Error {
  constructor(readonly code: keyof typeof errorStatuses) {
    super(code);
  }
}

export async function readBody(request: NextRequest, maxBodyBytes = 2_048): Promise<Record<string, unknown>> {
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") throw new AuthRequestError("UNSUPPORTED_MEDIA_TYPE");
  if (Number(request.headers.get("content-length")) > maxBodyBytes) {
    throw new AuthRequestError("BODY_TOO_LARGE");
  }
  if (!request.body) throw new AuthRequestError("INVALID_AUTH_INPUT");

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0;
  let text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.byteLength;
      if (length > maxBodyBytes) throw new AuthRequestError("BODY_TOO_LARGE");
      text += decoder.decode(chunk.value, { stream: true });
    }
    const body = JSON.parse(text + decoder.decode());
    if (body && typeof body === "object" && !Array.isArray(body)) return body;
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    if (error instanceof AuthRequestError) throw error;
  } finally {
    reader.releaseLock();
  }
  throw new AuthRequestError("INVALID_AUTH_INPUT");
}

function isOperation(value: string): value is Operation {
  return value === "code" || value === "verify" || value === "sign-out";
}

const privateHeaders = { "Cache-Control": "private, no-store" };
// Keep account-specific rejection and cooldown responses indistinguishable from a queued code request.
const codeAccepted = new Set(["signup_disabled", "otp_disabled", "user_not_found", "user_banned",
  "user_sso_managed", "email_address_invalid", "over_email_send_rate_limit"]);
const codeRejected = new Set(["otp_expired", "invalid_credentials", "user_not_found", "user_banned", "validation_failed"]);

export async function handleAuth(request: NextRequest, action: string) {
  const requestId = crypto.randomUUID();
  const headers = { ...privateHeaders, "X-Request-Id": requestId };
  let unavailableReason = "identity_service";

  try {
    if (!isOperation(action)) throw new AuthRequestError("AUTH_ROUTE_NOT_FOUND");
    if (action !== "sign-out" && !isAgencySignInEnabled()) throw new AuthRequestError("AGENCY_SIGN_IN_CLOSED");
    const config = getAuthConfig();
    if (!config) {
      unavailableReason = "configuration";
      throw new AuthRequestError("AUTH_UNAVAILABLE");
    }
    if (request.headers.get("origin") !== config.origin) throw new AuthRequestError("ORIGIN_FORBIDDEN");

    const body = await readBody(request);
    const email = parseEmail(body.email);
    const code = parseCode(body.code);
    const fields = Object.keys(body).length;
    if ((action === "code" && (!email || fields !== 1)) ||
        (action === "verify" && (!email || !code || fields !== 2)) ||
        (action === "sign-out" && fields !== 0)) {
      throw new AuthRequestError("INVALID_AUTH_INPUT");
    }

    const changes: Parameters<SetAllCookies>[0] = [];
    const client = createAuthClient(config, {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => { changes.push(...cookies); },
    });

    if (action === "code" && email) {
      const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
      if (error && !codeAccepted.has(error.code ?? "")) {
        throw new AuthRequestError(error.status === 429 ? "TOO_MANY_REQUESTS" : "AUTH_UNAVAILABLE");
      }
      return NextResponse.json({ resendAfterSeconds: resendDelaySeconds }, { status: 202, headers });
    }

    if (action === "verify" && email && code) {
      const { data, error } = await client.auth.verifyOtp({ email, token: code, type: "email" });
      if (error || !data.session) {
        if (error?.status === 429) throw new AuthRequestError("TOO_MANY_REQUESTS");
        throw new AuthRequestError(codeRejected.has(error?.code ?? "") ? "INVALID_CODE" : "AUTH_UNAVAILABLE");
      }
    } else {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error && !isAuthSessionMissingError(error)) throw new AuthRequestError("AUTH_UNAVAILABLE");
    }

    const response = NextResponse.json({ ok: true }, { headers });
    for (const { name, value, options } of changes) response.cookies.set(name, value, options);
    if (action === "sign-out") {
      for (const { name } of request.cookies.getAll()) {
        if (isSessionCookie(name, config.cookieOptions.name)) {
          response.cookies.set(name, "", { ...config.cookieOptions, maxAge: 0 });
        }
      }
    }
    return response;
  } catch (error) {
    const code = error instanceof AuthRequestError ? error.code : "AUTH_UNAVAILABLE";
    if (code === "AUTH_UNAVAILABLE") console.error(JSON.stringify({ event: "auth.unavailable", requestId, reason: unavailableReason }));
    if (code === "TOO_MANY_REQUESTS") {
      return NextResponse.json({ error: { code, requestId } }, {
        status: 429,
        headers: { ...headers, "Retry-After": String(resendDelaySeconds) },
      });
    }
    return NextResponse.json({ error: { code, requestId } }, { status: errorStatuses[code], headers });
  }
}
