import assert from "node:assert/strict";
import {
  AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED,
  AIPIFY_PRODUCT_ATTRIBUTION_DESTINATION,
  AIPIFY_PRODUCT_ATTRIBUTION_LABEL,
} from "./constants";
import { renderProductOfAipifyFooter, assertProductOfAipifyAttributionImmutable } from "./render";
import {
  buildProductOfAipifyClickPath,
  buildProductOfAipifyUrl,
  isFixedAipifyAttributionDestination,
} from "./url";

assert.equal(AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED, false);
assert.equal(AIPIFY_PRODUCT_ATTRIBUTION_LABEL, "Product of Aipify");
assert.ok(assertProductOfAipifyAttributionImmutable(false));
assert.ok(!assertProductOfAipifyAttributionImmutable(true));

const ok = buildProductOfAipifyUrl({
  module: "sales_partner",
  channel: "email",
  placement: "email_footer",
  contentKey: "sales_partner_commission_paid",
});
assert.equal(ok.ok, true);
if (ok.ok) {
  assert.ok(ok.href.startsWith(AIPIFY_PRODUCT_ATTRIBUTION_DESTINATION));
  assert.match(ok.href, /utm_campaign=product_of_aipify/);
  assert.match(ok.href, /utm_content=sales_partner__sales_partner_commission_paid/);
  assert.ok(isFixedAipifyAttributionDestination(ok.href));
}

assert.equal(
  buildProductOfAipifyUrl({
    module: "sales_partner",
    channel: "email",
    placement: "email_footer",
    contentKey: "bad content with spaces",
  }).ok,
  false,
);

assert.equal(isFixedAipifyAttributionDestination("https://evil.example/"), false);
assert.equal(isFixedAipifyAttributionDestination("https://aipify.com/"), false);

const footer = renderProductOfAipifyFooter({
  module: "sales_partner",
  channel: "email",
  placement: "email_footer",
  contentKey: "partner_welcome",
});
assert.ok(footer);
assert.match(footer!.html, /Product of Aipify/);
assert.match(footer!.plainText, /Product of Aipify/);
assert.doesNotMatch(footer!.html, /<script/i);

const click = buildProductOfAipifyClickPath({
  module: "sales_partner",
  channel: "email",
  placement: "email_footer",
  contentKey: "partner_welcome",
});
assert.ok(click?.startsWith("/api/aipify/product-attribution/click?"));

console.log("aipify-product-attribution/attribution.contract.test.ts: ok");
