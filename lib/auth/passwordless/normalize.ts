import { normalizeSignInEmail } from "@/lib/auth/password-sign-in";
import { PASSWORDLESS_OTP_LENGTH } from "./feature";

export { normalizeSignInEmail as normalizePasswordlessEmail };

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isPlausibleSignInEmail(email: string): boolean {
  const normalized = normalizeSignInEmail(email);
  if (!normalized || normalized.length > 320) return false;
  return EMAIL_SHAPE.test(normalized);
}

/** Accept numeric code as string; preserve leading zeros. */
export function normalizePasswordlessOtpCode(raw: unknown): string | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length !== PASSWORDLESS_OTP_LENGTH) return null;
  return digits;
}

export function maskEmailForDisplay(email: string): string {
  const normalized = normalizeSignInEmail(email);
  const at = normalized.indexOf("@");
  if (at <= 0) return "***";
  const local = normalized.slice(0, at);
  const domain = normalized.slice(at + 1);
  if (local.length <= 1) return `*@${domain}`;
  if (local.length === 2) return `${local[0]}*@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export function parsePasswordlessRequestPayload(body: unknown): {
  email: string;
  next: string | null;
  portal: string | null;
} | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  const emailRaw = typeof record.email === "string" ? record.email : "";
  if (!isPlausibleSignInEmail(emailRaw)) return null;
  return {
    email: normalizeSignInEmail(emailRaw),
    next: typeof record.next === "string" ? record.next : null,
    portal: typeof record.portal === "string" ? record.portal : null,
  };
}

export function parsePasswordlessVerifyPayload(body: unknown): {
  email: string;
  token: string;
  next: string | null;
  portal: string | null;
} | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  const emailRaw = typeof record.email === "string" ? record.email : "";
  const token = normalizePasswordlessOtpCode(record.token ?? record.code);
  if (!isPlausibleSignInEmail(emailRaw) || !token) return null;
  return {
    email: normalizeSignInEmail(emailRaw),
    token,
    next: typeof record.next === "string" ? record.next : null,
    portal: typeof record.portal === "string" ? record.portal : null,
  };
}
