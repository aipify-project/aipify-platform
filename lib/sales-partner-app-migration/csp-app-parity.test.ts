/**
 * CSP APP consolidation parity — no /partners bounce; free Aipify seller access.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { freeAipifyPartnerAccessContract } from "../sales-partner-commercial-license/access";
import { mapPartnersHrefToAppHost } from "./phase-c-shared-surfaces";
import { shouldHostCspPartnersSurface } from "./csp-thin-host";

const root = process.cwd();
const readAppPage = (rel: string) =>
  readFileSync(join(root, "app/app/sales-partner", rel), "utf8");

{
  const free = freeAipifyPartnerAccessContract();
  assert.equal(free.purchaseRequired, false);
  assert.equal(free.commercialSkuRequired, false);
  assert.equal(free.accessPolicy, "partner_identity");
}

{
  assert.equal(
    shouldHostCspPartnersSurface({
      kind: "allowed",
      source: "csp",
      authorizedSources: ["csp"],
      userId: "u1",
      organizationId: null,
      maxActiveSellers: null,
      activeSellerCount: null,
      pendingInvitationCount: null,
      licenseLevelKey: null,
      programId: null,
      programContext: {} as never,
      entitlementState: "ACTIVE",
    }),
    true,
  );
  assert.equal(
    shouldHostCspPartnersSurface({
      kind: "allowed",
      source: "tenant_commercial",
      authorizedSources: ["tenant_commercial"],
      userId: "u1",
      organizationId: "org",
      maxActiveSellers: 5,
      activeSellerCount: 1,
      pendingInvitationCount: 0,
      licenseLevelKey: "starter",
      programId: "p1",
      programContext: {} as never,
      entitlementState: "ACTIVE",
    }),
    false,
  );
}

{
  assert.equal(mapPartnersHrefToAppHost("/partners/settlement"), "/app/sales-partner/commissions");
  assert.equal(mapPartnersHrefToAppHost("/partners/referrals/links"), "/app/sales-partner/links");
  assert.equal(mapPartnersHrefToAppHost("/partners/tools/links"), "/app/sales-partner/links");
  assert.equal(
    mapPartnersHrefToAppHost("/partners/marketing/assets?section=library"),
    "/app/sales-partner/materials",
  );
}

{
  const pages = [
    "commissions/page.tsx",
    "links/page.tsx",
    "customers/page.tsx",
    "materials/page.tsx",
    "email-templates/page.tsx",
    "products/page.tsx",
    "sales/page.tsx",
  ] as const;

  for (const page of pages) {
    const src = readAppPage(page);
    assert.equal(
      /redirect\(["']\/partners\//.test(src),
      false,
      `${page} still redirects to /partners`,
    );
  }
}

{
  const layout = readAppPage("layout.tsx");
  assert.match(layout, /CspSalesPartnerAppShell/);
  assert.match(layout, /CSP \/ Growth/);
  assert.match(layout, /CspPortalSessionProvider/);
}

{
  const shell = readFileSync(
    join(root, "lib/sales-partner-app-migration/csp-app-shell.tsx"),
    "utf8",
  );
  assert.equal(
    /(?:import\s*\{[^}]*CspPortalSessionProvider|<CspPortalSessionProvider[\s>])/.test(
      shell,
    ),
    false,
    "CSP APP shell must not nest a second CspPortalSessionProvider (owner QA perf)",
  );
  assert.equal(
    /import\s*\{[^}]*PartnersPortalShell/.test(shell) ||
      /<PartnersPortalShell[\s>]/.test(shell),
    false,
    "CSP APP shell must not nest PartnersPortalShell (panel-in-panel)",
  );
  assert.equal(
    /PlatformKompisAssistantMount/.test(shell),
    false,
    "CSP APP shell must not remount Kompis — APP layout already mounts it",
  );
}

console.log("csp-app-parity.test.ts: ok");
