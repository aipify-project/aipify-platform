import assert from "node:assert/strict";
import test from "node:test";
import {
  looksLikeCertificateFixtureName,
  resolveCertificateRecipientName,
} from "./certificate-recipient-name";

test("fixture-like partner labels are detected", () => {
  assert.equal(looksLikeCertificateFixtureName("Svein CSP E2E"), true);
  assert.equal(looksLikeCertificateFixtureName("Preview Partner"), true);
  assert.equal(looksLikeCertificateFixtureName("Svein Thorbjørnsen"), false);
});

test("prefers verified profile name over fixture partner display_name", () => {
  assert.equal(
    resolveCertificateRecipientName({
      partnerDisplayName: "Svein CSP E2E",
      profileFullName: "Svein Thorbjørnsen",
      authFullName: "Svein CSP E2E",
    }),
    "Svein Thorbjørnsen",
  );
});

test("falls back to partner display when no profile name", () => {
  assert.equal(
    resolveCertificateRecipientName({
      partnerDisplayName: "Kari Nordmann",
      profileFullName: null,
      authFullName: null,
    }),
    "Kari Nordmann",
  );
});

test("returns null when empty", () => {
  assert.equal(resolveCertificateRecipientName({}), null);
  assert.equal(resolveCertificateRecipientName({ partnerDisplayName: "   " }), null);
});
