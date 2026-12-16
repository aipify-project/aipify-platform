/**
 * Client-safe rotation / decrypt error code helpers.
 * Keep Node `crypto` out of this leaf — `canonical-status` is imported by APP client panels.
 */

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
