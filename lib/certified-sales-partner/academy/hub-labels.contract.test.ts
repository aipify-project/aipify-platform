import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;

test("academy hub next-action copy exists in every active locale", () => {
  for (const locale of LOCALES) {
    const raw = JSON.parse(readFileSync(join(process.cwd(), "locales", locale, "partnersPortal.json"), "utf8")) as {
      certifiedSalesPartner?: { academyHub?: Record<string, unknown> };
    };
    const hub = raw.certifiedSalesPartner?.academyHub;
    assert.ok(hub, `${locale} missing academyHub`);
    for (const key of [
      "welcomeTitle",
      "continueWhereLeft",
      "askKompis",
      "kompisPrompt",
      "returnToSeller",
      "pendingApplication",
      "approvedNeedCert",
      "passedPendingApproval",
      "certifiedSalesPendingAccess",
      "readyToSell",
    ]) {
      assert.equal(typeof hub[key], "string", `${locale} missing ${key}`);
      assert.ok(String(hub[key]).trim(), `${locale} empty ${key}`);
    }
  }
});
