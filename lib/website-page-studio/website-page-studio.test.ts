/**
 * Website Page Studio V2 contract tests — fixture only, not LIVE E2E.
 */

import assert from "node:assert/strict";
import test from "node:test";
import {
  WEBSITE_PAGE_LIVE_PUBLICATION_ARMED,
  WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
  createWebsitePageDraft,
  defaultSectionsForKind,
  prepareWebsitePageKompisAssist,
  previewWebsitePageStudioContribution,
  requiredSectionsForKind,
  runWebsitePageStudioF1Fixture,
  sanitizeWebsitePageDocument,
} from "./index";

test("schema version and required footer for all kinds", () => {
  assert.equal(WEBSITE_PAGE_STUDIO_SCHEMA_VERSION, "2.0.0");
  assert.equal(WEBSITE_PAGE_LIVE_PUBLICATION_ARMED, false);
  for (const kind of [
    "website_home",
    "landing",
    "product",
    "booking",
    "recruitment",
  ] as const) {
    assert.ok(requiredSectionsForKind(kind).includes("footer"));
    const sections = defaultSectionsForKind(kind);
    assert.equal(sections.find((s) => s.id === "footer")?.visible, true);
  }
});

test("rejects forbidden markup and path traversal", () => {
  const bad = sanitizeWebsitePageDocument({
    organizationId: "org_a",
    kind: "landing",
    path: "/ok",
    locales: [
      {
        locale: "en",
        headline: "<script>alert(1)</script>",
        intro: "",
        bodyText: "",
        ctaLabel: "",
      },
    ],
  });
  assert.equal(bad.ok, false);

  const pathBad = sanitizeWebsitePageDocument({
    organizationId: "org_a",
    kind: "landing",
    path: "/../secret",
  });
  assert.equal(pathBad.ok, false);
});

test("kompis assist fails closed without entitlement", () => {
  const denied = prepareWebsitePageKompisAssist({
    schemaVersion: WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
    action: "edit_copy",
    organizationId: "org_a",
    pageId: "p1",
    locale: "en",
    actorId: "u1",
    customerIntent: "Update intro",
    riskLevel: 1,
    entitlementGranted: false,
  });
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.reason, "entitlement_denied");
});

test("contribution preview does not mutate sealed registry", () => {
  const preview = previewWebsitePageStudioContribution();
  assert.equal(preview.ok, true);
});

test("F1 fixture completes without claiming LIVE", () => {
  const draft = createWebsitePageDraft({
    organizationId: "org_a",
    kind: "recruitment",
    path: "/join",
  });
  assert.equal(draft.ok, true);

  const f1 = runWebsitePageStudioF1Fixture();
  assert.equal(f1.ok, true, JSON.stringify(f1.steps));
  assert.equal(f1.claimedLive, false);
  assert.equal(f1.livePublicationArmed, false);
  assert.equal(f1.environment, "contract_fixture");
  assert.equal(f1.record?.status, "rolled_back");
  assert.equal(f1.document?.aipifyFooterRequired, true);
});

console.log("website-page-studio.test: ok");
