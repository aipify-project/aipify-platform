/**
 * Public aipify.ai Kompis — commercial answers from Agent 1 / marketing catalog contracts.
 * Never invents prices. Never uses APP tenant subscription corpus.
 * Checkout remains fail-closed until owner YES.
 */

import { getKompisWebSalesPlanTruth } from "@/lib/marketing/kompis-web-sales/plans-from-catalog";
import { buildCommercialPlanComparisonAnswer } from "@/lib/app-commerce/commercial-product-knowledge";
import type { CommerceProductFamily } from "@/lib/app-commerce/commerce-product-activation-policy";

export type PublicCatalogAnswer = {
  ok: true;
  answer: string;
  confidence: "high" | "moderate";
  sourceId: string;
  sourceLabel: string;
  actionKeys: string[];
};

export function isPublicKompisWebPricingQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  const mentionsProduct =
    /\b(kompis\s*web|buddy\s*web|website\s*kompis|nettsidekompis)\b/.test(q) ||
    /\b(free plan|gratisplan|gratis\s*plan|gratis)\b/.test(q);
  const mentionsPrice =
    /\b(price|prices|pricing|cost|costs|plan|plans|pris|priser|koster|kostnad|abonnement|package|pakke)\b/.test(
      q,
    );
  const mentionsFreeQuota =
    /\b(free|gratis).+\b(include|included|inklud|quota|answers|svar|plan)\b/.test(q) ||
    /\b(include|included|inklud|what.?s in|hva (er |inngår)).+\b(free|gratis)\b/.test(q);
  return (mentionsProduct && mentionsPrice) || mentionsFreeQuota || /\bhva koster\b/.test(q);
}

export function isPublicCommercialProductQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  const mentionsPriceOrPlan =
    /\b(price|prices|pricing|cost|pris|priser|koster|plan|plans|planer|pakke|capacity|kapasitet|features|funksjon)\b/.test(
      q,
    );
  const mentionsProduct =
    /\b(sales\s*partner|selgerprogram|kompis\s*bedrift|buddy\s*business|design\s*pack|designpakke|booking|rental|utleie)\b/.test(
      q,
    );
  return mentionsProduct && mentionsPriceOrPlan;
}

function resolveCommercialFamilyFromQuery(message: string): CommerceProductFamily | null {
  const q = message.trim().toLowerCase();
  if (/\b(sales\s*partner|selgerprogram)\b/.test(q)) return "sales_partner";
  if (/\b(kompis\s*bedrift|buddy\s*business)\b/.test(q)) return "kompis_bedrift";
  if (/\b(design\s*pack|designpakke)\b/.test(q)) return "design_pack";
  if (/\b(booking)\b/.test(q)) return "aipify_booking";
  if (/\b(rental|utleie)\b/.test(q)) return "aipify_rental";
  return null;
}

export function buildPublicCommercialProductAnswer(
  message: string,
  locale: string,
): PublicCatalogAnswer | null {
  const family = resolveCommercialFamilyFromQuery(message);
  if (!family) return null;
  const comparison = buildCommercialPlanComparisonAnswer(family, locale);
  if (!comparison) return null;
  return {
    ok: true,
    answer: comparison.answer,
    confidence: comparison.confidence,
    sourceId: comparison.sourceId,
    sourceLabel: family,
    actionKeys: ["public.start"],
  };
}

export function isPublicSellerProgramQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  return (
    /\b(aipify\s*seller|become a seller|bli\s*(en\s*)?(aipify\s*)?seller|selgerprogram|seller program)\b/.test(
      q,
    ) ||
    (/\b(seller|selger)\b/.test(q) &&
      /\b(become|bli|join|how|hvordan|apply|søk|ansök|ansøg)\b/.test(q)) ||
    /\b(hvor søker jeg).*\b(selger|seller)\b/.test(q) ||
    /\b(hvor søker jeg for å bli selger)\b/.test(q)
  );
}

/**
 * Build public Kompis Web plan answer from sealed sales catalog truth.
 * Marks offers as planned — never claims live Stripe checkout.
 */
