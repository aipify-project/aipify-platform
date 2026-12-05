#!/usr/bin/env node
/**
 * Read-only export of Kompis Core action registry reference.
 * No database access. No enrichment.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

async function main() {
  // Use dynamic import via tsx runtime when executed with npx tsx.
  const { listKompisNavigationActions } = await import(
    pathToFileURL(path.join(ROOT, "lib/kompis-navigation/index.ts")).href
  );
  const { createTranslator } = await import(
    pathToFileURL(path.join(ROOT, "lib/i18n/translate.ts")).href
  );

  function loadJson(rel) {
    return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
  }

  function buildDict(locale) {
    const platform = loadJson(`locales/${locale}/platform.json`);
    const customerApp = loadJson(`locales/${locale}/customerApp.json`);
    const portalPath = path.join(ROOT, `locales/${locale}/customer-app/portalStructure.json`);
    const companionPath = path.join(
      ROOT,
      `locales/${locale}/customer-app/companionPlatformKnowledge.json`,
    );
    const portal = fs.existsSync(portalPath) ? loadJson(`locales/${locale}/customer-app/portalStructure.json`) : {};
    const companion = fs.existsSync(companionPath)
      ? loadJson(`locales/${locale}/customer-app/companionPlatformKnowledge.json`)
      : {};
    const partnersPath = path.join(ROOT, `locales/${locale}/partners.json`);
    const partners = fs.existsSync(partnersPath) ? loadJson(`locales/${locale}/partners.json`) : {};
    return {
      platform,
      partners,
      customerApp: {
        ...customerApp,
        portalStructure: customerApp.portalStructure || portal,
        companionPlatformKnowledge: customerApp.companionPlatformKnowledge || companion,
      },
    };
  }

  function lookLikeKey(value) {
    return (
      !value ||
      value.startsWith("platform.") ||
      value.startsWith("customerApp.") ||
      value.startsWith("partners.")
    );
  }

  function roleForSurfaces(surfaces) {
    const set = new Set(surfaces);
    const roles = [];
    if (set.has("platform")) roles.push("platform_admin (platform_admins)");
    if (set.has("support")) roles.push("platform_support (platform_admins)");
    if (set.has("app")) {
      roles.push("customer users owner|admin|support|staff|read_only (tenant-scoped)");
    }
    if (set.has("growth_partner")) roles.push("Growth Partner portal actor");
    if (set.has("merchant_sales_partner")) roles.push("Merchant Sales Partner actor");
    if (set.has("public")) roles.push("public allowlist only");
    return roles.join("; ") || "unspecified";
  }

  function tenantContext(surfaces) {
    const set = new Set(surfaces);
    if (set.has("platform") || set.has("support")) {
      return "Platform operator context; no cross-tenant customer operational data. Company context via authorized Core lookups (customer_identity_profile_v1_20261205 when needed).";
    }
    if (set.has("app") || set.has("merchant_sales_partner")) {
      return "APP tenant: server-resolved company_id/organization; reuse customer_identity_profile_v1_20261205; client must not supply tenant IDs for routing.";
    }
    if (set.has("growth_partner")) {
      return "Partner program scope; attribution only — partners do not own customers.";
    }
    if (set.has("public")) return "No tenant secrets; public allowlist only.";
    return "Server-resolved identity/tenant only.";
  }

  const enT = createTranslator(buildDict("en"), { devMode: false, locale: "en" });
  const noT = createTranslator(buildDict("no"), { devMode: false, locale: "no" });
  const actions = [...listKompisNavigationActions()].sort((a, b) =>
    a.actionKey.localeCompare(b.actionKey),
  );

  const lines = [];
  lines.push("AIPIFY_KOMPIS_CORE_ACTION_REGISTRY_REFERENCE_V1");
  lines.push("Date: 2026-12-05");
  lines.push("Agent: 5");
  lines.push("Status: READ-ONLY REFERENCE — no database changes");
  lines.push("Source: lib/kompis-navigation (listKompisNavigationActions)");
  lines.push(`Total registered action keys: ${actions.length}`);
  lines.push("");
  lines.push("CLASSIFICATION");
  lines.push("  All entries in this registry are NAVIGATION destinations (navigate).");
  lines.push("  They are NOT protected mutation / execute-protected-action adapters.");
  lines.push("  Navigation never grants access; destination re-authorizes actor + tenant.");
  lines.push("  Protected action execution remains Trust/Action Center / AEF — out of this registry.");
  lines.push("");
  lines.push("========================================================================");
  lines.push("UI vs DATABASE CLASSIFICATION (805 drafts preserved)");
  lines.push("========================================================================");
  lines.push("Owner UI / business baseline: 705 FAQ + 100 articles = 805 drafts.");
  lines.push("Production Core source classification (post action_keys apply, unchanged counts):");
  lines.push("  source=faq_update              → 700 rows");
  lines.push("  source=internal_documentation  → 105 rows");
  lines.push("  total                          → 805 rows (all draft; published=0)");
  lines.push("");
  lines.push("Relation:");
  lines.push("  The UI splits FAQ vs Articles by Knowledge Center product surface / kind");
  lines.push("  (FAQ editor vs article editor, CSV kind=faq|article).");
  lines.push("  The database stores both in knowledge_evolution_articles and classifies by");
  lines.push("  `source` (faq_update vs internal_documentation) plus import kind metadata.");
  lines.push("  705/100 is the owner-facing catalog split; 700/105 is the live source column");
  lines.push("  split for the same 805 identities. No rows were deleted or republished.");
  lines.push("  action_keys column added with default {} — no enrichment/backfill.");
  lines.push("");
  lines.push("========================================================================");
  lines.push("CSV HEADERS");
  lines.push("========================================================================");
  lines.push("FAQ required:");
  lines.push(
    "  external_id,locale,audience_keys,category_key,subcategory_key,product_keys,panel_keys,question,answer,canonical_url,source_ref",
  );
  lines.push("FAQ optional:");
  lines.push("  action_keys");
  lines.push("");
  lines.push("Article required:");
  lines.push(
    "  external_id,locale,audience_keys,category_key,subcategory_key,product_keys,panel_keys,title,body,canonical_url,source_ref",
  );
  lines.push("Article optional:");
  lines.push("  action_keys");
  lines.push("");
  lines.push("Multi-value delimiter: |");
  lines.push("canonical_url = source/reference only (not executable).");
  lines.push("action_keys = pipe-delimited Core registry keys; labels/icons/hrefs from registry.");
  lines.push("");
  lines.push("Valid examples:");
  lines.push("  action_keys=teamMembers");
  lines.push("  action_keys=companyProfile|invoices");
  lines.push("  action_keys=platform.customers|platform.knowledgeCenter");
  lines.push("  action_keys=connectIntegration");
  lines.push("");
  lines.push("Invalid examples (rejected as unknown_action_key):");
  lines.push("  action_keys=/app/team");
  lines.push("  action_keys=https://evil.example");
  lines.push("  action_keys=not_a_real_key");
  lines.push("");
  lines.push("========================================================================");
  lines.push("ACTION KEY CATALOG");
  lines.push("========================================================================");
  lines.push("");

  for (const a of actions) {
    const enRaw = enT(a.labelKey);
    const noRaw = noT(a.labelKey);
    const enLabel = lookLikeKey(enRaw) ? a.actionKey : enRaw;
    const noLabel = lookLikeKey(noRaw) ? enLabel : noRaw;
    lines.push("---");
    lines.push(`action_key: ${a.actionKey}`);
    lines.push(`label_en: ${enLabel}`);
    lines.push(`label_no: ${noLabel}`);
    lines.push(`label_key: ${a.labelKey}`);
    lines.push(`icon: ${a.iconId}`);
    lines.push(`canonical_destination: ${a.href}`);
    if (a.allowedQuery) lines.push(`allowed_query: ${a.allowedQuery}`);
    lines.push(`surfaces: ${a.surfaces.join("|")}`);
    lines.push(`audiences: ${a.audiences.join("|")}`);
    lines.push(`required_role: ${roleForSurfaces([...a.surfaces])}`);
    lines.push(`entitlement: ${a.entitlementKey || "none_declared_in_registry"}`);
    lines.push(`tenant_context: ${tenantContext([...a.surfaces])}`);
    lines.push("classification: navigation (not protected_action_execution)");
    if (a.aliases?.length) lines.push(`aliases: ${a.aliases.join(" | ")}`);
    lines.push("");
  }

  lines.push("END OF REGISTRY REFERENCE");
  lines.push("Global Analytics remains next in queue.");
  lines.push("STOP.");

  const out = path.join(ROOT, "docs/platform/AIPIFY_KOMPIS_CORE_ACTION_REGISTRY_REFERENCE_V1.text");
  fs.writeFileSync(out, `${lines.join("\n")}\n`);
  console.log(`Wrote ${out} keys=${actions.length} bytes=${fs.statSync(out).size}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
