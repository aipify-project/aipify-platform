import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseKompisWebSalesLabels } from "@/lib/marketing/kompis-web-sales/labels";
import { buildUnifiedCheckoutLabels, UNIFIED_CHECKOUT_LABELS_EN } from "./labels";
import { buildPublicKompisStartCheckoutModel } from "./public-kompis-start-model";
import { buildPublicSalesPartnerStartCheckoutModel } from "./public-sales-partner-start-model";
import { availablePurchaseModels, buildPriceOptionFromAuthoritativeAmount } from "./view-model";

{
  const option = buildPriceOptionFromAuthoritativeAmount({
    id: "p1",
    purchaseModel: "subscription",
    interval: "month",
    amountMinor: 49900,
    currency: "NOK",
    taxBehavior: "exclusive",
    purchasable: false,
    formattedNet: "499,00 NOK",
    formattedGross: null,
    taxQuote: null,
    cadenceLabel: "/ mnd",
    pendingTaxLabel: "Tax pending",
  });
  assert.equal(option.taxStatus, "pending_customer_details");
  assert.equal(option.tax.formatted, null);
  assert.equal(option.gross.amountMinor, null);
  assert.doesNotMatch(JSON.stringify(option), /25\s*%/);
}

{
  const no = buildUnifiedCheckoutLabels({
    orderCta: "Bestill",
    priceOverview: "Prisoversikt",
  });
  assert.equal(no.orderCta, "Bestill");
  assert.equal(no.modulePack, UNIFIED_CHECKOUT_LABELS_EN.modulePack);
}

const marketing = JSON.parse(
  readFileSync(join(process.cwd(), "locales/en/marketing.json"), "utf8"),
) as Record<string, unknown>;
const labels = parseKompisWebSalesLabels(marketing, "en");
const checkoutLabels = buildUnifiedCheckoutLabels(marketing.unifiedCheckout);

{
  const model = buildPublicKompisStartCheckoutModel({
    plan: "free",
    locale: "en",
    labels,
    checkoutLabels,
    customerFields: { email: "", website: "", company: "", language: "en" },
    selectedOptionId: null,
  });
  assert.equal(model.context, "public");
  assert.equal(model.orderEnabled, false);
  assert.equal(model.allowRegistrationContinue, true);
  assert.equal(model.productName, labels.start.collectTitle);
  assert.deepEqual(availablePurchaseModels(model.options), ["free"]);
}

{
  const model = buildPublicKompisStartCheckoutModel({
    plan: "standard",
    locale: "no",
    labels,
    checkoutLabels,
    customerFields: { email: "a@b.co", website: "https://ex.com", company: "Co", language: "no" },
    selectedOptionId: null,
  });
  assert.equal(model.orderEnabled, false);
  assert.equal(model.allowRegistrationContinue, true);
  assert.match(model.productName, /Standard/i);
  assert.equal(model.orderDisabledReason, labels.pricing.paid.checkoutUnavailable);
  assert.ok(model.options.every((o) => o.purchaseModel === "subscription"));
  assert.ok(!model.options.some((o) => o.purchaseModel === "one_time"));
  assert.ok(model.options.every((o) => o.taxStatus === "pending_customer_details"));
  assert.equal(checkoutLabels.orderCta, "Order");
}

{
  const model = buildPublicKompisStartCheckoutModel({
    plan: "pro",
    locale: "en",
    labels,
    checkoutLabels,
    customerFields: { email: "a@b.co", website: "https://ex.com", company: "Co", language: "en" },
    selectedOptionId: null,
  });
  assert.equal(model.productName, labels.pricing.pro.name);
  assert.equal(model.orderDisabledReason, labels.pricing.pro.checkoutUnavailable);
  assert.doesNotMatch(model.productName, /Standard/i);
}

{
  const model = buildPublicSalesPartnerStartCheckoutModel({
    plan: "business",
    locale: "en",
    checkoutLabels,
    customerFields: { email: "", website: "", company: "", language: "en" },
    selectedOptionId: null,
    sellersUnitLabel: "sellers",
  });
  assert.equal(model.productKey, "sales_partner_commercial");
  assert.match(model.productName, /Business/);
  assert.equal(model.orderEnabled, false);
  assert.equal(model.allowRegistrationContinue, true);
  assert.equal(model.options.length, 2);
  assert.ok(model.options.every((o) => o.purchasable === false));
  assert.match(model.capacityBadge ?? "", /50/);
}

console.log("unified-checkout.view-model.test.ts: ok");
