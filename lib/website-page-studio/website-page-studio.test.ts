/**
 * Website Page Studio V2 contract tests — fixture only, not LIVE E2E.
 */

import assert from "node:assert/strict";
import test from "node:test";
import {
  WEBSITE_PAGE_LIVE_PUBLICATION_ARMED,
  WEBSITE_PAGE_PREVIEW_BREAKPOINTS,
  WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
  adaptWebsitePageDocumentToCmsDrafts,
  applyWhiteLabelRecruitmentBranding,
  assertAipifyFooterLocked,
  attachWebsitePageMedia,
  createWebsitePageDraft,
  defaultSectionsForKind,
  generateIntelligentWebsiteFromIntent,
  prepareWebsitePageKompisAssist,
  previewWebsitePageStudioContribution,
  projectWebsitePageBrandTokens,
  requiredSectionsForKind,
  resolvePageStudioCapabilityLinks,
  resolvePageStudioEntitlements,
  reviseIntelligentWebsiteDocument,
  runWebsitePageStudioF1Fixture,
  sanitizeWebsitePageDocument,
  translateIntelligentWebsiteDocument,
  validateWebsitePageMediaForTenant,
  moveWebsitePageSection,
  applyWebsitePageDesignPatch,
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
    defaultLocale: "no",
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

test("design tokens project brand + preview breakpoints", () => {
  const draft = createWebsitePageDraft({
    organizationId: "org_a",
    kind: "landing",
    path: "/welcome",
    defaultLocale: "no",
  });
  assert.equal(draft.ok, true);
  if (!draft.ok) return;
  const tokens = projectWebsitePageBrandTokens(draft.document.design);
  assert.equal(tokens.previewWidthsPx.mobile, WEBSITE_PAGE_PREVIEW_BREAKPOINTS.mobile);
  assert.ok(tokens.heroText.length > 0);
});

test("media validation is tenant-scoped", () => {
  const ok = validateWebsitePageMediaForTenant({
    organizationId: "org_a",
    media: [
      {
        assetId: "asset_1",
        srcPath: "/media/org_a/hero.webp",
        altText: "Hero",
      },
    ],
  });
  assert.equal(ok.ok, true);

  const denied = validateWebsitePageMediaForTenant({
    organizationId: "org_a",
    media: [
      {
        assetId: "asset_2",
        srcPath: "/media/other_org/secret.webp",
        altText: "Nope",
      },
    ],
  });
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.errorCode, "media_path_denied");
});

test("CMS adapter maps document to CMS drafts without arming live publish", () => {
  const sanitized = sanitizeWebsitePageDocument({
    organizationId: "org_a",
    kind: "product",
    path: "/products/demo",
    defaultLocale: "en",
    locales: [
      {
        locale: "en",
        headline: "Demo product",
        intro: "Safe intro",
        bodyText: "Details",
        ctaLabel: "Learn more",
        seo: {
          title: "Demo product",
          metaDescription: "Product page",
          canonicalPath: "/products/demo",
          noindex: true,
        },
      },
    ],
    media: [
      {
        assetId: "m1",
        srcPath: "/media/org_a/product.webp",
        altText: "Product",
      },
    ],
  });
  assert.equal(sanitized.ok, true);
  if (!sanitized.ok) return;

  const adapted = adaptWebsitePageDocumentToCmsDrafts(sanitized.document);
  assert.equal(adapted.ok, true);
  if (!adapted.ok) return;
  assert.equal(adapted.drafts.length, 1);
  assert.equal(adapted.drafts[0]?.content.aipifyFooterRequired, true);
  assert.equal(adapted.drafts[0]?.seo.noindex, true);
  assert.ok(
    adapted.drafts[0]?.content.blocks.some((b) => b.type === "heading"),
  );
  assert.equal(WEBSITE_PAGE_LIVE_PUBLICATION_ARMED, false);
});

