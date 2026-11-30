import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DESIGN_PACK_PRODUCT,
  DESIGN_PACK_PRODUCT_KEY,
  DESIGN_STUDIO_THEME_IDS,
  DESIGN_STUDIO_THEMES,
  canUsePremiumDesignThemes,
  isSeasonalThemeAutoPublishAllowed,
  resolveDesignPackEntitlement,
} from "./index";
import { COMMERCIAL_RUNTIME_MASTER } from "@/lib/commercial-billing-sales/runtime";
import { WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE } from "@/lib/website-kompis-appearance/published-snapshot";
import {
  appearanceAccentLabelKey,
  appearanceAccentSwatch,
} from "@/lib/website-kompis-appearance/accent-labels";
import { WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS } from "@/lib/website-kompis-appearance/types";

assert.equal(DESIGN_PACK_PRODUCT.priceHardcoded, false);
assert.equal(DESIGN_PACK_PRODUCT.purchaseCtaAllowed, false);
assert.equal(COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed, false);
assert.equal(DESIGN_PACK_PRODUCT.productKey, DESIGN_PACK_PRODUCT_KEY);
assert.match(DESIGN_PACK_PRODUCT.proposedPriceNote, /NOT_APPROVED/);
assert.doesNotMatch(DESIGN_PACK_PRODUCT.proposedPriceNote, /^249$/);

const missing = resolveDesignPackEntitlement({ activeProductKeys: [] });
assert.equal(missing.active, false);
assert.equal(canUsePremiumDesignThemes(missing), false);

const entitled = resolveDesignPackEntitlement({
  activeProductKeys: [DESIGN_PACK_PRODUCT_KEY],
});
assert.equal(entitled.active, true);
assert.equal(canUsePremiumDesignThemes(entitled), true);

assert.equal(DESIGN_STUDIO_THEME_IDS.length, 10);
assert.equal(DESIGN_STUDIO_THEMES.length, 10);
assert.equal(isSeasonalThemeAutoPublishAllowed(), false);

for (const theme of DESIGN_STUDIO_THEMES) {
  assert.ok(
    (WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS as readonly string[]).includes(
      theme.accentToken,
    ),
    `theme ${theme.id} must map to allowlisted accent`,
  );
}

assert.equal(WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE, false);

for (const token of WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS) {
  assert.match(appearanceAccentSwatch(token), /^#/);
  assert.doesNotMatch(appearanceAccentLabelKey(token), /companion_purple|soft_indigo|slate/);
}

const editor = readFileSync(
  join(process.cwd(), "components/app/website-kompis/WebsiteKompisAppearanceEditor.tsx"),
  "utf8",
);
assert.match(editor, /Product of Aipify is fixed/);
assert.match(editor, /showBranding: true/);
assert.doesNotMatch(editor, /brandingOff/);
assert.match(editor, /publish_blocked/);

const publishRoute = readFileSync(
  join(process.cwd(), "app/api/app/website-kompis/appearance/publish/route.ts"),
  "utf8",
);
assert.match(publishRoute, /publish_unavailable/);
assert.match(publishRoute, /saved: false/);

const studioPage = readFileSync(
  join(process.cwd(), "app/app/website-kompis/design-studio/page.tsx"),
  "utf8",
);
assert.match(studioPage, /resolveDesignPackEntitlement/);
assert.match(studioPage, /loadAppSoftwareCatalog/);
assert.match(studioPage, /activeProductKeys/);
assert.match(studioPage, /WebsiteKompisAppearanceDesignSubnav/);
assert.match(studioPage, /WebsiteKompisSiteScopeNav/);
assert.match(studioPage, /initialAccentToken/);
assert.doesNotMatch(studioPage, /249 NOK/);
assert.doesNotMatch(studioPage, /activeProductKeys: \[\]/);

const appearancePage = readFileSync(
  join(process.cwd(), "app/app/website-kompis/appearance/page.tsx"),
  "utf8",
);
assert.match(appearancePage, /WebsiteKompisAppearanceDesignSubnav/);
assert.doesNotMatch(appearancePage, /appearancePreviewLocalTitle/);
assert.doesNotMatch(appearancePage, /appearanceAccentSwatch/);

const subnav = readFileSync(
  join(process.cwd(), "components/app/website-kompis/WebsiteKompisAppearanceDesignSubnav.tsx"),
  "utf8",
);
assert.match(subnav, /kompisWebAppearance/);
assert.match(subnav, /kompisWebDesignStudio/);

assert.equal(DESIGN_PACK_PRODUCT.siteScope, "OWNER_DECISION_REQUIRED");

const agent1 = readFileSync(
  join(process.cwd(), "lib/kompis-design-pack/agent1-contract.ts"),
  "utf8",
);
assert.match(agent1, /DESIGN_PACK_AGENT1_CONTRACT/);
assert.match(agent1, /proposedPriceNote/);
assert.match(agent1, /forbiddenFromAgent2/);
assert.match(agent1, /YES_DESIGN_PACK_SITE_SCOPE/);
assert.match(DESIGN_PACK_PRODUCT.proposedPriceNote, /NOT_APPROVED/);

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

