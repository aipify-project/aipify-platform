/**
 * APP Kompis — authorized product / entitlement answers from Core.
 * Primary source: same Agent 1 Product Store catalog as /app/explore.
 * Never invents products. Distinguishes owned vs available vs unavailable read.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Translator } from "@/lib/i18n/translate";
import {
  loadAppCatalogForKompisAsk,
  type KompisCatalogProductCard,
  type KompisAppCatalogRead,
} from "./load-app-catalog-for-ask";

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
    /\b(kan|can|bruke|use|available|tilgjengelig|have|har|använda|bruge|używać|використовувати|lisens\w*|licenses?|eier|own|owns)\b/.test(
      q,
    )
  ) {
    return true;
  }
  if (
    /\b(produkter|products|moduler|modules)\b/.test(q) &&
    /\b(lisens\w*|licenses?|eier|owns?|owned)\b/.test(q)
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

export type AppEntitlementProductsAnswer = {
  ok: true;
  answer: string;
  actionKeys: string[];
  confidence: "high" | "medium";
  productCards?: KompisCatalogProductCard[];
};

function stateLabel(card: KompisCatalogProductCard, t: Translator): string {
  if (card.lifetime && card.state === "active") {
    return t("customerApp.customerCatalog.stateLifetime");
  }
  if (card.state === "active") return t("customerApp.customerCatalog.stateActive");
  if (card.state === "coming_later") return t("customerApp.customerCatalog.stateComingLater");
  if (card.state === "not_licensed") return t("customerApp.customerCatalog.stateAvailable");
  return t("customerApp.customerCatalog.stateUnknown");
}

function isOwned(card: KompisCatalogProductCard): boolean {
  return card.state === "active";
}

/** Format available-to-buy lines from Product Store cards (excludes owned). */
function appendAvailableFromCatalog(
  lines: string[],
  read: KompisAppCatalogRead,
  t: Translator,
): string[] {
  const owned = read.cards.filter(isOwned);
  const available = read.cards.filter(
    (c) => !isOwned(c) && c.state !== "coming_later" && c.state !== "unknown",
  );
  const comingSoon = read.cards.filter((c) => c.state === "coming_later");

  if (read.accessUnavailable || read.billingUnavailable) {
    lines.push(t("platform.platformKompis.assistant.appCommercialCatalogUnverifiedIntro"));
    for (const card of read.cards.slice(0, 10)) {
      const price = card.priceLabel ? ` — ${card.priceLabel}` : "";
      lines.push(`• ${card.title}${price}`);
    }
    return lines;
  }

  lines.push(t("platform.platformKompis.assistant.appCommercialAvailableIntro"));
  if (available.length === 0 && comingSoon.length === 0) {
    lines.push(t("platform.platformKompis.assistant.appCommercialAvailableEmpty"));
  }
  for (const card of available.slice(0, 10)) {
    const price = card.priceLabel ? ` — ${card.priceLabel}` : "";
    const purchase = card.checkoutEnabled
      ? t("platform.platformKompis.assistant.appCommercialPurchaseOpen")
      : t("platform.platformKompis.assistant.appCommercialPurchaseClosed");
    lines.push(`• ${card.title}${price}. ${purchase}`);
  }
  if (comingSoon.length > 0) {
    lines.push("");
    lines.push(t("platform.platformKompis.assistant.appCommercialComingSoonIntro"));
    for (const card of comingSoon.slice(0, 8)) {
      lines.push(`• ${card.title}`);
    }
  }
  if (owned.length === 0 && available.length === 0 && comingSoon.length === 0) {
    // Nothing to list — keep next-step guidance only.
  }
  return lines;
}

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

/**
 * Owned + available products from the shared Product Store catalog.
 * Billing/modules fan-out is no longer primary — that path returned empty owned
 * while /app/explore correctly showed licensed products for the same tenant.
 */
export async function buildAppEntitlementProductsAnswer(input: {
  supabase: SupabaseClient;
  t: Translator;
  locale?: string;
}): Promise<AppEntitlementProductsAnswer | { ok: false; errorCode: "entitlement_unavailable" }> {
  const { t, supabase } = input;
  const locale = input.locale ?? "en";
  try {
    const read = await loadAppCatalogForKompisAsk({ supabase, t, locale });
    const owned = read.cards.filter(isOwned);
    const unverified = read.accessUnavailable || read.billingUnavailable;

    // Soft-timeout empty catalog with unavailable flags — never claim confirmed zero.
    if (unverified && read.cards.length === 0 && !read.planName) {
      return { ok: false, errorCode: "entitlement_unavailable" };
    }

    const lines: string[] = [];
    if (read.planName) {
      lines.push(
        t("platform.platformKompis.assistant.appProductsPlanLine").replaceAll(
          "{plan}",
          read.planName,
        ),
      );
    } else if (unverified) {
      lines.push(t("platform.platformKompis.assistant.appProductsPlanUnverified"));
    }

    if (unverified && owned.length === 0) {
      lines.push(t("platform.platformKompis.assistant.appProductsOwnedUnverified"));
    } else if (owned.length > 0) {
      lines.push(t("platform.platformKompis.assistant.appProductsOwnedIntro"));
      for (const card of owned.slice(0, 12)) {
        lines.push(`• ${card.title} — ${stateLabel(card, t)}`);
      }
    } else {
      lines.push(t("platform.platformKompis.assistant.appProductsOwnedEmpty"));
    }

    lines.push("");
    appendAvailableFromCatalog(lines, read, t);

    lines.push("");
    lines.push(t("platform.platformKompis.assistant.appProductsDesignPackNote"));
    lines.push("");
    lines.push(t("platform.platformKompis.assistant.appCommercialNextStep"));

    const actionKeys = ["subscription", "appExplore"];
    const salesCard = read.cards.find(
      (c) => c.id === "sales_partner" || c.id.includes("sales_partner"),
    );
    if (salesCard && !isOwned(salesCard) && !unverified) {
      actionKeys.push("salesPartnerProduct");
    }

    const productCards = [
      ...owned,
      ...read.cards.filter(
        (c) => !isOwned(c) && (c.checkoutEnabled || Boolean(c.href) || c.state === "coming_later"),
      ),
    ].slice(0, 6);

    return {
      ok: true,
      answer: lines.filter(Boolean).join("\n").trim(),
      actionKeys: actionKeys.slice(0, 3),
      confidence: unverified && owned.length === 0 ? "medium" : "high",
      productCards,
    };
  } catch {
    return { ok: false, errorCode: "entitlement_unavailable" };
  }
}
