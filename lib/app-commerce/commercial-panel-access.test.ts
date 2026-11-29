import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

describe("resolveCommercialPanelAccess — paid commercial preference", () => {
  const src = readFileSync(
    join(process.cwd(), "lib/app-commerce/commercial-panel-access.ts"),
    "utf8",
  );
  const layout = readFileSync(
    join(process.cwd(), "app/app/sales-partner/layout.tsx"),
    "utf8",
  );
  const surfaces = readFileSync(
    join(process.cwd(), "lib/sales-partner-commercial-product/commercial-surfaces.ts"),
    "utf8",
  );
  const nav = readFileSync(join(process.cwd(), "lib/app-portal/nav-config.ts"), "utf8");
  const bindings = readFileSync(
    join(process.cwd(), "lib/app-portal/foundation-nav/bindings.ts"),
    "utf8",
  );

  it("reads tenant_commercial before CSP/growth portal", () => {
    const bodyStart = src.indexOf("export const resolveCommercialPanelAccess");
    assert.ok(bodyStart > 0);
    const body = src.slice(bodyStart);
    const commercialIdx = body.indexOf("await readTenantCommercialLicenseForOwner");
    const portalIdx = body.indexOf("await resolvePartnersPortalServerAccess");
    assert.ok(commercialIdx > 0);
    assert.ok(portalIdx > 0);
    assert.ok(
      commercialIdx < portalIdx,
      "commercial license must be preferred before CSP portal gate",
    );
    assert.match(src, /source: "tenant_commercial"/);
    assert.match(src, /activeSellerCount/);
    assert.match(src, /commercial_license_not_operational/);
  });

  it("skips CSP portal provider for tenant_commercial", () => {
    assert.match(layout, /access\.source === "tenant_commercial"/);
    assert.match(layout, /CspPortalSessionProvider/);
  });

  it("sellers admin surface and nav point at /sellers", () => {
    assert.match(surfaces, /id: "sellers"/);
    assert.match(surfaces, /\/sellers/);
    assert.match(bindings, /salesPartnerSellers: "\/app\/sales-partner\/sellers"/);
    assert.match(nav, /id: "salesPartnerSellers"/);
    assert.match(nav, /salesPartnerSellers/);
  });
});
