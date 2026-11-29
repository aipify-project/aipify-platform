import assert from "node:assert/strict";
import {
  buildSellerCardActionModel,
  isSellerShareActionEnabled,
} from "./seller-card-actions";

const model = buildSellerCardActionModel();
assert.deepEqual([...model.actions], ["info", "share"]);
assert.equal(model.purchaseCtaAllowed, false);
assert.equal(isSellerShareActionEnabled(null), false);
assert.equal(isSellerShareActionEnabled("https://aipify.ai/r/demo"), true);

console.log("sales-partner-commercial-product/seller-card-actions.test.ts: ok");
