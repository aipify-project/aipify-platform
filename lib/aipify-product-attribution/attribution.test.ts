import assert from "node:assert/strict";
import {
  AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED,
  AIPIFY_PRODUCT_ATTRIBUTION_LABEL,
  buildProductOfAipifyFooter,
  buildProductOfAipifyHref,
  getProductOfAipifyAnalyticsOverview,
  isFixedProductOfAipifyDestination,
  resolveProductOfAipifyClick,
} from "./index";

assert.equal(AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED, false);
assert.equal(AIPIFY_PRODUCT_ATTRIBUTION_LABEL, "Product of Aipify");

const href = buildProductOfAipifyHref({
  module: "sales_partner",
  channel: "email",
  placement: "email_footer",
  templateKey: "commission_paid",
});
assert.match(href, /^https:\/\/aipify\.ai\/\?/);
assert.match(href, /utm_source=aipify_product/);
assert.match(href, /utm_campaign=product_of_aipify/);
assert.match(href, /utm_content=sales_partner__commission_paid/);
assert.doesNotMatch(href, /tenant_id|user_id|recipient|token=/i);
assert.equal(isFixedProductOfAipifyDestination(href), true);
assert.equal(isFixedProductOfAipifyDestination("https://evil.example/"), false);

const footer = buildProductOfAipifyFooter({
  module: "sales_partner",
  channel: "email",
  placement: "email_footer",
  templateKey: "partner_welcome",
});
assert.match(footer.html, /Product of Aipify/);
assert.match(footer.html, /href="https:\/\/aipify\.ai\//);
assert.match(footer.plainText, /Product of Aipify/);

const click = resolveProductOfAipifyClick(href);
assert.equal(click.ok, true);
if (click.ok) {
  assert.equal(click.persistence, "skipped_not_activated");
  assert.equal(isFixedProductOfAipifyDestination(click.redirectTo), true);
}

const bad = resolveProductOfAipifyClick("https://evil.example/phish");
assert.equal(bad.ok, false);

const overview = getProductOfAipifyAnalyticsOverview();
assert.equal(overview.available, false);

console.log("aipify-product-attribution/attribution.test.ts: ok");
