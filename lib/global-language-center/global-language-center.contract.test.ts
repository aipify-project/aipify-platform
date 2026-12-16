import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  AGENT5_SHARED_LOCALE_CONTRACT,
  GLOBAL_LANGUAGE_CENTER_CONTRACT,
  GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH,
  AIPIFY_GLOBAL_SINGLE_SOURCE_OF_TRUTH_AND_SYSTEM_PROPAGATION,
  buildLocalizedPublicPath,
  buildSourceFingerprint,
  detectTranslationFreshness,
  estimateTranslationBatch,
  getGlobalLocaleDefinitions,
  getGlobalMarketDefinitions,
  listProposedUrlPrefixMigrations,
  listPublishedGlobalLocales,
  previewBilingualSupportMessage,
  resolveCompanionProductName,
  resolveEmailRecipientLocale,
  resolveKnowledgeObjectFamilyId,
  resolveLanguageDimensions,
  resolvePublicLocalePathSegment,
  resolveWebsiteCompanionTitle,
  runTranslationBatch,
  toNativeUppercaseName,
  upsertDraftLocale,
} from "./index";
import { buildLanguageCenterBundle } from "./center-bundle";

test("GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH permanent contract is sealed", () => {
  assert.equal(
    GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH.id,
    "GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH",
  );
  assert.equal(GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH.permanent, true);
  assert.equal(GLOBAL_LANGUAGE_CENTER_CONTRACT.competingSqlLocaleRegistryForbidden, true);
  assert.ok(
    GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH.forbidden.includes(
      "competing_sql_locale_enablement_registry",
    ),
  );
  assert.ok(
    GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH.consumerApis.includes(
      "listKnowledgeActiveLocales",
    ),
  );
  assert.ok(
    GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH.forbidden.includes(
      "module_local_hardcoded_active_language_arrays",
    ),
  );
  assert.equal(
    GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH.frozenWebsiteKompisPublicChainPreserved,
    true,
  );
  assert.equal(
    AIPIFY_GLOBAL_SINGLE_SOURCE_OF_TRUTH_AND_SYSTEM_PROPAGATION.id,
    "AIPIFY_GLOBAL_SINGLE_SOURCE_OF_TRUTH_AND_SYSTEM_PROPAGATION",
  );
  assert.equal(
    AIPIFY_GLOBAL_SINGLE_SOURCE_OF_TRUTH_AND_SYSTEM_PROPAGATION.languageRegistry,
    GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH.id,
  );
});

test("bootstrap registry exposes seven published customer-active locales", () => {
  const rows = listPublishedGlobalLocales();
  const ids = rows.map((row) => row.id);
  for (const expected of ["no", "en", "sv", "da", "pl", "uk", "es"]) {
    assert.ok(ids.includes(expected), `missing ${expected}`);
  }
  assert.equal(rows.length, 7);
});

test("metadata locale can be added without editing LOCALES bootstrap", () => {
  const rows = getGlobalLocaleDefinitions({
    metadataLocales: [
      {
        id: "fi",
        bcp47: "fi-FI",
        displayName: "Suomi",
        nativeName: "Suomi",
        status: "draft",
        customerActive: false,
        publicEnabled: false,
      },
    ],
  });
  const fi = rows.find((row) => row.id === "fi");
  assert.ok(fi);
  assert.equal(fi?.source, "metadata");
  assert.equal(fi?.status, "draft");
  assert.equal(fi?.companionProductName, "Buddy");
});

test("Kompis for Nordic locales and Buddy elsewhere", () => {
  assert.equal(resolveCompanionProductName("no"), "Kompis");
  assert.equal(resolveCompanionProductName("sv"), "Kompis");
  assert.equal(resolveCompanionProductName("da"), "Kompis");
  assert.equal(resolveCompanionProductName("en"), "Buddy");
  assert.equal(resolveCompanionProductName("es"), "Buddy");
  assert.equal(resolveWebsiteCompanionTitle("no"), "Website Kompis");
  assert.equal(resolveWebsiteCompanionTitle("en"), "Website Buddy");
});

