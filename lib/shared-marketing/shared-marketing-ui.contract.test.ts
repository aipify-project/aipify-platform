import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  SHARED_MARKETING_CHANNELS,
  SHARED_MARKETING_FORMATS,
  SHARED_MARKETING_CHANNEL_BRAND_SRC,
  SHARED_MARKETING_CHANNEL_ASSET_GAP,
  SHARED_MARKETING_WRITES_ACTIVATED,
  SHARED_MARKETING_PUBLISH_ACTIVATED,
  SHARED_MARKETING_STORAGE_ACTIVATED,
} from "./index";

assert.equal(SHARED_MARKETING_CHANNELS.length, 9);
assert.equal(SHARED_MARKETING_FORMATS.length, 9);
assert.equal(SHARED_MARKETING_WRITES_ACTIVATED, false);
assert.equal(SHARED_MARKETING_PUBLISH_ACTIVATED, false);
assert.equal(SHARED_MARKETING_STORAGE_ACTIVATED, false);
assert.equal(SHARED_MARKETING_CHANNEL_ASSET_GAP.status, "TEMPORARY_FALLBACK");

const root = process.cwd();
for (const [key, src] of Object.entries(SHARED_MARKETING_CHANNEL_BRAND_SRC)) {
  const rel = src.replace(/^\//, "");
  assert.ok(existsSync(join(root, "public", rel)), `missing channel asset ${key}`);
}

const hub = readFileSync(
  join(root, "components/app/sales-partner-commercial/SalesPartnerMarketingHubPanel.tsx"),
  "utf8",
);
assert.match(hub, /SharedMarketingBannerLibraryPanel/);
assert.match(hub, /tab=banners/);
assert.match(hub, /noticeCorePending/);

const bannerPanel = readFileSync(
  join(root, "components/shared-marketing/SharedMarketingBannerLibraryPanel.tsx"),
  "utf8",
);
assert.match(bannerPanel, /\/api\/shared-marketing\/packages/);
assert.match(bannerPanel, /resolveSharedMarketingCustomerNotice/);
assert.match(bannerPanel, /readImageDimensions/);

const overview = readFileSync(
  join(root, "components/app/sales-partner-commercial/SalesPartnerRecruitmentOverviewCard.tsx"),
  "utf8",
);
assert.match(overview, /lg:grid-cols-2/);
assert.match(overview, /SalesPartnerSetupChecklist/);

const preview = readFileSync(
  join(root, "components/app/sales-partner-commercial/SalesPartnerRecruitmentPreviewClient.tsx"),
  "utf8",
);
assert.match(preview, /localStorage/);
assert.match(preview, /postMessage/);

const studio = readFileSync(
  join(root, "components/app/website-kompis/KompisDesignStudioPanel.tsx"),
  "utf8",
);
assert.match(studio, /KompisVisitorWidgetAppPreview/);
assert.match(studio, /mode="mobile"/);

const sellerCenter = readFileSync(
  join(root, "components/sales-partner/marketing-materials/SellerMarketingMaterialsCenter.tsx"),
  "utf8",
);
assert.match(sellerCenter, /SharedMarketingSellerCampaignShelf/);

const platformMaterials = readFileSync(
  join(root, "app/platform/sellers/materials/page.tsx"),
  "utf8",
);
assert.match(platformMaterials, /SharedMarketingBannerLibraryPanel/);
assert.match(platformMaterials, /growth_partners_csp/);

console.log("shared-marketing-ui.contract.test.ts: ok");
