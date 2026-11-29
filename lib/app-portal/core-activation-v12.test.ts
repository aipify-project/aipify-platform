import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CUSTOMER_CATALOG_HIDDEN_PROVIDER_KEYS } from "@/lib/app-portal/integrations/customer-catalog-visibility";
import { KOMPIS_MULTI_WEBSITE_AGENT1_CONTRACT } from "@/lib/kompis-multi-website/agent1-contract";
import {
  WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE,
  WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE,
} from "@/lib/website-kompis-appearance";
import { TEAM_INVITE_DELIVERY_CONNECTED } from "@/lib/app-portal/team/invite-transport";
import { decideBedriftStagingApply, BEDRIFT_STAGING_INSPECT_V12 } from "@/lib/app-portal/team/bedrift-staging-activation-preflight";
import { shouldIncludeFaqRowForVisitor } from "@/lib/website-kompis-visitor-faq-isolation/policy";

const ROOT = process.cwd();
function read(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

assert.deepEqual([...CUSTOMER_CATALOG_HIDDEN_PROVIDER_KEYS], ["stripe", "canva"]);
assert.equal(KOMPIS_MULTI_WEBSITE_AGENT1_CONTRACT.purchaseCtaAllowed, false);
assert.equal(WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE, false);
assert.equal(WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE, false);
assert.equal(TEAM_INVITE_DELIVERY_CONNECTED, false);

const teamAction = read("app/api/app/team/action/route.ts");
assert.match(teamAction, /restore_unavailable/);
assert.match(teamAction, /has_organization_permission/);
assert.match(teamAction, /Unauthorized/);

const remove = read("app/api/app-portal/integrations/remove/route.ts");
assert.match(remove, /remove_app_portal_integration_connection/);
assert.match(remove, /Unauthorized/);
const testRoute = read("app/api/app-portal/integrations/test/route.ts");
assert.match(testRoute, /test_app_portal_integration_connection/);
assert.doesNotMatch(testRoute, /fake connected/i);

assert.equal(decideBedriftStagingApply(BEDRIFT_STAGING_INSPECT_V12.present).memberStatus.apply, false);

assert.equal(
  shouldIncludeFaqRowForVisitor({
    faqInstallId: "11111111-1111-4111-8111-111111111111",
    resolvedInstallId: "11111111-1111-4111-8111-111111111111",
    tenantActiveVerifiedInstallCount: 2,
    contextTrusted: false,
  }),
  false,
);
assert.equal(
  shouldIncludeFaqRowForVisitor({
    faqInstallId: "11111111-1111-4111-8111-111111111111",
    resolvedInstallId: null,
    tenantActiveVerifiedInstallCount: 1,
    contextTrusted: true,
  }),
  false,
);
assert.equal(
  shouldIncludeFaqRowForVisitor({
    faqInstallId: "11111111-1111-4111-8111-111111111111",
    resolvedInstallId: "22222222-2222-4222-8222-222222222222",
    tenantActiveVerifiedInstallCount: 2,
    contextTrusted: true,
  }),
  false,
);

console.log("core-activation-v12.test.ts: ok");