test("native names uppercase for Latin and Cyrillic scripts", () => {
  assert.equal(toNativeUppercaseName("Norsk", "nb-NO"), "NORSK");
  assert.equal(toNativeUppercaseName("Українська", "uk-UA"), "УКРАЇНСЬКА");
});

test("markets keep locale and URL slug separate; proposed /dk is not live canonical", () => {
  const markets = getGlobalMarketDefinitions();
  const dk = markets.find((row) => row.id === "dk");
  assert.ok(dk);
  assert.equal(dk?.primaryLocaleId, "da");
  assert.equal(dk?.urlPrefix, "da");
  assert.equal(dk?.proposedUrlPrefix, "dk");
  assert.equal(dk?.canonicalIndexed, true);

  const migrations = listProposedUrlPrefixMigrations();
  assert.ok(migrations.some((row) => row.marketId === "dk" && row.proposed === "dk"));
});

test("dimensions never use sender UI as automatic recipient language", () => {
  const resolved = resolveLanguageDimensions({
    uiLocale: "no",
    contentLanguage: "sv",
  });
  assert.equal(resolved.uiLocaleId, "no");
  assert.equal(resolved.contentLanguageId, "sv");
  assert.equal(resolved.recipientLanguageId, "en");
  assert.ok(
    resolved.notes.includes("recipient_language_requires_explicit_preference_defaulted_to_en"),
  );
});

test("email recipient locale priority prefers recipient over organization and sender UI", () => {
  const resolved = resolveEmailRecipientLocale({
    recipientPreferredLocale: "pl",
    organizationDefaultLocale: "no",
    senderUiLocale: "da",
  });
  assert.equal(resolved.localeId, "pl");
  assert.equal(resolved.source, "recipient_preference");
  assert.equal(resolved.rejectedSenderUiLocale, true);
});

test("source hash change marks translation stale; locked stays locked", () => {
  const source = buildSourceFingerprint({
    namespace: "faq",
    key: "welcome",
    sourceLocaleId: "en",
    sourceVersion: "v1",
    sourceText: "Hello",
  });
  const unit = {
    objectFamilyId: "fam-1",
    localeId: "no",
    status: "published" as const,
    source,
    translatedVersion: "v1",
    translatedHash: "abc",
    locked: false,
    updatedAt: null,
  };
  const stale = detectTranslationFreshness({
    unit,
    currentSource: buildSourceFingerprint({
      namespace: "faq",
      key: "welcome",
      sourceLocaleId: "en",
      sourceVersion: "v2",
      sourceText: "Hello world",
    }),
  });
  assert.equal(stale, "stale");

  const locked = detectTranslationFreshness({
    unit: { ...unit, locked: true },
    currentSource: source,
  });
  assert.equal(locked, "locked");
});

test("knowledge object family id is stable for the same namespace+key", () => {
  const a = resolveKnowledgeObjectFamilyId({ namespace: "faq", stableKey: "pricing" });
  const b = resolveKnowledgeObjectFamilyId({ namespace: "faq", stableKey: "pricing" });
  const c = resolveKnowledgeObjectFamilyId({
    namespace: "faq",
    stableKey: "pricing",
    existingFamilyId: "11111111-1111-1111-1111-111111111111",
  });
  assert.equal(a, b);
  assert.equal(c, "11111111-1111-1111-1111-111111111111");
});

