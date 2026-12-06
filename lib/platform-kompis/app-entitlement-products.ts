/**
 * APP Kompis — authorized product / entitlement answers from Core.
 * Never invents products. Distinguishes owned vs available-for-purchase.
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
import type { Translator } from "@/lib/i18n/translate";

export function isAppEntitlementProductsQuery(message: string): boolean {
  const q = message.trim().toLowerCase().replace(/[?!.]+$/g, "");
  if (!q) return false;
  if (
    /\b(hvilke|which|what)\b.+\b(produkter|products|moduler|modules)\b/.test(q) &&
    /\b(kan|can|bruke|use|available|tilgjengelig|have|har)\b/.test(q)
  ) {
    return true;
  }
  if (/\b(products|produkter)\b.+\b(can i use|kan jeg bruke|available to me|tilgjengelig for meg)\b/.test(q)) {
    return true;
  }
  if (/^(hvilke produkter kan jeg bruke|which products can i use)$/.test(q)) {
    return true;
  }
  return false;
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

export type AppEntitlementProductsAnswer = {
  ok: true;
  answer: string;
  actionKeys: string[];
  confidence: "high" | "medium";
};

export async function buildAppEntitlementProductsAnswer(input: {
  supabase: SupabaseClient;
  t: Translator;
}): Promise<AppEntitlementProductsAnswer | { ok: false; errorCode: "entitlement_unavailable" }> {
  const { t, supabase } = input;
  try {
    const [billingRaw, modulesRaw] = await Promise.all([
      getCustomerBillingCenter(supabase).catch(() => null),
      getCustomerModulesCenter(supabase).catch(() => null),
    ]);
    const billing = parseBillingCenter(billingRaw);
    const modules = parseModulesCenter(modulesRaw);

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
    const owned = [...new Set([...ownedFromBilling, ...ownedFromModules])];

    const available = uniqueLabels(
      (modules.available_modules ?? []) as Array<Record<string, unknown>>,
      localizeFeature,
    ).filter((name) => !owned.some((o) => o.toLowerCase() === name.toLowerCase()));

    const packageName = billing.current_package?.package_name?.trim();
    const packageLabel =
      packageName && !isRawTechnicalIdentifier(packageName)
        ? packageName
        : modules.current_package && !isRawTechnicalIdentifier(modules.current_package)
          ? modules.current_package
          : null;

    const lines: string[] = [];
    if (packageLabel) {
      lines.push(
        t("platform.platformKompis.assistant.appProductsPlanLine").replaceAll(
          "{plan}",
          packageLabel,
        ),
      );
    }

    if (owned.length > 0) {
      lines.push(t("platform.platformKompis.assistant.appProductsOwnedIntro"));
      for (const name of owned.slice(0, 12)) {
        lines.push(`• ${name}`);
      }
    } else {
      lines.push(t("platform.platformKompis.assistant.appProductsOwnedEmpty"));
    }

    if (available.length > 0) {
      lines.push("");
      lines.push(t("platform.platformKompis.assistant.appProductsAvailableIntro"));
      for (const name of available.slice(0, 8)) {
        lines.push(`• ${name}`);
      }
    } else {
      lines.push("");
      lines.push(t("platform.platformKompis.assistant.appProductsAvailableEmpty"));
    }

    lines.push("");
    lines.push(t("platform.platformKompis.assistant.appProductsDesignPackNote"));
    lines.push("");
    lines.push(t("platform.platformKompis.assistant.appProductsNextStep"));

    if (!billing.has_customer && !modules.has_customer && owned.length === 0 && available.length === 0) {
      return { ok: false, errorCode: "entitlement_unavailable" };
    }

    return {
      ok: true,
      answer: lines.filter(Boolean).join("\n").trim(),
      actionKeys: ["subscription"],
      confidence: owned.length > 0 || available.length > 0 || Boolean(packageLabel) ? "high" : "medium",
    };
  } catch {
    return { ok: false, errorCode: "entitlement_unavailable" };
  }
}
