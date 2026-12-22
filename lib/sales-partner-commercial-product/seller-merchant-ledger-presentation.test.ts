import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyMerchantCommissionStatus,
  classifyMerchantEventKind,
  classifyMerchantSettlementStatus,
  formatMerchantLedgerDate,
} from "./seller-merchant-ledger-presentation";

test("merchant commission presentation keeps known Core statuses and fail-closes unknown values", () => {
  assert.equal(classifyMerchantCommissionStatus("earned"), "earned");
  assert.equal(classifyMerchantCommissionStatus("REGISTERED"), "registered");
  assert.equal(classifyMerchantCommissionStatus("invented_status"), "unknown");
  assert.equal(classifyMerchantCommissionStatus(null), "unknown");
  assert.equal(classifyMerchantSettlementStatus("approved_for_payout"), "approved_for_payout");
  assert.equal(classifyMerchantSettlementStatus("draft"), "unknown");
  assert.equal(classifyMerchantEventKind("order_paid"), "order_paid");
  assert.equal(classifyMerchantEventKind("chargeback"), "chargeback");
  assert.equal(classifyMerchantEventKind("mystery"), "unknown");
});

test("merchant ledger dates stay unavailable when the stored value is missing or invalid", () => {
  assert.equal(formatMerchantLedgerDate(null, "en", "Date not available"), "Date not available");
  assert.equal(formatMerchantLedgerDate("not-a-date", "en", "Date not available"), "Date not available");
  assert.match(formatMerchantLedgerDate("2026-12-01T00:00:00Z", "en", "Date not available"), /2026/);
});