export function buildPublicKompisWebPricingAnswer(locale: string): PublicCatalogAnswer | null {
  try {
    const truth = getKompisWebSalesPlanTruth();
    const isNo = locale === "no" || locale === "nb";
    const isSv = locale === "sv";
    const isDa = locale === "da";
    const productName = isNo || isSv || isDa ? "Kompis Web" : "Buddy Web";

    const answer = isNo
      ? `${productName} har tre planlagte planer (ikke live betaling ennå):\n` +
        `• Gratis: ${truth.freeAnswerQuota} svar totalt, uten kort.\n` +
        `• Standard: ${truth.paidAnswerQuota.toLocaleString("nb-NO")} svar/mnd — ${truth.paidMonthlyDisplay}/mnd eller ${truth.paidAnnualDisplay}/år (${truth.paidCurrency}).\n` +
        `• Pro: ${truth.proAnswerQuota.toLocaleString("nb-NO")} svar/mnd — ${truth.proMonthlyDisplay}/mnd eller ${truth.proAnnualDisplay}/år (${truth.paidCurrency}).\n` +
        `Åpne produktsiden for detaljer. Direkte kasse er ikke aktiv ennå — bruk Start for å registrere interesse.`
      : isSv
        ? `${productName} har tre planerade planer (betalning är inte live ännu):\n` +
          `• Gratis: ${truth.freeAnswerQuota} svar totalt, utan kort.\n` +
          `• Standard: ${truth.paidAnswerQuota.toLocaleString("sv-SE")} svar/mån — ${truth.paidMonthlyDisplay}/mån eller ${truth.paidAnnualDisplay}/år (${truth.paidCurrency}).\n` +
          `• Pro: ${truth.proAnswerQuota.toLocaleString("sv-SE")} svar/mån — ${truth.proMonthlyDisplay}/mån eller ${truth.proAnnualDisplay}/år (${truth.paidCurrency}).\n` +
          `Öppna produktsidan för detaljer. Direkt kassa är inte aktiv ännu — använd Start för att registrera intresse.`
        : isDa
          ? `${productName} har tre planlagte planer (betaling er ikke live endnu):\n` +
            `• Gratis: ${truth.freeAnswerQuota} svar i alt, uden kort.\n` +
            `• Standard: ${truth.paidAnswerQuota.toLocaleString("da-DK")} svar/md. — ${truth.paidMonthlyDisplay}/md. eller ${truth.paidAnnualDisplay}/år (${truth.paidCurrency}).\n` +
            `• Pro: ${truth.proAnswerQuota.toLocaleString("da-DK")} svar/md. — ${truth.proMonthlyDisplay}/md. eller ${truth.proAnnualDisplay}/år (${truth.paidCurrency}).\n` +
            `Åbn produktsiden for detaljer. Direkte kasse er ikke aktiv endnu — brug Start for at registrere interesse.`
          : `${productName} has three planned plans (checkout is not live yet):\n` +
            `• Free: ${truth.freeAnswerQuota} answers in total, no card required.\n` +
            `• Standard: ${truth.paidAnswerQuota.toLocaleString("en-GB")} answers/month — ${truth.paidMonthlyDisplay}/month or ${truth.paidAnnualDisplay}/year (${truth.paidCurrency}).\n` +
            `• Pro: ${truth.proAnswerQuota.toLocaleString("en-GB")} answers/month — ${truth.proMonthlyDisplay}/month or ${truth.proAnnualDisplay}/year (${truth.paidCurrency}).\n` +
            `Open the product page for details. Direct checkout is not active yet — use Start to register interest.`;

    return {
      ok: true,
      answer,
      confidence: "high",
      sourceId: "kompis-web-sales-catalog",
      sourceLabel: productName,
      actionKeys: ["public.kompisWeb", "public.start"],
    };
  } catch {
    return null;
  }
}

export function buildPublicSellerProgramAnswer(locale: string): PublicCatalogAnswer {
  const isNo = locale === "no" || locale === "nb";
  const isSv = locale === "sv";
  const isDa = locale === "da";
  const answer = isNo
    ? "Aipify Seller er Aipify sitt eget selgerprogram. Du kan søke via Growth Partners, fullføre opplæring og sertifisering, dele godkjente salgslenker og tjene provisjon på kvalifiserte betalte produktsalg — ikke på gratisplaner. Bruk handlingen nedenfor for å åpne søknaden."
    : isSv
      ? "Aipify Seller är Aipifys eget säljarprogram. Du kan ansöka via Growth Partners, genomföra utbildning och certifiering, dela godkända säljlänkar och tjäna provision på kvalificerade betalda produktsälj — inte på gratisplaner. Använd åtgärden nedan för att öppna ansökan."
      : isDa
        ? "Aipify Seller er Aipifys eget sælgerprogram. Du kan ansøge via Growth Partners, gennemføre træning og certificering, dele godkendte salgslinks og tjene provision på kvalificerede betalte produktsalg — ikke på gratisplaner. Brug handlingen nedenfor for at åbne ansøgningen."
        : "Aipify Seller is Aipify’s own seller program. You can apply via Growth Partners, complete training and certification, share approved sales links, and earn commission on qualified paid product sales — never on free plans. Use the action below to open the application.";

  return {
    ok: true,
    answer,
    confidence: "moderate",
    sourceId: "aipify-seller-public",
    sourceLabel: "Aipify Seller",
    actionKeys: ["public.aipifySeller", "public.start"],
  };
}
