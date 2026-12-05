import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatLedgerCount,
  formatLedgerMoneyMajor,
  formatLedgerMoneyMinor,
  formatLedgerPercent,
  ledgerNumericText,
} from "./ledger-numeric-display";

describe("ledger-numeric-display", () => {
  it("formats verified zero count as 0", () => {
    assert.deepEqual(formatLedgerCount(0), { kind: "count", text: "0" });
  });

  it("marks missing count unverified — no dash", () => {
    assert.deepEqual(formatLedgerCount(null), { kind: "unverified" });
    assert.equal(ledgerNumericText(formatLedgerCount(undefined), "Unverified"), "Unverified");
  });

  it("formats verified zero money with currency", () => {
    const d = formatLedgerMoneyMajor(0, "NOK", "nb-NO");
    assert.equal(d.kind, "money");
    if (d.kind === "money") {
      assert.match(d.text, /0/);
      assert.match(d.text, /NOK|kr/i);
    }
  });

  it("does not fabricate money without currency", () => {
    assert.deepEqual(formatLedgerMoneyMajor(0, null, "en"), { kind: "unverified" });
    assert.deepEqual(formatLedgerMoneyMinor(null, "NOK", "en"), { kind: "unverified" });
  });

  it("formats percent with two decimals including zero", () => {
    const d = formatLedgerPercent(0, "en");
    assert.equal(d.kind, "percent");
    if (d.kind === "percent") assert.match(d.text, /0\.00/);
  });
});
