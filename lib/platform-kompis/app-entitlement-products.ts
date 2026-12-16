/**
 * APP Kompis — authorized product / entitlement answers from Core.
 * Never invents products. Distinguishes owned vs available vs unavailable read.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getCustomerBillingCenter,
  getCustomerModulesCenter,
} from "@/lib/commercial-packages/client";
import { parseBillingCenter, parseModulesCenter } from "@/lib/commercial-packages/parse";
import {
  isRawTechnicalIdentifier,
  resolveCustomerFacingFeatureLabel,
} from "@/lib/commercial-packages/package-presentation";
import { loadSubscriptionProductReads } from "@/lib/commercial-packages/load-kompis-product-access";
import { buildWorkspaceProductCards } from "@/lib/commercial-packages/product-hero";
import {
  productAccessReadsUnavailable,
} from "@/lib/commercial-packages/portfolio-presentation";
import { withAsyncTimeout } from "@/lib/core/async-with-timeout";
import type { Translator } from "@/lib/i18n/translate";
import { buildAppEntitlementCommercialAppendix } from "./app-commercial-intelligence";
import { KOMPIS_CATALOG_LOOKUP_TIMEOUT_MS } from "./load-app-catalog-for-ask";

export function isAppEntitlementProductsQuery(message: string): boolean {
  const q = message.trim().toLowerCase().replace(/[?!.]+$/g, "");
  if (!q) return false;
  // Order/buy/bestille belong to commercial discovery — not owned-product entitlement.
  if (/\b(bestille|bestill|order|buy|kjøp|köp|køb|purchase)\b/.test(q)) {
    return false;
  }
  // Norwegian "hvilken" / "hvilke" both count; modules and products.
  if (
    /\b(hvilke|hvilken|which|what|vilka|jakie|які|qué)\b.+\b(produkter|products|moduler|modules|produkt|moduły|модул)\b/.test(
      q,
    ) &&
    /\b(kan|can|bruke|use|available|tilgjengelig|have|har|använda|bruge|używać|використовувати)\b/.test(
      q,
    )
  ) {
    return true;
  }
  if (
    /\b(products|produkter)\b.+\b(can i use|kan jeg bruke|available to me|tilgjengelig for meg)\b/.test(
      q,
    )
  ) {
    return true;
  }
  if (
    /^(hvilke produkter kan jeg bruke|hvilken produkter kan jeg bruke|which products can i use)$/.test(
      q,
    )
  ) {
    return true;
  }
  return false;
}

export function isAppDesignPackActivationQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  const mentionsDesignPack =
    /\b(design\s*pack|designpakke|designpaket|pakiet\s*design|дизайн\s*pack)\b/.test(q);
  if (!mentionsDesignPack) return false;
  return (
    /\b(aktiver|activate|activation|enable|slå\s*på|turn\s*on|how|hvordan|hur|jak|як|cómo)\b/.test(
      q,
    ) || /\b(få|get|buy|kjøp|köp|køb)\b/.test(q)
  );
}

function displayName(raw: unknown, localizeFeature?: (f: string) => string | null): string | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const candidates = [
    row.display_name,
    row.module_name,
    row.package_name,
    row.name,
    row.label,
    row.title,
  ];
  for (const c of candidates) {
    if (typeof c !== "string" || !c.trim()) continue;
    const label = resolveCustomerFacingFeatureLabel(c, localizeFeature);
    if (label) return label;
  }
  return null;
}

function uniqueLabels(items: Array<Record<string, unknown>>, localizeFeature?: (f: string) => string | null): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const label = displayName(item, localizeFeature);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}

function licensePlanLabel(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const candidates = [
    row.plan_display_name,
    row.plan_name,
    row.package_name,
    row.license_plan_name,
    row.subscription_plan_name,
    row.plan_label,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim() && !isRawTechnicalIdentifier(c)) {
      return c.trim();
    }
  }
  const nested = row.subscription ?? row.license ?? row.plan;
  if (nested && typeof nested === "object") {
    return licensePlanLabel(nested);
  }
  return null;
}

export type AppEntitlementProductsAnswer = {
  ok: true;
  answer: string;
  actionKeys: string[];
  confidence: "high" | "medium";
  productCards?: import("./load-app-catalog-for-ask").KompisCatalogProductCard[];
};

export function buildAppDesignPackActivationAnswer(input: {
  t: Translator;
}): AppEntitlementProductsAnswer {
  // Concise once — no duplicate site-scope note or internal jargon.
  return {
    ok: true,
    answer: input.t("platform.platformKompis.assistant.appDesignPackActivation").trim(),
    actionKeys: ["subscription"],
    confidence: "medium",
  };
}

export async function buildAppEntitlementProductsAnswer(input: {
  supabase: SupabaseClient;
  t: Translator;
  locale?: string;
}): Promise<AppEntitlementProductsAnswer | { ok: false; errorCode: "entitlement_unavailable" }> {
  const { t, supabase } = input;
  const locale = input.locale ?? "en";
  try {
    const [billingRaw, modulesRaw, licenseRaw, portfolio] = await withAsyncTimeout(
      Promise.all([
        getCustomerBillingCenter(supabase).catch(() => null),
        getCustomerModulesCenter(supabase).catch(() => null),
        Promise.resolve(supabase.rpc("get_customer_license_center"))
          .then((r) => (r && typeof r === "object" && "data" in r ? (r as { data: unknown }).data : null))
          .catch(() => null),
        loadSubscriptionProductReads().catch(() => null),
      ]),
      KOMPIS_CATALOG_LOOKUP_TIMEOUT_MS,
      "kompis_app_entitlement_reads",
    );

    const billingFailed = billingRaw === null;
    const modulesFailed = modulesRaw === null;
    const billing = parseBillingCenter(billingRaw);
    const modules = parseModulesCenter(modulesRaw);
    const portfolioUnavailable =
      !portfolio || productAccessReadsUnavailable(portfolio.access);

    // All authoritative reads failed — unavailable, not a fake empty catalog.
    if (billingFailed && modulesFailed && licenseRaw == null && !portfolio) {
      return { ok: false, errorCode: "entitlement_unavailable" };
    }

    const localizeFeature = (feature: string) => {
      const alias = feature.trim().toLowerCase().replace(/\s+/g, "_");
      const key = `customerApp.commercialPackages.softwareCatalog.featureLabels.${alias}`;
      const value = t(key);
      if (!value || value === key || isRawTechnicalIdentifier(value)) return null;
      return value;
    };

    const ownedFromBilling = uniqueLabels(
      (billing.enabled_modules ?? []) as Array<Record<string, unknown>>,
      localizeFeature,
    );
    const ownedFromModules = uniqueLabels(
      (modules.installed_modules ?? []) as Array<Record<string, unknown>>,
      localizeFeature,
    );

    const portfolioOwned: string[] = [];
    if (portfolio && !portfolioUnavailable) {
      const cards = buildWorkspaceProductCards(portfolio.access);
      for (const card of cards) {
        if (!card.inMyProducts) continue;
        const labelKey =
          card.id === "kompis_web"
            ? "customerApp.customerCatalog.kompisWebTitle"
            : card.id === "kompis_bedrift"
              ? "customerApp.customerCatalog.kompisBedriftTitle"
              : "customerApp.customerCatalog.salesPartnerTitle";
        const label = t(labelKey);
        if (label && !label.startsWith("customerApp.")) {
          portfolioOwned.push(label);
        }
      }
    }

    const owned = [...new Set([...ownedFromBilling, ...ownedFromModules, ...portfolioOwned])];

    const available = uniqueLabels(
      (modules.available_modules ?? []) as Array<Record<string, unknown>>,
      localizeFeature,
    ).filter((name) => !owned.some((o) => o.toLowerCase() === name.toLowerCase()));

    const billingPackage =
      billing.current_package?.package_name?.trim() &&
      !isRawTechnicalIdentifier(billing.current_package.package_name)
        ? billing.current_package.package_name.trim()
        : null;
    const modulesPackage =
      modules.current_package && !isRawTechnicalIdentifier(modules.current_package)
        ? modules.current_package.trim()
        : null;
    const licensePackage = licensePlanLabel(licenseRaw);
    const portfolioPlan = portfolio?.license.planName?.trim() || null;

    // Prefer license-center / portfolio naming when billing only reports a generic starter with no modules.
    const looksLikeUnverifiedStarter =
      Boolean(billingPackage) &&
      /starter/i.test(billingPackage!) &&
      owned.length === 0 &&
      available.length === 0 &&
      Boolean(licensePackage || portfolioPlan) &&
      !/starter/i.test((licensePackage ?? portfolioPlan)!);

    const packageLabel = looksLikeUnverifiedStarter
      ? licensePackage ?? portfolioPlan
      : billingPackage ?? modulesPackage ?? licensePackage ?? portfolioPlan;

    const lines: string[] = [];
    if (packageLabel) {
      lines.push(
        t("platform.platformKompis.assistant.appProductsPlanLine").replaceAll(
          "{plan}",
          packageLabel,
        ),
      );
    } else if (billingFailed || modulesFailed || portfolioUnavailable) {
      lines.push(t("platform.platformKompis.assistant.appProductsPlanUnverified"));
    }

    if (owned.length > 0) {
      lines.push(t("platform.platformKompis.assistant.appProductsOwnedIntro"));
      for (const name of owned.slice(0, 12)) {
        lines.push(`• ${name}`);
      }
    } else if ((modulesFailed && billingFailed) || portfolioUnavailable) {
      // Failed entitlement read must never be presented as confirmed zero products.
      lines.push(t("platform.platformKompis.assistant.appProductsOwnedUnverified"));
    } else {
      lines.push(t("platform.platformKompis.assistant.appProductsOwnedEmpty"));
    }

    if (available.length > 0) {
      lines.push("");
      lines.push(t("platform.platformKompis.assistant.appProductsAvailableIntro"));
      for (const name of available.slice(0, 8)) {
        lines.push(`• ${name}`);
      }
    }

    lines.push("");
    lines.push(t("platform.platformKompis.assistant.appProductsDesignPackNote"));

    const commercial = await buildAppEntitlementCommercialAppendix({
      t,
      locale,
      supabase,
    }).catch(() => null);
    if (commercial?.appendix) {
      lines.push("");
      lines.push(commercial.appendix);
    } else {
      lines.push("");
      lines.push(t("platform.platformKompis.assistant.appProductsNextStep"));
    }

    if (
      !billing.has_customer &&
      !modules.has_customer &&
      owned.length === 0 &&
      available.length === 0 &&
      !packageLabel &&
      !portfolio
    ) {
      return { ok: false, errorCode: "entitlement_unavailable" };
    }

    const confidence: "high" | "medium" =
      owned.length > 0 || available.length > 0 || Boolean(commercial?.appendix)
        ? "high"
        : "medium";

    const actionKeys = [
      "subscription",
      ...((commercial?.actionKeys ?? []).filter((k) => k !== "subscription") as string[]),
    ].slice(0, 3);

    return {
      ok: true,
      answer: lines.filter(Boolean).join("\n").trim(),
      actionKeys,
      confidence,
      productCards: commercial?.productCards,
    };
  } catch {
    return { ok: false, errorCode: "entitlement_unavailable" };
  }
}
