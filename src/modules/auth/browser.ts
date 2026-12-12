const authMessages: Record<string, string> = {
  AGENCY_SIGN_IN_CLOSED: "Agency sign-in is closed. The agency workspace is coming soon.",
  INVALID_CODE: "That code is incorrect or has expired. Check your email or request another code.",
  TOO_MANY_REQUESTS: "Too many attempts. Wait a minute, then try again.",
  AUTH_UNAVAILABLE: "The sign-in service is unavailable. Try again in a moment.",
};

export async function sendAuthRequest(action: "code" | "verify" | "sign-out", body: object, fallback: string) {
  try {
    const result = await fetch(`/api/auth/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (result.ok) return null;
    const data = await result.json();
    const code = data?.error?.code as string | undefined;
    return { code, message: (code && authMessages[code]) || fallback };
  } catch {
    return { code: undefined, message: fallback };
  }
}
