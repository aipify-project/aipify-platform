/**
 * Product commission table must use ledger money/percent formatters — no dash money placeholders.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  formatLedgerMoneyMajor,
  formatLedgerPercent,
  ledgerNumericText,
} from "./ledger-numeric-display";

const panel = readFileSync(
  join(
    process.cwd(),
    "components/app/sales-partner-commercial/SalesPartnerProductCommissionPanel.tsx",
  ),
  "utf8",
);

assert.match(panel, /formatLedgerMoneyMajor/);
assert.match(panel, /formatLedgerPercent/);
assert.match(panel, /ledgerNumericText/);
assert.match(panel, /productCommissionMappingMapped/);
assert.match(panel, /productCommissionStatusPublished/);
assert.doesNotMatch(panel, /referencePriceMajor != null[\s\S]{0,80}`\$\{row\.draft\.referencePriceMajor\}/);
assert.doesNotMatch(panel, /fixedAmountMajor \?\? "—"/);
assert.doesNotMatch(panel, /percentRate \?\? "—"/);

const zero = ledgerNumericText(
  formatLedgerMoneyMajor(0, "NOK", "nb-NO"),
  "Unverified",
);
assert.match(zero, /0/);
assert.doesNotMatch(zero, /—|-/);

const pct = ledgerNumericText(formatLedgerPercent(0, "en"), "Unverified");
assert.match(pct, /0/);

console.log("product-commission-currency-display.contract.test.ts: ok");
