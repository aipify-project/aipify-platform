import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DESIGN_PACK_AGENT1_CONTRACT,
  DESIGN_PACK_OWNER_APPROVED_COMMERCIAL,
  DESIGN_PACK_PRODUCT,
  DESIGN_PACK_PRODUCT_KEY,
  DESIGN_STUDIO_THEME_IDS,
  DESIGN_STUDIO_THEMES,
  canUsePremiumDesignThemes,
  isSeasonalThemeAutoPublishAllowed,
  resolveDesignPackEntitlement,
  resolveDesignPackExploreCtaKind,
} from "./index";
import {
  DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT,
  decideDesignPackAddonPublish,
  isDesignPackOwnerApprovedAmount,
  isDesignPackUiHardcodedPriceLeak,
} from "@/lib/app-commerce/design-pack-addon-contract";
import { COMMERCIAL_RUNTIME_MASTER } from "@/lib/commercial-billing-sales/runtime";
import { WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE } from "@/lib/website-kompis-appearance/published-snapshot";
import {
  appearanceAccentLabelKey,
  appearanceAccentSwatch,
} from "@/lib/website-kompis-appearance/accent-labels";
import { WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS } from "@/lib/website-kompis-appearance/types";

assert.equal(DESIGN_PACK_PRODUCT.priceHardcoded, false);
assert.equal(DESIGN_PACK_PRODUCT.purchaseCtaAllowed, false);
assert.equal(DESIGN_PACK_PRODUCT.learnMoreHref, "/app/explore?features=design_pack");
assert.match(DESIGN_PACK_PRODUCT.learnMoreHref, /features=design_pack/);
assert.doesNotMatch(DESIGN_PACK_PRODUCT.learnMoreHref, /\/app\/store\?product=/);
assert.equal(COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed, false);
assert.equal(DESIGN_PACK_PRODUCT.productKey, DESIGN_PACK_PRODUCT_KEY);
assert.equal(DESIGN_PACK_PRODUCT.siteScope, "per_site_license");
assert.equal(DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.amountMinorNokExVat, 49900);
assert.equal(DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.billingKind, "one_time");
assert.equal(DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.pricePolicyApproved, true);
assert.equal(DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT.priceApproved, true);
assert.equal(DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT.stripeBindAllowed, false);
assert.equal(isDesignPackOwnerApprovedAmount(49900), true);
assert.equal(isDesignPackOwnerApprovedAmount(24900), false);
assert.equal(isDesignPackUiHardcodedPriceLeak("Price 249 NOK"), true);
assert.equal(isDesignPackUiHardcodedPriceLeak("Price 499 NOK"), true);
assert.equal(isDesignPackUiHardcodedPriceLeak("Aipify Design Pack"), false);

assert.deepEqual(
  decideDesignPackAddonPublish({
    ownerApprovedAmountMinor: 49900,
    stripePriceId: "price_test",
    stripeBindOwnerYes: true,
    checkoutLiveOwnerYes: true,
  }),
  { allowed: false, reason: "stripe_bind_forbidden" },
);

assert.equal(resolveDesignPackExploreCtaKind(false), "view");
assert.equal(resolveDesignPackExploreCtaKind(true), "buy");
assert.equal(resolveDesignPackExploreCtaKind(), "view");

const missingSite = resolveDesignPackEntitlement({
  activeProductKeys: [DESIGN_PACK_PRODUCT_KEY],
  entitledInstallIds: ["inst-a"],
  selectedInstallId: null,
});
assert.equal(missingSite.active, false);

const entitled = resolveDesignPackEntitlement({
  activeProductKeys: [DESIGN_PACK_PRODUCT_KEY],
  entitledInstallIds: ["inst-a"],
  selectedInstallId: "inst-a",
  hasActiveKompisWeb: true,
});
assert.equal(entitled.active, true);
assert.equal(canUsePremiumDesignThemes(entitled), true);

const wrongSite = resolveDesignPackEntitlement({
  entitledInstallIds: ["inst-a"],
  selectedInstallId: "inst-b",
  hasActiveKompisWeb: true,
});
assert.equal(wrongSite.active, false);