test("translation adapter mock completes and paid provider stays blocked", () => {
  const units = [
    {
      objectFamilyId: "fam-1",
      localeId: "en",
      status: "missing" as const,
      source: buildSourceFingerprint({
        namespace: "ui",
        key: "title",
        sourceLocaleId: "en",
        sourceVersion: "1",
        sourceText: "Title",
      }),
      translatedVersion: null,
      translatedHash: null,
      locked: false,
      updatedAt: null,
    },
  ];

  const estimate = estimateTranslationBatch({ targetLocaleId: "no", units, dryRun: true });
  assert.equal(estimate.paidCallsAllowed, false);
  assert.equal(estimate.estimatedCostMinor, 0);

  const dry = runTranslationBatch({ targetLocaleId: "no", units, dryRun: true });
  assert.equal(dry.status, "dry_run");

  const mock = runTranslationBatch({ targetLocaleId: "no", units });
  assert.equal(mock.status, "mock_completed");
  assert.equal(mock.outputs[0]?.status, "draft");

  const blocked = runTranslationBatch({
    targetLocaleId: "no",
    units,
    allowPaidProvider: true,
  });
  assert.equal(blocked.status, "blocked_paid_provider");
});

test("shared Agent 5 contract forbids competing SQL locale registry", () => {
  assert.equal(AGENT5_SHARED_LOCALE_CONTRACT.competingSqlLocaleRegistryForbidden, true);
  assert.equal(AGENT5_SHARED_LOCALE_CONTRACT.familyIdField, "external_id");
  assert.ok(
    AGENT5_SHARED_LOCALE_CONTRACT.authoritativeModules.includes(
      "lib/global-language-center/locale-registry.ts",
    ),
  );
  assert.equal(GLOBAL_LANGUAGE_CENTER_CONTRACT.paidTranslationRequiresOwnerYes, true);
  assert.equal(GLOBAL_LANGUAGE_CENTER_CONTRACT.uiOwner, "agent_3_communication_language");
  assert.deepEqual(GLOBAL_LANGUAGE_CENTER_CONTRACT.tabs, [
    "languages",
    "governance",
    "translations",
    "markets_seo",
    "history",
  ]);
});

test("language center bundle includes governance report with real surface rows", () => {
  const bundle = buildLanguageCenterBundle();
  assert.ok(bundle.governance);
  assert.equal(bundle.governance.contractId, "global_language_governance_v1_20261206");
  assert.ok(bundle.governance.surfaces.some((row) => row.id === "public_pricing"));
  assert.equal(typeof bundle.governance.totals.englishLeakHits, "number");
});

test("public routing keeps reserved paths and proposed /dk offline", () => {
  assert.equal(resolvePublicLocalePathSegment("/api/health").reserved, true);
  assert.equal(resolvePublicLocalePathSegment("/no").ok, true);
  assert.equal(resolvePublicLocalePathSegment("/dk").ok, false);
  assert.equal(buildLocalizedPublicPath({ urlPrefix: "no", restPath: "pricing" }), "/no/pricing");
});

test("bilingual support redacts credentials and never allows send", () => {
  const preview = previewBilingualSupportMessage({
    originalText: "api_key=sk-test-123",
    staffUiLocale: "no",
    recipientPreferredLocale: "en",
  });
  assert.equal(preview.redacted, true);
  assert.equal(preview.sendAllowed, false);
});

test("draft locale upsert appears in language center bundle metadata", () => {
  const created = upsertDraftLocale({
    id: "fi",
    displayName: "Suomi",
    nativeName: "Suomi",
    bcp47: "fi-FI",
  });
  assert.equal(created.ok, true);
  const bundle = buildLanguageCenterBundle();
  assert.ok(bundle.languages.some((row) => row.id === "fi" && row.status === "draft"));
  assert.equal(bundle.gates.paidTranslationAllowed, false);
  assert.equal(bundle.gates.gscWritesAllowed, false);
  assert.equal(bundle.gates.emailSendAllowed, false);
});

test("Y1 staging SQL candidate forbids competing locale registry and wires RPCs", () => {
  const body = readFileSync(
    "supabase/migrations/candidates/20261205083000_platform_language_center_persistence_v1.sql",
    "utf8",
  );
  assert.doesNotMatch(body, /create table if not exists public\.aipify_locale_registry/i);
  assert.match(body, /platform_language_definitions/);
  assert.match(body, /platform_translation_units/);
  assert.match(body, /get_platform_language_center_bundle/);
  assert.match(body, /external_id/);
});
