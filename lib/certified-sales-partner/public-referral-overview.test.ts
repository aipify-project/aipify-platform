import assert from "node:assert/strict";
import { resolveCspProductDestination } from "./attribution-policy";
import {
  buildCspPublicReferralProductCards,
  classifyPublicReferralToken,
  remapReferralProductPath,
} from "./public-referral-overview";

assert.equal(classifyPublicReferralToken("csp-e31836d28c3b"), "csp");
assert.equal(classifyPublicReferralToken("north-studio"), "growth_partner");
assert.equal(
  classifyPublicReferralToken("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"),
  "merchant_referral",
);
assert.equal(classifyPublicReferralToken("email-salepartner"), "invalid");
assert.equal(classifyPublicReferralToken("../evil"), "invalid");

{
  assert.equal(
    buildCspPublicReferralProductCards({
      code: "csp-e31836d28c3b",
      channel: "referral_link",
      locale: "en",
    }).length,
    0,
  );
  const cards = buildCspPublicReferralProductCards({
    code: "csp-e31836d28c3b",
    channel: "referral_link",
    locale: "en",
    allowedProductKeys: ["kompis_web"],
  });
  assert.ok(cards.length >= 1);
  assert.ok(cards.every((c) => c.href.startsWith("/p/csp-e31836d28c3b/")));
  assert.ok(cards.every((c) => !("commission" in c)));
  const regionalCards = buildCspPublicReferralProductCards({
    code: "csp-e31836d28c3b",
    channel: "referral_link",
    locale: "nb-NO",
    allowedProductKeys: ["kompis_web"],
  });
  assert.ok(regionalCards.length >= 1);
  assert.equal(regionalCards[0]?.descriptionUsedFallback, false);
  assert.match(regionalCards[0]?.description ?? "", /nettsted/);
  const englishVariantCards = buildCspPublicReferralProductCards({
    code: "csp-e31836d28c3b",
    locale: "en-US",
    allowedProductKeys: ["kompis_web"],
  });
  assert.ok(englishVariantCards.length >= 1);
  assert.equal(englishVariantCards[0]?.title, "Kompis Web");
  const unknownLocaleCards = buildCspPublicReferralProductCards({
    code: "csp-e31836d28c3b",
    locale: "fr-FR",
    allowedProductKeys: ["kompis_web"],
  });
  assert.ok(unknownLocaleCards.length >= 1);
  const omittedLocaleCards = buildCspPublicReferralProductCards({
    code: "csp-e31836d28c3b",
    allowedProductKeys: ["kompis_web"],
  });
  assert.ok(omittedLocaleCards.length >= 1);
  assert.equal(omittedLocaleCards[0]?.descriptionSourceLocale, "en");
  assert.equal(unknownLocaleCards[0]?.descriptionUsedFallback, true);
  assert.equal(unknownLocaleCards[0]?.descriptionSourceLocale, "en");
  assert.equal(
    buildCspPublicReferralProductCards({ code: "bad-token", allowedProductKeys: ["kompis_web"] }).length,
    0,
  );
  const salesPartnerCards = buildCspPublicReferralProductCards({
    code: "csp-e31836d28c3b",
    locale: "en",
    allowedProductKeys: ["sales_partner"],
  });
  if (resolveCspProductDestination("sales_partner") === null) {
    assert.equal(salesPartnerCards.length, 0);
  } else {
    assert.equal(salesPartnerCards.length, 1);
    assert.equal(salesPartnerCards[0]?.title, "Sales Partner");
    assert.equal(salesPartnerCards[0]?.productKey, "sales_partner");
    assert.match(salesPartnerCards[0]?.description ?? "", /seller network/);
    assert.notEqual(salesPartnerCards[0]?.description, salesPartnerCards[0]?.title);
    const salesPartnerNo = buildCspPublicReferralProductCards({
      code: "csp-e31836d28c3b",
      locale: "nb-NO",
      allowedProductKeys: ["sales_partner_commercial"],
    });
    assert.equal(salesPartnerNo.length, 1);
    assert.equal(salesPartnerNo[0]?.descriptionUsedFallback, false);
    assert.match(salesPartnerNo[0]?.description ?? "", /selgernettverk/);
    const salesPartnerPl = buildCspPublicReferralProductCards({
      code: "csp-e31836d28c3b",
      locale: "pl",
      allowedProductKeys: ["sales_partner"],
    });
    assert.equal(salesPartnerPl.length, 1);
    assert.equal(salesPartnerPl[0]?.descriptionUsedFallback, false);
    assert.match(salesPartnerPl[0]?.description ?? "", /dalszą obsługę sprzedaży/);
    assert.doesNotMatch(salesPartnerPl[0]?.description ?? "", /follow-up/i);
    const salesPartnerFr = buildCspPublicReferralProductCards({
      code: "csp-e31836d28c3b",
      locale: "fr-FR",
      allowedProductKeys: ["sales_partner"],
    });
    assert.equal(salesPartnerFr.length, 1);
    assert.equal(salesPartnerFr[0]?.descriptionUsedFallback, true);
    assert.equal(salesPartnerFr[0]?.descriptionSourceLocale, "en");
  }
  assert.equal(
    buildCspPublicReferralProductCards({
      code: "csp-e31836d28c3b",
      allowedProductKeys: ["unknown_product"],
    }).length,
    0,
  );
}

{
  const remapped = remapReferralProductPath({
    token: "csp-abcdef012345",
    productKey: "kompis_web",
    searchParams: new URLSearchParams("channel=referral_link&variant=pro&interval=month"),
  });
  assert.equal(
    remapped,
    "/p/csp-abcdef012345/kompis_web?channel=referral_link&variant=pro&interval=month",
  );
  assert.equal(
    remapReferralProductPath({
      token: "csp-abcdef012345",
      productKey: "aipify_voice",
      searchParams: new URLSearchParams(),
    }),
    null,
  );
}

console.log("public-referral-overview.test.ts: ok");
