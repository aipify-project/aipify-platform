/**
 * APP Kompis — commercial discovery from Agent 1 catalog + tenant entitlement reads.
 * Never invents owned=0 on failed reads. Never recommends products already owned.
 * Never offers checkout for families that are not purchase-open.
 * Shared Core path — not a parallel intelligence engine.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildCommercialPlanComparisonAnswer,
  formatManifestNokMajor,
  listCommercialProductKnowledge,
  type CommercialProductKnowledge,
} from "@/lib/app-commerce/commercial-product-knowledge";
import {
  getCommerceActivationRow,
  type CommerceProductFamily,
} from "@/lib/app-commerce/commerce-product-activation-policy";
import {
  buildWorkspaceProductCards,
  type WorkspaceProductCardModel,
} from "@/lib/commercial-packages/product-hero";
import { loadSubscriptionProductReads } from "@/lib/commercial-packages/load-kompis-product-access";
import {
  productAccessReadsUnavailable,
  type KompisProductAccessRead,
  type WorkspaceLicenseRead,
} from "@/lib/commercial-packages/portfolio-presentation";
import type { Translator } from "@/lib/i18n/translate";

export type AppCommercialAnswer = {
  ok: true;
  answer: string;
  actionKeys: string[];
  confidence: "high" | "medium";
};

function nordicLocale(locale: string): boolean {
  return locale === "no" || locale === "nb" || locale === "sv" || locale === "da";
}

function familyDisplayName(family: CommerceProductFamily, locale: string, t: Translator): string {
  const key =
    family === "kompis_web"
      ? "customerApp.customerCatalog.kompisWebTitle"
      : family === "kompis_bedrift"
        ? "customerApp.customerCatalog.kompisBedriftTitle"
        : family === "sales_partner"
          ? "customerApp.customerCatalog.salesPartnerTitle"
          : family === "design_pack"
            ? "platform.platformKompis.assistant.appCommercialDesignPackName"
            : family === "aipify_booking"
              ? "platform.platformKompis.assistant.appCommercialBookingName"
              : family === "aipify_rental"
                ? "platform.platformKompis.assistant.appCommercialRentalName"
                : null;
  if (key) {
    const label = t(key);
    if (label && !label.startsWith("customerApp.") && !label.startsWith("platform.")) {
      return label;
    }
  }
  if (family === "kompis_web") return nordicLocale(locale) ? "Kompis Web" : "Buddy Web";
  if (family === "kompis_bedrift") return nordicLocale(locale) ? "Kompis Bedrift" : "Buddy Business";
  if (family === "sales_partner") return "Sales Partner";
  if (family === "design_pack") return "Design Pack";
  if (family === "aipify_booking") return "Aipify Booking";
  if (family === "aipify_rental") return "Aipify Rental";
  return family;
}

/** Modules / products the customer can order, buy, or activate. */
export function isAppCommercialDiscoveryQuery(message: string): boolean {
  const q = message.trim().toLowerCase().replace(/[?!.]+$/g, "");
  if (!q) return false;

  const mentionsCatalog =
    /\b(moduler?|modules?|produkter?|products?|pakker?|packages?|add[- ]?ons?|tillegg|upgrades?|oppgrader)\b/.test(
      q,
    );
  // Order/buy intent — do not steal pure “what can I use” entitlement questions.
  const mentionsOrder =
    /\b(bestille|bestill|order|buy|kjøp|köp|køb|purchase|subscribe|abonnement|kan jeg få|can i (get|order|buy)|what can i (order|buy)|which .+ can i (order|buy))\b/.test(
      q,
    );

  if (mentionsCatalog && mentionsOrder) return true;

  if (
    /^(hvilke?n?\s+moduler?\s+kan\s+jeg\s+bestille|which\s+modules?\s+can\s+i\s+(order|buy)|what\s+modules?\s+can\s+i\s+(order|buy))$/.test(
      q,
    )
  ) {
    return true;
  }

  return false;
}

/** Sell Aipify products / become seller vs buy Sales Partner for own org. */
export function isAppSellerEligibilityQuery(message: string): boolean {
  const q = message.trim().toLowerCase().replace(/[?!.]+$/g, "");
  if (!q) return false;

  if (
    /\b(kan jeg selge|can i sell|may i sell|kan jag sälja|kan jeg sælge|czy mogę sprzedawać|чи можу я продавати|puedo vender)\b/.test(
      q,
    ) &&
    /\b(aipify|produkter?|products?)\b/.test(q)
  ) {
    return true;
  }

  if (
    /\b(selge|sell|sälja|sælge|sprzeda|продава)\b/.test(q) &&
    /\b(aipify)\b/.test(q) &&
    /\b(produkter?|products?|produkt)\b/.test(q)
  ) {
    return true;
  }

  if (
    /\b(bli\s+(en\s+)?(aipify\s+)?selger|become\s+(an\s+)?(aipify\s+)?seller|seller program|selgerprogram)\b/.test(
      q,
    )
  ) {
    return true;
  }

  if (
    /\b(sales\s*partner)\b/.test(q) &&
    /\b(vs|versus|eller|or|forskjell|difference|difference between|skillnad)\b/.test(q)
  ) {
    return true;
  }

  return false;
}

