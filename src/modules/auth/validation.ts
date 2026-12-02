export const codeLength = 6;
export const resendDelaySeconds = 60;
export const emailMaxLength = 254;

export function parseEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim();
  return email.length <= emailMaxLength && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? email
    : null;
}

export function parseCode(value: unknown): string | null {
  return typeof value === "string" && value.length === codeLength && !/[^0-9]/.test(value)
    ? value
    : null;
}
