import assert from "node:assert/strict";
import {
  decryptIntegrationPortalCredential,
  encryptIntegrationPortalCredential,
  isRotationRequiredErrorCode,
} from "./credential-crypto";

const PREV_INTEGRATION = process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY;
const PREV_PAYMENT = process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY;
const PREV_TOTP = process.env.TOTP_ENCRYPTION_KEY;
const PREV_INTEGRATION_PREV = process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS;
const PREV_PAYMENT_PREV = process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS;

function restoreEnv() {
  for (const [key, value] of [
    ["INTEGRATION_CREDENTIAL_ENCRYPTION_KEY", PREV_INTEGRATION],
    ["PAYMENT_CREDENTIAL_ENCRYPTION_KEY", PREV_PAYMENT],
    ["TOTP_ENCRYPTION_KEY", PREV_TOTP],
    ["INTEGRATION_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS", PREV_INTEGRATION_PREV],
    ["PAYMENT_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS", PREV_PAYMENT_PREV],
  ] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

try {
  delete process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY;
  delete process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS;
  delete process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS;
  process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY = "test-integration-key-v1-secret-stream";
  process.env.TOTP_ENCRYPTION_KEY = "test-totp-key-should-not-be-primary";

  const sealed = encryptIntegrationPortalCredential("readonly-bearer-token-value");
  assert.equal(sealed.ok, true);
  if (!sealed.ok) throw new Error("expected seal ok");
  assert.equal(sealed.envelopeVersion, 1);
  assert.notEqual(sealed.ciphertext, "readonly-bearer-token-value");
  assert.ok(sealed.keyFingerprint.length >= 8);
  assert.notEqual(sealed.keyFingerprint, "unkeyed");

  const opened = decryptIntegrationPortalCredential(sealed.ciphertext);
  assert.equal(opened.ok, true);
  if (opened.ok) {
    assert.equal(opened.plaintext, "readonly-bearer-token-value");
  }

  // Fail-closed: missing integration purpose key → no encrypt (even if TOTP/payment present)
  delete process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY;
  process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY = "test-payment-key-should-not-encrypt-integration";
  const missingPurpose = encryptIntegrationPortalCredential("must-not-seal");
  assert.equal(missingPurpose.ok, false);
  if (!missingPurpose.ok) assert.equal(missingPurpose.code, "SECRET_KEY_VERSION_MISSING");

  // Previous integration key can still decrypt after primary rotates.
  process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS = "test-integration-key-v1-secret-stream";
  process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY = "test-integration-key-v2-rotated";
  delete process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY;

  const openedAfterRotate = decryptIntegrationPortalCredential(sealed.ciphertext);
  assert.equal(openedAfterRotate.ok, true);

  const missing = decryptIntegrationPortalCredential("");
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, "SECRET_CIPHERTEXT_MISSING");

  delete process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS;
  process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY = "unrelated-key-material-zzzz";
  const failed = decryptIntegrationPortalCredential(sealed.ciphertext);
  assert.equal(failed.ok, false);
  if (!failed.ok) assert.equal(failed.code, "SECRET_DECRYPTION_FAILED");

  // LEGACY_UNKEYED only with explicit fingerprint metadata — never after AEAD failure
  const legacyCipher = Buffer.from("legacy-plain-secret", "utf8").toString("base64");
  const legacyOk = decryptIntegrationPortalCredential(legacyCipher, {
    encryptionKeyFingerprint: "unkeyed",
  });
  assert.equal(legacyOk.ok, true);
  if (legacyOk.ok) assert.equal(legacyOk.plaintext, "legacy-plain-secret");

  const noSilentBase64 = decryptIntegrationPortalCredential(legacyCipher);
  assert.equal(noSilentBase64.ok, false);

  // Legacy TOTP bridge decrypt (same material as former purpose-conflation era)
  delete process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY;
  delete process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS;
  process.env.TOTP_ENCRYPTION_KEY = "legacy-totp-bridge-material";
  process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY = "legacy-totp-bridge-material";
  const totpSealed = encryptIntegrationPortalCredential("totp-era-secret");
  assert.equal(totpSealed.ok, true);
  delete process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY;
  process.env.TOTP_ENCRYPTION_KEY = "legacy-totp-bridge-material";
  if (totpSealed.ok) {
    const totpOpened = decryptIntegrationPortalCredential(totpSealed.ciphertext);
    assert.equal(totpOpened.ok, true);
  }

  assert.equal(isRotationRequiredErrorCode("SECRET_DECRYPTION_FAILED"), true);
  assert.equal(isRotationRequiredErrorCode("rotation_required"), true);
  assert.equal(isRotationRequiredErrorCode("Credential decrypt failed"), true);
  assert.equal(isRotationRequiredErrorCode("organization_mismatch"), false);

  console.log("credential-crypto.test.ts: all assertions passed");
} finally {
  restoreEnv();
}
