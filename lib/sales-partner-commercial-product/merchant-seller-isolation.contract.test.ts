import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

const helper = read("lib/sales-partner-commercial-product/is-tenant-commercial-access.ts");
assert.match(helper, /isMerchantSellerAccess/);
assert.match(helper, /MERCHANT_SELLER_HOME_PATH = "\/app\/sales-partner\/products"/);

const redirectHelper = read(
  "lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host.ts",
);
assert.match(redirectHelper, /isMerchantSellerAccess/);
assert.match(redirectHelper, /MERCHANT_SELLER_HOME_PATH/);

const isolatedPages = [
  "app/app/sales-partner/sales/page.tsx",
  "app/app/sales-partner/commissions/page.tsx",
  "app/app/sales-partner/links/page.tsx",
  "app/app/sales-partner/customers/page.tsx",
  "app/app/sales-partner/materials/page.tsx",
  "app/app/sales-partner/marketing/page.tsx",
  "app/app/sales-partner/academy/page.tsx",
  "app/app/sales-partner/email-templates/page.tsx",
  "app/app/sales-partner/certificates/page.tsx",
  "app/app/sales-partner/tools/page.tsx",
  "app/app/sales-partner/leads/page.tsx",
  "app/app/sales-partner/pipeline/page.tsx",
  "app/app/sales-partner/help/page.tsx",
  "app/app/sales-partner/help/getting-started/page.tsx",
  "app/app/sales-partner/help/commission/page.tsx",
  "app/app/sales-partner/help/contact/page.tsx",
  "app/app/sales-partner/sales-page/page.tsx",
] as const;

for (const page of isolatedPages) {
  const src = read(page);
  assert.ok(
    src.includes("tenant_seller") ||
      src.includes("isMerchantSellerAccess") ||
      src.includes("redirectMerchantSellerFromAipifyHost"),
    `${page} must keep company sellers off Aipify seller hosts`,
  );
  assert.equal(
    /redirect\(["']\/partners\//.test(src),
    false,
    `${page} must not bounce to /partners`,
  );
}

assert.match(read("app/app/sales-partner/sales/page.tsx"), /tenant_seller/);
assert.match(
  read("app/app/sales-partner/sales/page.tsx"),
  /redirect\("\/app\/sales-partner\/commissions"\)/,
);
assert.match(
  read("app/app/sales-partner/commissions/page.tsx"),
  /SalesPartnerSellerCommissionLedgerPanel/,
);
assert.match(
  read("app/app/sales-partner/materials/page.tsx"),
  /SalesPartnerMaterialsLibraryPanel/,
);
assert.match(
  read("app/app/sales-partner/links/page.tsx"),
  /SalesPartnerSellerMerchantLinksPanel/,
);
assert.doesNotMatch(
  read("app/app/sales-partner/links/page.tsx"),
  /MERCHANT_SELLER_HOME_PATH/,
);
assert.match(
  read("app/app/sales-partner/messages/page.tsx"),
  /viewerRole="seller"/,
);
assert.doesNotMatch(
  read("app/app/sales-partner/messages/page.tsx"),
  /tenant_seller"\) \{\s*redirect\("\/app\/sales-partner\/products"\)/,
);
assert.match(
  read("app/app/sales-partner/layout.tsx"),
  /MerchantSellerWorkspaceNavLoader/,
);
assert.match(
  read("app/app/academy/page.tsx"),
  /MerchantSellerWorkspaceNavLoader/,
);
assert.match(
  read("app/app/profile/page.tsx"),
  /MerchantSellerWorkspaceNavLoader/,
);
assert.match(
  read("lib/app-portal/merchant-seller-nav.ts"),
  /\/app\/academy/,
);
assert.doesNotMatch(
  read("lib/app-portal/merchant-seller-nav.ts"),
  /\/partners\//,
);
assert.match(
  read("lib/tenant/resolve-app-layout-branch.ts"),
  /isSellerAccountSurface/,
);
assert.match(
  read("app/api/app/sales-partner/materials/route.ts"),
  /tenant_seller/,
);
assert.match(
  read("app/app/academy/page.tsx"),
  /SELLER_ACADEMY_HUB_ROUTE/,
);
assert.match(
  read("lib/app-portal/merchant-seller-nav.ts"),
  /\/app\/academy/,
);
assert.match(
  read("lib/tenant/resolve-app-layout-branch.ts"),
  /isAcademyLearnerSurface/,
);
assert.doesNotMatch(
  read("app/app/sales-partner/sales/page.tsx"),
  /ctx\.mode === "csp" \|\| ctx\.mode === "tenant_seller"/,
);

console.log("merchant-seller-isolation contracts: ok");