function cardOwned(card: WorkspaceProductCardModel): boolean {
  return card.inMyProducts && (card.status === "active" || card.status === "unknown");
}

function ownedFamiliesFromCards(cards: WorkspaceProductCardModel[]): Set<CommerceProductFamily> {
  const owned = new Set<CommerceProductFamily>();
  for (const card of cards) {
    if (!cardOwned(card)) continue;
    if (card.id === "kompis_web") owned.add("kompis_web");
    if (card.id === "kompis_bedrift") owned.add("kompis_bedrift");
    if (card.id === "sales_partner") owned.add("sales_partner");
  }
  return owned;
}

function ownershipUnverified(access: KompisProductAccessRead): boolean {
  return productAccessReadsUnavailable(access);
}

function planSnippet(knowledge: CommercialProductKnowledge, locale: string): string | null {
  if (knowledge.plans.length === 0) return null;
  const monthly = knowledge.plans.find((p) => p.interval === "month");
  const annual = knowledge.plans.find((p) => p.interval === "year");
  const oneTime = knowledge.plans.find((p) => p.interval === "one_time");
  const parts: string[] = [];
  if (monthly) {
    parts.push(
      `${formatManifestNokMajor(monthly.unitAmountMinor, locale)}${
        locale === "no" || locale === "nb"
          ? "/mnd"
          : locale === "sv"
            ? "/mån"
            : locale === "da"
              ? "/md."
              : "/month"
      }`,
    );
  }
  if (annual) {
    parts.push(
      `${formatManifestNokMajor(annual.unitAmountMinor, locale)}${
        locale === "no" || locale === "nb" || locale === "sv" || locale === "da" ? "/år" : "/year"
      }`,
    );
  }
  if (oneTime && parts.length === 0) {
    parts.push(
      `${formatManifestNokMajor(oneTime.unitAmountMinor, locale)}${
        locale === "no" || locale === "nb" ? " engangs" : " one-time"
      }`,
    );
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * Build APP commercial discovery: owned vs available vs coming-soon from Core reads + catalog.
 */
export async function buildAppCommercialDiscoveryAnswer(input: {
  t: Translator;
  locale: string;
  /** Optional — unused for reads today (cookie client); reserved for ask-scoped clients. */
  supabase?: SupabaseClient;
}): Promise<AppCommercialAnswer> {
  const { t, locale } = input;
  const reads = await loadSubscriptionProductReads();
  const accessUnavailable = ownershipUnverified(reads.access);
  const cards = buildWorkspaceProductCards(reads.access);
  const ownedFamilies = accessUnavailable ? new Set<CommerceProductFamily>() : ownedFamiliesFromCards(cards);
  const catalog = listCommercialProductKnowledge(locale);

  const lines: string[] = [];
  const planName = reads.license.planName?.trim();
  if (planName) {
    lines.push(
      t("platform.platformKompis.assistant.appProductsPlanLine").replaceAll("{plan}", planName),
    );
  } else if (accessUnavailable) {
    lines.push(t("platform.platformKompis.assistant.appProductsPlanUnverified"));
  }

  const ownedLabels = cards
    .filter((c) => !accessUnavailable && cardOwned(c))
    .map((c) => familyDisplayName(c.id, locale, t));

  if (accessUnavailable) {
    lines.push(t("platform.platformKompis.assistant.appProductsOwnedUnverified"));
  } else if (ownedLabels.length > 0) {
    lines.push(t("platform.platformKompis.assistant.appProductsOwnedIntro"));
    for (const label of ownedLabels) lines.push(`• ${label}`);
  } else {
    lines.push(t("platform.platformKompis.assistant.appProductsOwnedEmpty"));
  }

  lines.push("");
  // When ownership reads failed, show catalog for orientation but never frame it as
  // “you do not own these” / purchase recommendations against a fake empty owned set.
  lines.push(
    accessUnavailable
      ? t("platform.platformKompis.assistant.appCommercialCatalogUnverifiedIntro")
      : t("platform.platformKompis.assistant.appCommercialAvailableIntro"),
  );

  const recommendable: CommercialProductKnowledge[] = [];
  const comingSoon: CommercialProductKnowledge[] = [];

  for (const item of catalog) {
    const activation = getCommerceActivationRow(item.family);
    if (!activation.presentInCatalog && item.plans.length === 0) continue;
    if (!accessUnavailable && ownedFamilies.has(item.family)) continue;
    if (
      activation.activation === "coming_soon_agent" ||
      activation.activation === "gated_owner_yes"
    ) {
      comingSoon.push(item);
      continue;
    }
    if (item.mayOpenPurchase || activation.activation === "operational_catalog") {
      recommendable.push(item);
    } else {
      comingSoon.push(item);
    }
  }

  if (recommendable.length === 0 && comingSoon.length === 0) {
    lines.push(t("platform.platformKompis.assistant.appCommercialAvailableEmpty"));
  } else {
    for (const item of recommendable) {
      const name = familyDisplayName(item.family, locale, t);
      const price = planSnippet(item, locale);
      if (accessUnavailable) {
        lines.push(price ? `• ${name} — ${price}` : `• ${name}`);
        continue;
      }
      const purchaseOpen = item.mayOpenPurchase
        ? t("platform.platformKompis.assistant.appCommercialPurchaseOpen")
        : t("platform.platformKompis.assistant.appCommercialPurchaseClosed");
      lines.push(price ? `• ${name} — ${price}. ${purchaseOpen}` : `• ${name}. ${purchaseOpen}`);
    }
  }

  if (comingSoon.length > 0) {
    lines.push("");
    lines.push(t("platform.platformKompis.assistant.appCommercialComingSoonIntro"));
    for (const item of comingSoon) {
      const name = familyDisplayName(item.family, locale, t);
      lines.push(`• ${name}`);
    }
  }

  lines.push("");
  lines.push(t("platform.platformKompis.assistant.appCommercialNextStep"));

  const actionKeys = ["subscription", "appExplore"];
  if (!ownedFamilies.has("sales_partner") && !accessUnavailable) {
    actionKeys.push("salesPartnerProduct");
  }

  return {
    ok: true,
    answer: lines.filter(Boolean).join("\n").trim(),
    actionKeys,
    confidence: accessUnavailable ? "medium" : "high",
  };
}

/**
 * Explain Aipify Seller (sell Aipify products) vs Sales Partner (customer's own seller program).
 */
export async function buildAppSellerVsSalesPartnerAnswer(input: {
  t: Translator;
  locale: string;
}): Promise<AppCommercialAnswer> {
  const { t, locale } = input;
  const reads = await loadSubscriptionProductReads();
  const cards = buildWorkspaceProductCards(reads.access);
  const salesOwned = cards.some((c) => c.id === "sales_partner" && cardOwned(c));
  const accessUnavailable = ownershipUnverified(reads.access);

  const lines = [
    t("platform.platformKompis.assistant.appSellerVsSalesPartnerIntro"),
    "",
    t("platform.platformKompis.assistant.appSellerProgramBullet"),
    t("platform.platformKompis.assistant.appSalesPartnerProductBullet"),
    "",
  ];

  if (accessUnavailable) {
    lines.push(t("platform.platformKompis.assistant.appSalesPartnerOwnershipUnverified"));
  } else if (salesOwned) {
    lines.push(t("platform.platformKompis.assistant.appSalesPartnerAlreadyOwned"));
  } else {
    lines.push(t("platform.platformKompis.assistant.appSalesPartnerAvailable"));
    const comparison = buildCommercialPlanComparisonAnswer("sales_partner", locale);
    if (comparison) {
      lines.push("");
      lines.push(comparison.answer);
    }
  }

  lines.push("");
  lines.push(t("platform.platformKompis.assistant.appSellerVsSalesPartnerNextStep"));

  const actionKeys = ["aipifySellerApply"];
  if (!salesOwned && !accessUnavailable) {
    actionKeys.push("salesPartnerProduct");
  }
  actionKeys.push("subscription");

  return {
    ok: true,
    answer: lines.filter(Boolean).join("\n").trim(),
    actionKeys,
    confidence: "high",
  };
}

/** Enrich entitlement answers with catalog recommendations (exclude owned). */
export async function buildAppEntitlementCommercialAppendix(input: {
  t: Translator;
  locale: string;
}): Promise<{ appendix: string; actionKeys: string[]; license: WorkspaceLicenseRead }> {
  const reads = await loadSubscriptionProductReads();
  const discovery = await buildAppCommercialDiscoveryAnswer(input);
  const marker = input.t("platform.platformKompis.assistant.appCommercialAvailableIntro");
  const parts = discovery.answer.split("\n");
  const startIdx = parts.findIndex((line) => line.trim() === marker.trim() || line.includes(marker.slice(0, 28)));
  const appendix = (startIdx >= 0 ? parts.slice(startIdx) : parts.slice(-8)).join("\n").trim();

  return {
    appendix,
    actionKeys: discovery.actionKeys,
    license: reads.license,
  };
}
