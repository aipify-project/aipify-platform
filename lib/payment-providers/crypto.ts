/**
 * Payment provider credential crypto — B1 fail-closed.
 * New encrypts require PAYMENT_CREDENTIAL_ENCRYPTION_KEY (never Base64 unkeyed write).
 * Decrypt tries payment primary/previous then legacy TOTP bridge.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

export type PaymentCredentialEncryptResult =
  | { ok: true; ciphertext: string }
  | { ok: false; code: "SECRET_KEY_VERSION_MISSING" };

export type PaymentCredentialDecryptResult =
  | { ok: true; plaintext: string }
  | { ok: false; code: "SECRET_KEY_VERSION_MISSING" | "SECRET_DECRYPTION_FAILED" | "SECRET_CIPHERTEXT_MISSING" };

function deriveKey(secret: string): Buffer {
  return createHash("sha256").update(secret).digest();
}

function envKey(name: string): string | null {
  const material = process.env[name]?.trim();
  return material ? material : null;
}

function listPaymentDecryptKeys(): string[] {
  const names = [
    "PAYMENT_CREDENTIAL_ENCRYPTION_KEY",
    "PAYMENT_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS",
    "TOTP_ENCRYPTION_KEY",
    "TOTP_ENCRYPTION_KEY_PREVIOUS",
  ];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const name of names) {
    const material = envKey(name);
    if (!material || seen.has(material)) continue;
    seen.add(material);
    out.push(material);
  }
  return out;
}

function encryptWithKey(plaintext: string, keyMaterial: string): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, deriveKey(keyMaterial), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64");
}

function tryDecryptWithKey(ciphertext: string, keyMaterial: string): string | null {
  try {
    const data = Buffer.from(ciphertext, "base64");
    if (data.length < IV_LENGTH + 16 + 1) return null;
    const iv = data.subarray(0, IV_LENGTH);
    const tag = data.subarray(IV_LENGTH, IV_LENGTH + 16);
    const encrypted = data.subarray(IV_LENGTH + 16);
    const decipher = createDecipheriv(ALGORITHM, deriveKey(keyMaterial), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Fail-closed encrypt — requires PAYMENT_CREDENTIAL_ENCRYPTION_KEY. */
export function encryptPaymentCredentialSecure(plaintext: string): PaymentCredentialEncryptResult {
  const keyMaterial = envKey("PAYMENT_CREDENTIAL_ENCRYPTION_KEY");
  if (!keyMaterial) {
    return { ok: false, code: "SECRET_KEY_VERSION_MISSING" };
  }
  return { ok: true, ciphertext: encryptWithKey(plaintext, keyMaterial) };
}

/**
 * Legacy string API — throws on missing purpose key (fail-closed).
 * Prefer encryptPaymentCredentialSecure at call sites that need stored:false.
 */
export function encryptPaymentCredential(plaintext: string): string {
  const result = encryptPaymentCredentialSecure(plaintext);
  if (!result.ok) {
    throw new Error(result.code);
  }
  return result.ciphertext;
}

export function decryptPaymentCredentialSecure(ciphertext: string): PaymentCredentialDecryptResult {
  const value = String(ciphertext ?? "").trim();
  if (!value) return { ok: false, code: "SECRET_CIPHERTEXT_MISSING" };

  const keys = listPaymentDecryptKeys();
  if (keys.length === 0) {
    return { ok: false, code: "SECRET_KEY_VERSION_MISSING" };
  }

  for (const keyMaterial of keys) {
    const plaintext = tryDecryptWithKey(value, keyMaterial);
    if (plaintext != null && plaintext.length > 0) {
      return { ok: true, plaintext };
    }
  }
  return { ok: false, code: "SECRET_DECRYPTION_FAILED" };
}

/** Legacy string API — throws on decrypt failure (never Base64-fallback arbitrary ciphertext). */
export function decryptPaymentCredential(ciphertext: string): string {
  const result = decryptPaymentCredentialSecure(ciphertext);
  if (!result.ok) {
    throw new Error(result.code);
  }
  return result.plaintext;
}

export function maskSecretValue(value: string): string {
  if (!value) return "";
  if (value.length <= 8) return "•".repeat(value.length);
  const prefix = value.startsWith("sk_") || value.startsWith("pk_") ? value.slice(0, 7) : value.slice(0, 4);
  const suffix = value.slice(-4);
  return `${prefix}${"•".repeat(Math.max(8, value.length - prefix.length - 4))}${suffix}`;
}
