import assert from "node:assert/strict";
import {
  decryptPaymentCredential,
  decryptPaymentCredentialSecure,
  encryptPaymentCredentialSecure,
} from "./crypto";

const PREV_PAYMENT = process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY;
const PREV_PAYMENT_PREV = process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS;
const PREV_TOTP = process.env.TOTP_ENCRYPTION_KEY;

function restore() {
  for (const [k, v] of [
    ["PAYMENT_CREDENTIAL_ENCRYPTION_KEY", PREV_PAYMENT],
    ["PAYMENT_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS", PREV_PAYMENT_PREV],
    ["TOTP_ENCRYPTION_KEY", PREV_TOTP],
  ] as const) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

try {
  delete process.env.TOTP_ENCRYPTION_KEY;
  delete process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS;
  process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY = "test-payment-purpose-key-v1";

  const sealed = encryptPaymentCredentialSecure("sk_test_secret_value");
  assert.equal(sealed.ok, true);
  if (!sealed.ok) throw new Error("seal");

  const opened = decryptPaymentCredentialSecure(sealed.ciphertext);
  assert.equal(opened.ok, true);
  if (opened.ok) assert.equal(opened.plaintext, "sk_test_secret_value");

  delete process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY;
  process.env.TOTP_ENCRYPTION_KEY = "should-not-allow-new-encrypt";
  const missing = encryptPaymentCredentialSecure("nope");
  assert.equal(missing.ok, false);

  // TOTP bridge decrypt of ciphertext sealed under same material as payment key later moved to TOTP only
  process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY = "bridge-material";
  const bridgeSeal = encryptPaymentCredentialSecure("bridged");
  assert.equal(bridgeSeal.ok, true);
  delete process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY;
  process.env.TOTP_ENCRYPTION_KEY = "bridge-material";
  if (bridgeSeal.ok) {
    assert.equal(decryptPaymentCredential(bridgeSeal.ciphertext), "bridged");
  }

  console.log("payment-providers/crypto.test.ts: all assertions passed");
} finally {
  restore();
}
