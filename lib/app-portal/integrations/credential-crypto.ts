/**
 * Authoritative APP Portal integration credential crypto.
 * Server-only. Never log plaintext. Supports multi-key decrypt for rotation.
 *
 * B1 fail-closed: new encrypts require INTEGRATION_CREDENTIAL_ENCRYPTION_KEY.
 * Base64 unkeyed write fallback removed. Legacy unkeyed decrypt only when
 * encryption_key_fingerprint metadata is explicitly `unkeyed`.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const ENVELOPE_VERSION = 1;

export type IntegrationCredentialDecryptErrorCode =
  | "SECRET_KEY_VERSION_MISSING"
  | "SECRET_CIPHERTEXT_MISSING"
  | "SECRET_DECRYPTION_FAILED";

export type IntegrationCredentialDecryptResult =
  | { ok: true; plaintext: string; keyFingerprint: string }
  | { ok: false; code: IntegrationCredentialDecryptErrorCode };

export type IntegrationCredentialEncryptResult =
  | {
      ok: true;
      ciphertext: string;
      keyFingerprint: string;
      envelopeVersion: number;
    }
  | { ok: false; code: "SECRET_KEY_VERSION_MISSING" };

export type DecryptIntegrationOptions = {
  /** Vault metadata fingerprint — required for LEGACY_UNKEYED path. */
  encryptionKeyFingerprint?: string | null;
};

function deriveKey(secret: string): Buffer {
  return createHash("sha256").update(secret).digest();
}

export function fingerprintEncryptionKey(secret: string): string {
  return createHash("sha256").update(`aipify-int-cred-fp:${secret}`).digest("hex").slice(0, 16);
}

function envKey(name: string): string | null {
  const material = process.env[name]?.trim();
  return material ? material : null;
}

/** Purpose key for new integration encrypts — never TOTP / payment. */
export function getIntegrationPrimaryEncryptionKey(): {
  material: string;
  fingerprint: string;
} | null {
  const material = envKey("INTEGRATION_CREDENTIAL_ENCRYPTION_KEY");
  if (!material) return null;
  return { material, fingerprint: fingerprintEncryptionKey(material) };
}

/**
 * Decrypt candidates: purpose primary/previous, then legacy TOTP bridge, then payment
 * (historical purpose conflation). Never used to choose encrypt primary.
 */
export function listIntegrationDecryptKeys(): Array<{ material: string; fingerprint: string }> {
  const names = [
    "INTEGRATION_CREDENTIAL_ENCRYPTION_KEY",
    "INTEGRATION_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS",
    "PAYMENT_CREDENTIAL_ENCRYPTION_KEY",
    "PAYMENT_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS",
    "TOTP_ENCRYPTION_KEY",
    "TOTP_ENCRYPTION_KEY_PREVIOUS",
  ];
  const seen = new Set<string>();
  const keys: Array<{ material: string; fingerprint: string }> = [];
  for (const name of names) {
    const material = envKey(name);
    if (!material) continue;
    const fingerprint = fingerprintEncryptionKey(material);
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    keys.push({ material, fingerprint });
  }
  return keys;
}

/** @deprecated Use listIntegrationDecryptKeys — kept for callers that listed encrypt candidates. */
export function listIntegrationEncryptionKeys(): Array<{ material: string; fingerprint: string }> {
  return listIntegrationDecryptKeys();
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

function tryLegacyUnkeyedDecrypt(ciphertext: string): string | null {
  try {
    const plaintext = Buffer.from(ciphertext, "base64").toString("utf8");
    return plaintext.length > 0 ? plaintext : null;
  } catch {
    return null;
  }
}

function isUnkeyedFingerprint(fingerprint: string | null | undefined): boolean {
  return String(fingerprint ?? "")
    .trim()
    .toLowerCase() === "unkeyed";
}

/**
 * Fail-closed encrypt: requires INTEGRATION_CREDENTIAL_ENCRYPTION_KEY.
 * Never writes Base64 unkeyed. Never seals under TOTP/payment for new encrypts.
 */
export function encryptIntegrationPortalCredential(plaintext: string): IntegrationCredentialEncryptResult {
  const primary = getIntegrationPrimaryEncryptionKey();
  if (!primary) {
    return { ok: false, code: "SECRET_KEY_VERSION_MISSING" };
  }
  return {
    ok: true,
    ciphertext: encryptWithKey(plaintext, primary.material),
    keyFingerprint: primary.fingerprint,
    envelopeVersion: ENVELOPE_VERSION,
  };
}

/**
 * Decrypt with purpose keys + legacy bridges.
 * LEGACY_UNKEYED only when vault fingerprint metadata is explicitly `unkeyed`.
 * Never Base64-decodes after AEAD auth failure for non-unkeyed rows.
 */
export function decryptIntegrationPortalCredential(
  ciphertext: string | null | undefined,
  options?: DecryptIntegrationOptions,
): IntegrationCredentialDecryptResult {
  const value = String(ciphertext ?? "").trim();
  if (!value) {
    return { ok: false, code: "SECRET_CIPHERTEXT_MISSING" };
  }

  if (isUnkeyedFingerprint(options?.encryptionKeyFingerprint)) {
    const plaintext = tryLegacyUnkeyedDecrypt(value);
    if (plaintext != null) {
      return { ok: true, plaintext, keyFingerprint: "unkeyed" };
    }
    return { ok: false, code: "SECRET_DECRYPTION_FAILED" };
  }

  const keys = listIntegrationDecryptKeys();
  if (keys.length === 0) {
    return { ok: false, code: "SECRET_KEY_VERSION_MISSING" };
  }

  for (const key of keys) {
    const plaintext = tryDecryptWithKey(value, key.material);
    if (plaintext != null && plaintext.length > 0) {
      return { ok: true, plaintext, keyFingerprint: key.fingerprint };
    }
  }

  return { ok: false, code: "SECRET_DECRYPTION_FAILED" };
}

export function isRotationRequiredErrorCode(code: string | null | undefined): boolean {
  const key = String(code ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return (
    key === "secret_decryption_failed" ||
    key === "rotation_required" ||
    key === "credential_unavailable" ||
    key === "secret_key_version_missing" ||
    key === "secret_ciphertext_missing" ||
    key.includes("credentialunavailable") ||
    key.includes("decrypt")
  );
}
