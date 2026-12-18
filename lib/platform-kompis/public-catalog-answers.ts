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
    /\b(sales\s*partner|kompis\s*bedrift|buddy\s*business|design\s*pack|designpakke|booking|rental|utleie)\b/.test(
      q,
    );
  return mentionsProduct && mentionsPriceOrPlan;
}

function resolveCommercialFamilyFromQuery(message: string): CommerceProductFamily | null {
  const q = message.trim().toLowerCase();
  if (/\bsales\s*partner\b/.test(q)) return "sales_partner";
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
    actionKeys:
      family === "sales_partner"
        ? ["public.salesPartner", "public.contact"]
        : family === "kompis_bedrift"
          ? ["public.contact"]
          : ["public.start", "public.contact"],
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

function localeGroup(locale: string): "no" | "sv" | "da" | "pl" | "uk" | "es" | "en" {
  const code = locale.trim().toLowerCase().slice(0, 2);
  if (code === "nb") return "no";
  if (code === "no" || code === "sv" || code === "da" || code === "pl" || code === "uk" || code === "es") {
    return code;
  }
  return "en";
}

/**
 * Build public Kompis Web plan answer from sealed sales catalog truth.
 * Marks paid checkout as unavailable — never claims live Stripe checkout.
 */
export function buildPublicKompisWebPricingAnswer(locale: string): PublicCatalogAnswer | null {
  try {
    const truth = getKompisWebSalesPlanTruth();
    const group = localeGroup(locale);
    const productName = group === "no" || group === "sv" || group === "da" ? "Kompis Web" : "Buddy Web";
    const quota = {
      no: truth.paidAnswerQuota.toLocaleString("nb-NO"),
      sv: truth.paidAnswerQuota.toLocaleString("sv-SE"),
      da: truth.paidAnswerQuota.toLocaleString("da-DK"),
      pl: truth.paidAnswerQuota.toLocaleString("pl-PL"),
      uk: truth.paidAnswerQuota.toLocaleString("uk-UA"),
      es: truth.paidAnswerQuota.toLocaleString("es-ES"),
      en: truth.paidAnswerQuota.toLocaleString("en-GB"),
    }[group];
    const proQuota = {
      no: truth.proAnswerQuota.toLocaleString("nb-NO"),
      sv: truth.proAnswerQuota.toLocaleString("sv-SE"),
      da: truth.proAnswerQuota.toLocaleString("da-DK"),
      pl: truth.proAnswerQuota.toLocaleString("pl-PL"),
      uk: truth.proAnswerQuota.toLocaleString("uk-UA"),
      es: truth.proAnswerQuota.toLocaleString("es-ES"),
      en: truth.proAnswerQuota.toLocaleString("en-GB"),
    }[group];

    const answer =
      group === "no"
        ? `${productName} har tre planer:\n` +
          `• Gratis: ${truth.freeAnswerQuota} svar totalt per nettside, uten kort.\n` +
          `• Standard: ${quota} svar/mnd — ${truth.paidMonthlyDisplay}/mnd eller ${truth.paidAnnualDisplay}/år (${truth.paidCurrency}, eks. mva).\n` +
          `• Pro: ${proQuota} svar/mnd — ${truth.proMonthlyDisplay}/mnd eller ${truth.proAnnualDisplay}/år (${truth.paidCurrency}, eks. mva).\n` +
          `Ikke tilgjengelig for bestilling nå. Du kan starte gratis eller kontakte oss.`
        : group === "sv"
          ? `${productName} har tre planer:\n` +
            `• Gratis: ${truth.freeAnswerQuota} svar totalt per webbplats, utan kort.\n` +
            `• Standard: ${quota} svar/mån — ${truth.paidMonthlyDisplay}/mån eller ${truth.paidAnnualDisplay}/år (${truth.paidCurrency}, exkl. moms).\n` +
            `• Pro: ${proQuota} svar/mån — ${truth.proMonthlyDisplay}/mån eller ${truth.proAnnualDisplay}/år (${truth.paidCurrency}, exkl. moms).\n` +
            `Inte tillgängligt för beställning just nu. Du kan starta gratis eller kontakta oss.`
          : group === "da"
            ? `${productName} har tre planer:\n` +
              `• Gratis: ${truth.freeAnswerQuota} svar i alt pr. hjemmeside, uden kort.\n` +
              `• Standard: ${quota} svar/md. — ${truth.paidMonthlyDisplay}/md. eller ${truth.paidAnnualDisplay}/år (${truth.paidCurrency}, ekskl. moms).\n` +
              `• Pro: ${proQuota} svar/md. — ${truth.proMonthlyDisplay}/md. eller ${truth.proAnnualDisplay}/år (${truth.paidCurrency}, ekskl. moms).\n` +
              `Ikke tilgængelig for bestilling nu. Du kan starte gratis eller kontakte os.`
            : group === "pl"
              ? `${productName} ma trzy plany:\n` +
                `• Bezpłatny: ${truth.freeAnswerQuota} odpowiedzi łącznie na stronę, bez karty.\n` +
                `• Standard: ${quota} odpowiedzi/mies. — ${truth.paidMonthlyDisplay}/mies. lub ${truth.paidAnnualDisplay}/rok (${truth.paidCurrency}, bez VAT).\n` +
                `• Pro: ${proQuota} odpowiedzi/mies. — ${truth.proMonthlyDisplay}/mies. lub ${truth.proAnnualDisplay}/rok (${truth.paidCurrency}, bez VAT).\n` +
                `Zamówienie nie jest teraz dostępne. Możesz zacząć bezpłatnie albo skontaktować się z nami.`
              : group === "uk"
                ? `${productName} має три плани:\n` +
                  `• Безкоштовний: ${truth.freeAnswerQuota} відповідей загалом на сайт, без картки.\n` +
                  `• Standard: ${quota} відповідей/міс. — ${truth.paidMonthlyDisplay}/міс. або ${truth.paidAnnualDisplay}/рік (${truth.paidCurrency}, без ПДВ).\n` +
                  `• Pro: ${proQuota} відповідей/міс. — ${truth.proMonthlyDisplay}/міс. або ${truth.proAnnualDisplay}/рік (${truth.paidCurrency}, без ПДВ).\n` +
                  `Замовлення зараз недоступне. Ви можете почати безкоштовно або зв’язатися з нами.`
                : group === "es"
                  ? `${productName} tiene tres planes:\n` +
                    `• Gratis: ${truth.freeAnswerQuota} respuestas en total por sitio, sin tarjeta.\n` +
                    `• Standard: ${quota} respuestas/mes — ${truth.paidMonthlyDisplay}/mes o ${truth.paidAnnualDisplay}/año (${truth.paidCurrency}, sin IVA).\n` +
                    `• Pro: ${proQuota} respuestas/mes — ${truth.proMonthlyDisplay}/mes o ${truth.proAnnualDisplay}/año (${truth.paidCurrency}, sin IVA).\n` +
                    `No está disponible para pedir ahora. Puedes empezar gratis o contactarnos.`
                  : `${productName} has three plans:\n` +
                    `• Free: ${truth.freeAnswerQuota} answers in total per website, no card required.\n` +
                    `• Standard: ${quota} answers/month — ${truth.paidMonthlyDisplay}/month or ${truth.paidAnnualDisplay}/year (${truth.paidCurrency}, excl. VAT).\n` +
                    `• Pro: ${proQuota} answers/month — ${truth.proMonthlyDisplay}/month or ${truth.proAnnualDisplay}/year (${truth.paidCurrency}, excl. VAT).\n` +
                    `Not available to order right now. You can start free or contact us.`;

    return {
      ok: true,
      answer,
      confidence: "high",
      sourceId: "kompis-web-sales-catalog",
      sourceLabel: productName,
      actionKeys: ["public.kompisWeb", "public.start", "public.contact"],
    };
  } catch {
    return null;
  }
}

export function buildPublicSellerProgramAnswer(locale: string): PublicCatalogAnswer {
  const group = localeGroup(locale);
  const answer =
    group === "no"
      ? "Ja. Det er gratis å søke om å bli selger for Aipify. Du må gjennomføre nødvendig opplæring og bli godkjent før du kan begynne å selge. Bruk handlingen nedenfor for å åpne søknaden."
      : group === "sv"
        ? "Ja. Det är gratis att ansöka om att bli säljare för Aipify. Du måste genomföra nödvändig utbildning och bli godkänd innan du kan börja sälja. Använd åtgärden nedan för att öppna ansökan."
        : group === "da"
          ? "Ja. Det er gratis at ansøge om at blive sælger for Aipify. Du skal gennemføre nødvendig oplæring og blive godkendt, før du kan begynde at sælge. Brug handlingen nedenfor for at åbne ansøgningen."
          : group === "pl"
            ? "Tak. Złożenie wniosku o zostanie sprzedawcą Aipify jest bezpłatne. Zanim zaczniesz sprzedawać, musisz ukończyć wymagane szkolenie i uzyskać akceptację. Użyj działania poniżej, aby otworzyć wniosek."
            : group === "uk"
              ? "Так. Подати заявку, щоб стати продавцем Aipify, можна безкоштовно. Перш ніж почати продавати, потрібно пройти необхідне навчання й отримати схвалення. Скористайтеся дією нижче, щоб відкрити заявку."
              : group === "es"
                ? "Sí. Solicitar ser vendedor de Aipify es gratuito. Debes completar la formación necesaria y obtener la aprobación antes de empezar a vender. Usa la acción de abajo para abrir la solicitud."
                : "Yes. Applying to become an Aipify seller is free. You must complete the required training and be approved before you can start selling. Use the action below to open the application.";

  return {
    ok: true,
    answer,
    confidence: "high",
    sourceId: "aipify-seller-public",
    sourceLabel:
      group === "no"
        ? "Aipifys selgerprogram"
        : group === "sv"
          ? "Aipifys säljarprogram"
          : group === "da"
            ? "Aipifys sælgerprogram"
            : "Aipify seller program",
    actionKeys: ["public.aipifySeller", "public.contact"],
  };
}