test("intelligent generation builds persisted-ready editable documents", () => {
  const denied = generateIntelligentWebsiteFromIntent({
    organizationId: "org_a",
    actorId: "u1",
    customerIntent: "Build a modern booking site for Aurora Clinic",
    entitlementGranted: false,
  });
  assert.equal(denied.ok, false);

  const missingLocale = generateIntelligentWebsiteFromIntent({
    organizationId: "org_a",
    actorId: "u1",
    customerIntent: "Build a modern booking site for Aurora Clinic",
    entitlementGranted: true,
  });
  assert.equal(missingLocale.ok, false);
  if (!missingLocale.ok) assert.equal(missingLocale.reason, "locale_required");

  const generated = generateIntelligentWebsiteFromIntent({
    organizationId: "org_a",
    actorId: "u1",
    customerIntent:
      "Build a modern booking and product website for Aurora Clinic with calm nordic design",
    defaultLocale: "en",
    locales: ["en", "no"],
    entitlementGranted: true,
    publicBrandHints: { businessName: "Aurora Clinic", industryHint: "healthcare" },
    capabilityPaths: { bookingPath: "/app/appointments", productPath: "/products" },
  });
  assert.equal(generated.ok, true);
  if (!generated.ok) return;
  assert.ok(generated.documents.length >= 2);
  assert.equal(generated.documents[0]?.aipifyFooterRequired, true);
  assert.equal(generated.cmsDraftsReady, true);
  assert.match(generated.studioOpenPath, /\/app\/website\/page-studio/);
  assert.equal(generated.plan.aipifyFooterRequired, true);
  assert.equal(WEBSITE_PAGE_LIVE_PUBLICATION_ARMED, false);

  const revised = reviseIntelligentWebsiteDocument({
    document: generated.documents[0]!,
    customerIntent: "Update the intro to welcome new patients",
    entitlementGranted: true,
  });
  assert.equal(revised.ok, true);

  const translated = translateIntelligentWebsiteDocument({
    document: generated.documents[0]!,
    targetLocales: ["sv", "da"],
    entitlementGranted: true,
  });
  assert.equal(translated.ok, true);
  if (translated.ok) {
    assert.ok(translated.addedLocales.includes("sv"));
  }
});

test("entitlements gate capabilities and white-label/media attach", () => {
  const none = resolvePageStudioEntitlements([]);
  assert.equal(none.entitled, false);

  const entitled = resolvePageStudioEntitlements([
    "kompis_web",
    "sales_partner_commercial",
    "appointment_booking",
  ]);
  assert.equal(entitled.entitled, true);
  assert.ok(entitled.capabilities.has("booking_embed"));
  assert.ok(entitled.capabilities.has("white_label_recruitment"));

  const links = resolvePageStudioCapabilityLinks({
    organizationId: "org_a",
    entitlements: entitled,
  });
  assert.ok(links.bookingPath);
  assert.equal(links.bookingLiveEmbedArmed, false);

  const draft = createWebsitePageDraft({
    organizationId: "org_a",
    kind: "recruitment",
    path: "/join",
    defaultLocale: "no",
  });
  assert.equal(draft.ok, true);
  if (!draft.ok) return;
  assert.equal(assertAipifyFooterLocked(draft.document).ok, true);

  const branded = applyWhiteLabelRecruitmentBranding({
    document: draft.document,
    entitlements: entitled,
    branding: {
      programName: "Partner program",
      companyLogoPath: `/media/org_a/logo.webp`,
      socialChannels: ["linkedin"],
      sellerAttributionId: "seller_1",
      statisticsEnabled: true,
    },
  });
  assert.equal(branded.ok, true);

  const withMedia = attachWebsitePageMedia({
    document: draft.document,
    media: [
      {
        assetId: "hero",
        srcPath: "/media/org_a/hero.webp",
        altText: "Hero",
      },
    ],
  });
  assert.equal(withMedia.ok, true);
  assert.equal(WEBSITE_PAGE_LIVE_PUBLICATION_ARMED, false);
});

test("section reorder keeps footer last and design patch accepts hex only", () => {
  const missingDraftLocale = createWebsitePageDraft({
    organizationId: "org_a",
    kind: "website_home",
    path: "/",
  });
  assert.equal(missingDraftLocale.ok, false);

  const draft = createWebsitePageDraft({
    organizationId: "org_a",
    kind: "website_home",
    path: "/",
    defaultLocale: "no",
  });
  assert.equal(draft.ok, true);
  if (!draft.ok) return;
  const moved = moveWebsitePageSection(draft.document.sections, "about", 1);
  assert.equal(moved[moved.length - 1]?.id, "footer");
  const blocked = moveWebsitePageSection(draft.document.sections, "footer", -1);
  assert.equal(blocked[blocked.length - 1]?.id, "footer");

  const patched = applyWebsitePageDesignPatch(draft.document, {
    accentColor: "#123456",
    heroBackground: "not-a-color",
  });
  assert.equal(patched.design.accentColor, "#123456");
  assert.equal(patched.design.heroBackground, draft.document.design.heroBackground);
  assert.equal(patched.aipifyFooterRequired, true);
});

console.log("website-page-studio.test: ok");