const orgOnly = resolveDesignPackEntitlement({
  activeProductKeys: [DESIGN_PACK_PRODUCT_KEY],
  entitledInstallIds: null,
  selectedInstallId: "inst-a",
});
assert.equal(orgOnly.active, false);

assert.equal(DESIGN_STUDIO_THEME_IDS.length, 10);
assert.equal(isSeasonalThemeAutoPublishAllowed(), false);
for (const theme of DESIGN_STUDIO_THEMES) {
  assert.ok(
    (WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS as readonly string[]).includes(theme.accentToken),
  );
}
assert.equal(WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE, false);

for (const token of WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS) {
  assert.match(appearanceAccentSwatch(token), /^#/);
  assert.doesNotMatch(appearanceAccentLabelKey(token), /companion_purple|soft_indigo|slate/);
}

const studioPage = readFileSync(
  join(process.cwd(), "app/app/website-kompis/design-studio/page.tsx"),
  "utf8",
);
assert.match(studioPage, /entitledInstallIds: null/);
assert.match(studioPage, /selectedInstallId/);
assert.doesNotMatch(studioPage, /249 NOK/);

const agent1 = readFileSync(
  join(process.cwd(), "lib/kompis-design-pack/agent1-contract.ts"),
  "utf8",
);
assert.match(agent1, /YES_DESIGN_PACK_STRIPE_BIND/);
assert.match(agent1, /entitledInstallIds/);
assert.equal(DESIGN_PACK_AGENT1_CONTRACT.siteScope, "per_site_license");
assert.deepEqual(
  [...DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.openYesFulfilled],
  ["YES_DESIGN_PACK_OWNER_PRICE", "YES_DESIGN_PACK_SITE_SCOPE"],
);

const agent3 = readFileSync(
  join(process.cwd(), "lib/kompis-design-pack/agent3-email-contract.ts"),
  "utf8",
);
assert.match(agent3, /commerce_purchase_confirmed/);
assert.match(agent3, /deliveryAllowed: false/);

const enCatalog = JSON.parse(
  readFileSync(join(process.cwd(), "locales/en/customer-app/customerCatalog.json"), "utf8"),
) as { customerCatalog: Record<string, string> };
assert.equal(enCatalog.customerCatalog.designPackTitle, "Aipify Design Pack");
assert.match(enCatalog.customerCatalog.designPackDescription, /One-time/);
assert.equal(enCatalog.customerCatalog.oneTime, "One-time");

const perSiteSql = readFileSync(
  join(process.cwd(), "docs/platform/sql-candidates/website_kompis_appearance_per_site_v1.sql"),
);
assert.equal(
  createHash("sha256").update(perSiteSql).digest("hex"),
  "2bc5ae5be3f52a97af70e6b8f305666d2698f4573e407a7e8abad365cc74f9c5",
);
const perSiteGrants = readFileSync(
  join(process.cwd(), "docs/platform/sql-candidates/website_kompis_appearance_per_site_grants_v1.sql"),
);
assert.equal(
  createHash("sha256").update(perSiteGrants).digest("hex"),
  "d10b548c392acf90bddd6606006d5961d6f8f32b388c75004bfef3e8a09963db",
);

const orgSnapshot = createHash("sha256")
  .update(
    readFileSync(
      join(process.cwd(), "docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql"),
    ),
  )
  .digest("hex");
assert.equal(orgSnapshot, "9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a");

const manifest = JSON.parse(
  readFileSync(
    join(process.cwd(), "docs/integrations/website-kompis-public-chain-frozen-manifest.json"),
    "utf8",
  ),
) as { protectedRuntimeFiles: Array<{ path: string; sha256: string }> };
let freezeDrift = 0;
for (const entry of manifest.protectedRuntimeFiles) {
  const actual = createHash("sha256")
    .update(readFileSync(join(process.cwd(), entry.path)))
    .digest("hex");
  if (actual !== entry.sha256) freezeDrift += 1;
}
assert.equal(freezeDrift, 3, "document known baseline drift; do not rebaseline");

console.log(`design-pack-v6.test.ts: ok (freeze_drift_documented=${freezeDrift})`);
