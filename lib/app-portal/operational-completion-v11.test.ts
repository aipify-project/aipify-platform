import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { LOCALES } from "@/lib/i18n/config";
import { CUSTOMER_CATALOG_HIDDEN_PROVIDER_KEYS } from "@/lib/app-portal/integrations/customer-catalog-visibility";
import {
  WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE,
  WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE,
} from "@/lib/website-kompis-appearance";
import { TEAM_INVITE_DELIVERY_CONNECTED } from "@/lib/app-portal/team/invite-transport";
import { WEBSITE_KOMPIS_VISITOR_FAQ_ISOLATION_STATUS } from "@/lib/website-kompis-visitor-faq-isolation/policy";

const ROOT = process.cwd();

function sha256(rel: string): string {
  return createHash("sha256").update(readFileSync(join(ROOT, rel))).digest("hex");
}

function read(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

// Support reopen → reply gate wired in detail panel
const detailPanel = read("components/app/app-portal/SupportRequestDetailPanel.tsx");
assert.match(detailPanel, /canCustomerReplyOnSupportCase/);
assert.match(detailPanel, /reopenBeforeReply/);
assert.match(detailPanel, /const attachments: unknown\[\] = \[\]/);

// Dashboard + appearance site scope
const dash = read("app/app/website-kompis/page.tsx");
assert.match(dash, /WebsiteKompisSiteScopeNav/);
assert.match(dash, /resolveWebsiteKompisSiteContextForRequest/);
assert.match(dash, /loadWebsiteKompisKnowledgeSummary\(supabase, siteContext\.selectedInstallId\)/);

const appearance = read("app/app/website-kompis/appearance/page.tsx");
assert.match(appearance, /WebsiteKompisSiteScopeNav/);
assert.match(appearance, /appearanceSiteWorkspaceNote/);

// Appearance LIVE flags remain closed
assert.equal(WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE, false);
assert.equal(WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE, false);

// Invite email OFF; Stripe/Canva hidden
assert.equal(TEAM_INVITE_DELIVERY_CONNECTED, false);
assert.deepEqual([...CUSTOMER_CATALOG_HIDDEN_PROVIDER_KEYS], ["stripe", "canva"]);

// Visitor FAQ isolation still partial until Core SQL
assert.equal(WEBSITE_KOMPIS_VISITOR_FAQ_ISOLATION_STATUS.wholeChainIsolation, "partial");
assert.equal(WEBSITE_KOMPIS_VISITOR_FAQ_ISOLATION_STATUS.coreVisitorIsolation, "live_exact_one_null");

// Exact Bedrift / Appearance SQL candidate SHAs (no apply)
assert.equal(
  sha256("docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql"),
  "0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857",
);
assert.equal(
  sha256("docs/platform/sql-candidates/restore_organization_user_v1.sql"),
  "ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91",
);
assert.equal(
  sha256("docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql"),
  "9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a",
);
assert.equal(
  sha256("docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql"),
  "2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0",
);

// i18n keys present in all active locales
for (const locale of LOCALES) {
  const portal = JSON.parse(
    read(`locales/${locale}/customer-app/portalStructure.json`),
  ) as {
    portalStructure: {
      supportRequests: { detail: { reopenBeforeReply?: string } };
      webHub: {
        siteScopeLabel?: string;
        siteScopeHint?: string;
        appearanceSiteWorkspaceNote?: string;
      };
    };
  };
  assert.ok(
    portal.portalStructure.supportRequests.detail.reopenBeforeReply?.trim(),
    `missing reopenBeforeReply in ${locale}`,
  );
  assert.ok(
    portal.portalStructure.webHub.siteScopeLabel?.trim(),
    `missing siteScopeLabel in ${locale}`,
  );
  assert.ok(
    portal.portalStructure.webHub.siteScopeHint?.trim(),
    `missing siteScopeHint in ${locale}`,
  );
  assert.ok(
    portal.portalStructure.webHub.appearanceSiteWorkspaceNote?.trim(),
    `missing appearanceSiteWorkspaceNote in ${locale}`,
  );
}

console.log("operational-completion-v11 tests passed");
