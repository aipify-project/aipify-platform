/**
 * Authorized live Core / sealed-catalog evidence for Platform Kompis asks.
 * Retrieval aid for the grounded model — never a hardcoded Q&A table.
 * Does not touch the frozen Website Kompis public visitor chain.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { callCspRpc } from "@/lib/certified-sales-partner/core-rpc";
import {
  countPendingApplications,
  parseSellersOverview,
} from "@/lib/certified-sales-partner/platform-sellers-view";
import { parseCspPortalView } from "@/lib/certified-sales-partner/portal-view";
import { getKompisWebSalesPlanTruth } from "@/lib/marketing/kompis-web-sales/plans-from-catalog";
import {
  buildCommercialPlanComparisonAnswer,
  formatManifestNokMajor,
  getCommercialProductKnowledge,
} from "@/lib/app-commerce/commercial-product-knowledge";
import { STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1 } from "@/lib/app-commerce/stripe-live-owner-price-manifest-v1";
import type { PlatformAuthorizedEvidence } from "@/lib/companion-platform-knowledge/types";
import { parsePlatformOverviewProducts } from "@/lib/product-catalog/core-products";
import { getCanonicalProduct } from "@/lib/product-catalog/registry";
import type { KompisCatalogProductCard } from "./load-app-catalog-for-ask";

export type LiveEvidencePack = {
  facts: string[];
  naturalDraft: string | null;
  sourceId: string;
  sourceLabel: string;
  actionKeys: string[];
  productCards: KompisCatalogProductCard[];
  toAuthorizedEvidence(): PlatformAuthorizedEvidence;
};

function pack(input: {
  facts: string[];
  naturalDraft: string | null;
  sourceId: string;
  sourceLabel: string;
  actionKeys?: string[];
  productCards?: KompisCatalogProductCard[];
}): LiveEvidencePack {
  return {
    facts: input.facts,
    naturalDraft: input.naturalDraft,
    sourceId: input.sourceId,
    sourceLabel: input.sourceLabel,
    actionKeys: input.actionKeys ?? [],
    productCards: input.productCards ?? [],
    toAuthorizedEvidence() {
      return {
        sourceId: input.sourceId,
        sourceLabel: input.sourceLabel,
        facts: input.facts,
      };
    },
  };
}

function isNoFamily(locale: string): boolean {
  return locale === "no" || locale === "nb" || locale === "nn";
}

/**
 * Platform Admin questions about sale products / configured commission amounts.
 * Loads Core overview products — never invents rates.
 */
export function isPlatformCommercialCatalogQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  const productCue =
    /\b(produkt\w*|products?|katalog|catalog|variant\w*|tilbud|offers?)\b/.test(q);
  const commissionCue =
    /\b(provisjon\w*|commission\s*rates?|commission|provision\w*|sats\w*|rates?)\b/.test(q);
  const salePublishCue =
    /\b(sale\s*publish|publish_sale|salgskanal|sales?\s+channel|publisert\s+for\s+salg)\b/.test(q);
  return (
    (productCue && commissionCue) ||
    (commissionCue && /\b(hvilke|which|what|list|vis|show|configured|konfigurert)\b/.test(q)) ||
    (productCue && salePublishCue) ||
    /\b(provisjonssats\w*|commission-rates|commission rates)\b/.test(q)
  );
}

/** Detect Platform seller-count / pending-approval questions. */
export function isPlatformSellerCountsQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  const mentionsSellers = /\b(selger\w*|seller\w*|partner\w*|csp)\b/.test(q);
  const mentionsCount =
    /\b(hvor mange|how many|antall|count|aktive|active|venter|pending|godkjenning|approval|under.?review)\b/.test(
      q,
    );
  return mentionsSellers && mentionsCount;
}

/** Detect Standard vs Pro price-difference questions. */
export function isKompisWebPlanDiffQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  const mentionsWeb = /\b(kompis\s*web|buddy\s*web|website\s*kompis)\b/.test(q);
  const mentionsPlans = /\b(standard|pro|prisforskjell|difference|forskjell|compare|sammenlign)\b/.test(
    q,
  );
  const mentionsPrice = /\b(pris|price|kost|cost|differ|forskjell|mellom|between)\b/.test(q);
  return (mentionsWeb && mentionsPlans) || (mentionsPlans && mentionsPrice && mentionsWeb);
}

/** Detect lifetime-license customer lookup. */
export function isLifetimeLicenseCustomersQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  return (
    /\b(livstid\w*|lifetime\w*|ubegrenset|unlimited)\b/.test(q) &&
    /\b(lisens\w*|license\w*|kunde\w*|customer\w*|hvor finner|where|find)\b/.test(q)
  );
}

/** Detect extra-domain capacity pricing questions. */
export function isExtraDomainPricingQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  return (
    /\b(domen\w*|domain|domains|nettsted|website)\b/.test(q) &&
    /\b(ekstra|extra|legg\s*til|add|tre|three|3|kost\w*|price|pris\w*)\b/.test(q)
  );
}

/** Detect Web vs Bedrift comparison (public or authenticated). */
export function isWebVsBedriftQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  const web = /\b(kompis\s*web|buddy\s*web|website\s*kompis)\b/.test(q);
  const bedrift = /\b(kompis\s*bedrift|buddy\s*business|bedrift)\b/.test(q);
  const inAipify = /\b(kompis i aipify|buddy in aipify|systemassistent)\b/.test(q);
  const inPlatform = /\b(kompis i plattform|buddy in platform|plattform.?kompis)\b/.test(q);
  const mentioned = [web, bedrift, inAipify, inPlatform].filter(Boolean).length;
  return (
    mentioned >= 2 &&
    /\b(forskjell|difference|vs|versus|eller|or|sammenlign|compare|mellom|between)\b/.test(q)
  );
}

/** Detect ecommerce / nettbutikk help questions for marketing Buddy. */
export function isEcommerceHelpQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  return (
    /\b(nettbutikk|e-?handel|ecommerce|e-?commerce|webshop|online\s*store|shopify|woocommerce)\b/.test(
      q,
    ) && /\b(hjelp|help|hvordan|how|kan|can|aipify|kompis|buddy)\b/.test(q)
  );
}

/** Detect seller sellable-products or commission-calc questions. */
export function isSellerEligibleProductsQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  const sellCue = /\b(selge|sell|sertifisert|certified|salgsprodukt|sellable)\b/.test(q);
  return (
    (/\b(hvilke produkter|which products|kan jeg selge|can i sell)\b/.test(q) && sellCue) ||
    (/\b(selge|sell)\b/.test(q) && /\b(produkt\w*|products?)\b/.test(q))
  );
}

export function isSellerCommissionCalcQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  return (
    (/\b(tjener|earn|commission|provision)\b/.test(q) || /provisjon\w*/.test(q)) &&
    /\b(fem|five|5|årsabonnement|annual|årlig|year|pro)\b/.test(q)
  );
}

/** Merchant admin drafting company seller / commission terms (not rate calculation). */
export function isCompanySellerCommissionTermsDraftQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  return (
    /\b(provisjonsvilkår|commission\s+terms|seller\s+terms|selger.?vilkår|seller\s+and\s+commission)\b/.test(
      q,
    ) &&
    /\b(utkast|draft|skriv|write|hjelp|help|mal|template|publiser|publish)\b/.test(q)
  );
}

export function isSellerPayoutTimingQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  return (
    /\b(utbetal\w*|payout|settlement|oppgjør|når får|when (do|will) i (get|receive))\b/.test(q) &&
    (/\b(commission|pengene|money|utbetalt)\b/.test(q) || /provisjon\w*/.test(q))
  );
}

export async function loadPlatformSellerCountsEvidence(
  supabase: SupabaseClient,
  locale: string,
): Promise<LiveEvidencePack | null> {
  const result = await callCspRpc(supabase, "csp_get_platform_overview");
  if (!result.ready) {
    const reason = result.error;
    const draft = isNoFamily(locale)
      ? `Jeg kunne ikke hente live selgeroversikt fra Core (${reason}). Åpne Selgeroversikt i Plattform for autoriserte tall.`
      : `I could not load the live seller overview from Core (${reason}). Open Seller overview in Platform for authorized counts.`;
    return pack({
      facts: [
        `platform_sellers_overview: unavailable; reason=${reason}`,
        "authorized_platform_route: Seller overview; href=/platform/sellers",
      ],
      naturalDraft: draft,
      sourceId: "platform-sellers-overview",
      sourceLabel: isNoFamily(locale) ? "Selgeroversikt" : "Seller overview",
      actionKeys: ["platform.sellersOverview"],
    });
  }

  const overview = parseSellersOverview(result.data);
  const pending = countPendingApplications(overview.partnersByStatus);
  const approved = overview.partnersByStatus.approved ?? 0;
  const active =
    (overview.partnersByStatus.active ?? 0) +
    (overview.partnersByStatus.certified ?? 0) +
    approved;
  const total = overview.partnersTotal;

  const facts = [
    `seller_status_definition: pending_approval = registered + under_review + needs_information`,
    `seller_status_definition: active_approved = approved (plus active/certified when Core reports them)`,
    `sellers_pending_approval_count: ${pending}`,
    `sellers_approved_count: ${approved}`,
    `sellers_active_estimate_count: ${active}`,
    total == null ? "sellers_total: unavailable" : `sellers_total: ${total}`,
    "authorized_platform_route: Seller overview; href=/platform/sellers",
    `partners_by_status_json: ${JSON.stringify(overview.partnersByStatus)}`,
  ];

  const draft = isNoFamily(locale)
    ? `Fra Core selgeroversikt: ${pending} venter på godkjenning (registrert / under vurdering / trenger info). ${approved} er godkjent` +
      (overview.partnersByStatus.active || overview.partnersByStatus.certified
        ? ` (aktive/sertifiserte felter rapportert separat i Core).`
        : ".") +
      (total == null ? "" : ` Totalt partnere: ${total}.`) +
      ` Statusdefinisjoner følger Core partners_by_status. Åpne Selgeroversikt for detaljer.`
    : `From Core seller overview: ${pending} awaiting approval (registered / under review / needs information). ${approved} approved` +
      (overview.partnersByStatus.active || overview.partnersByStatus.certified
        ? ` (active/certified fields reported separately when Core provides them).`
        : ".") +
      (total == null ? "" : ` Partners total: ${total}.`) +
      ` Status definitions follow Core partners_by_status. Open Seller overview for detail.`;

  return pack({
    facts,
    naturalDraft: draft,
    sourceId: "platform-sellers-overview",
    sourceLabel: isNoFamily(locale) ? "Selgeroversikt" : "Seller overview",
    actionKeys: ["platform.sellersOverview"],
  });
}

export function buildKompisWebPlanDiffEvidence(locale: string): LiveEvidencePack {
  const truth = getKompisWebSalesPlanTruth();
  const web = getCommercialProductKnowledge("kompis_web", locale);
  const stdMonth = truth.paid.monthlyPrice!;
  const proMonth = truth.pro.monthlyPrice!;
  const stdYear = truth.paid.annualPrice!;
  const proYear = truth.pro.annualPrice!;
  const monthDiff = (proMonth.amountMinor - stdMonth.amountMinor) / 100;
  const yearDiff = (proYear.amountMinor - stdYear.amountMinor) / 100;

  const facts = [
    `kompis_web_standard_monthly: ${stdMonth.amountDisplay} ${truth.paidCurrency}; quota=${truth.paidAnswerQuota}`,
    `kompis_web_pro_monthly: ${proMonth.amountDisplay} ${truth.paidCurrency}; quota=${truth.proAnswerQuota}`,
    `kompis_web_standard_annual: ${stdYear.amountDisplay} ${truth.paidCurrency}`,
    `kompis_web_pro_annual: ${proYear.amountDisplay} ${truth.paidCurrency}`,
    `kompis_web_monthly_price_difference: ${monthDiff} ${truth.paidCurrency}`,
    `kompis_web_annual_price_difference: ${yearDiff} ${truth.paidCurrency}`,
    `catalog_source: website-kompis-plans + sealed LIVE owner price register (${web.plans.length} plan rows)`,
  ];

  const draft = isNoFamily(locale)
    ? `Kompis Web Standard koster ${stdMonth.amountDisplay} NOK/mnd (${stdYear.amountDisplay} NOK/år). Pro koster ${proMonth.amountDisplay} NOK/mnd (${proYear.amountDisplay} NOK/år). Prisforskjell: ${monthDiff} NOK/mnd og ${yearDiff} NOK/år. Kapasitet: Standard ${truth.paidAnswerQuota} svar, Pro ${truth.proAnswerQuota} svar (katalog).`
    : `Buddy Web Standard is ${stdMonth.amountDisplay} NOK/month (${stdYear.amountDisplay} NOK/year). Pro is ${proMonth.amountDisplay} NOK/month (${proYear.amountDisplay} NOK/year). Difference: ${monthDiff} NOK/month and ${yearDiff} NOK/year. Capacity: Standard ${truth.paidAnswerQuota} answers, Pro ${truth.proAnswerQuota} answers (catalog).`;

  const productCards: KompisCatalogProductCard[] = [
    {
      id: "kompis_web_standard",
      title: isNoFamily(locale) ? "Kompis Web Standard" : "Buddy Web Standard",
      state: "not_licensed",
      lifetime: false,
      priceLabel: `${stdMonth.amountDisplay} NOK/mnd`,
      href: "/kompis-web",
      iconId: "product.kompis_web",
      checkoutEnabled: false,
    },
    {
      id: "kompis_web_pro",
      title: isNoFamily(locale) ? "Kompis Web Pro" : "Buddy Web Pro",
      state: "not_licensed",
      lifetime: false,
      priceLabel: `${proMonth.amountDisplay} NOK/mnd`,
      href: "/kompis-web",
      iconId: "product.kompis_web",
      checkoutEnabled: false,
    },
  ];

  return pack({
    facts,
    naturalDraft: draft,
    sourceId: "kompis-web-plan-diff",
    sourceLabel: isNoFamily(locale) ? "Kompis Web priser" : "Buddy Web pricing",
    actionKeys: ["public.kompisWeb", "platform.sellersOverview"],
    productCards,
  });
}

export function buildLifetimeLicenseCustomersEvidence(locale: string): LiveEvidencePack {
  const facts = [
    "authorized_platform_route: License registry; href=/platform/licenses",
    "authorized_platform_route: Customer agreements; href=/platform/subscriptions",
    "authorized_platform_route: Organizations; href=/platform/customers",
    "filter_guidance: use License registry / Customer agreements filters for lifetime or unlimited when Core exposes them — never invent a customer list here",
  ];
  const draft = isNoFamily(locale)
    ? "Kunder med livstidslisens finner du i Lisensregisteret (`/platform/licenses`) og via Kundeavtaler (`/platform/subscriptions`). Filtrer på livstid/ubegrenset når filteret er tilgjengelig i Core. Jeg lister ikke kundeidentiteter her uten autorisert treff."
    : "Customers with a lifetime license are in the License registry (`/platform/licenses`) and Customer agreements (`/platform/subscriptions`). Use the lifetime/unlimited filter when Core exposes it. I will not list customer identities here without an authorized hit.";

  return pack({
    facts,
    naturalDraft: draft,
    sourceId: "platform-lifetime-licenses",
    sourceLabel: isNoFamily(locale) ? "Lisensregister" : "License registry",
    actionKeys: ["platform.licenses", "platform.subscriptions"],
  });
}

/** APP/public/partner shells must not invent platform seller counts or Bedrift admin next steps. */
export function buildAppDeniedPlatformSellerCountsEvidence(
  locale: string,
  workspace: string,
): LiveEvidencePack {
  const appShell = workspace === "app";
  const draft = isNoFamily(locale)
    ? appShell
      ? "Jeg kan ikke oppgi antall aktive selgere eller godkjenninger i denne kontoen. Det er plattforminformasjon, og jeg finner ikke opp tall. Egne produkter og lisenser ser du i din Aipify APP."
      : "Jeg kan ikke oppgi antall aktive selgere eller godkjenninger her. Det er plattforminformasjon, og jeg finner ikke opp tall."
    : appShell
      ? "I cannot report active seller or pending-approval counts on this account. That is platform information, and I will not invent numbers. Your own products and licenses are in your Aipify APP."
      : "I cannot report active seller or pending-approval counts here. That is platform information, and I will not invent numbers.";
  return pack({
    facts: [
      "platform_seller_counts: denied_on_non_platform_workspace",
      "rule=never invent seller or pending-approval counts",
      "rule=do not send APP users to company team administration for platform seller counts",
    ],
    naturalDraft: draft,
    sourceId: "denied-platform-seller-counts",
    sourceLabel: isNoFamily(locale) ? "Tilgang" : "Access",
    actionKeys: appShell ? ["license"] : [],
  });
}

/** APP/public/partner shells must not invent lifetime customer lists or API-key sources. */
export function buildAppDeniedLifetimeLicenseCustomersEvidence(
  locale: string,
  workspace: string,
): LiveEvidencePack {
  const appShell = workspace === "app";
  const draft = isNoFamily(locale)
    ? appShell
      ? "Jeg kan ikke slå opp kunder med livstidslisens i denne kontoen. Kundelister er plattforminformasjon. Dine egne lisenser og avtaler ser du under Lisens i Aipify APP — jeg lister ikke andre kunder."
      : "Jeg kan ikke slå opp kunder med livstidslisens her. Det er autorisert plattforminformasjon, og jeg lister ikke kundeidentiteter."
    : appShell
      ? "I cannot look up customers with a lifetime license on this account. Customer lists are platform information. Your own licenses and agreements are under License in the Aipify APP — I will not list other customers."
      : "I cannot look up customers with a lifetime license here. That is authorized platform information, and I will not list customer identities.";
  return pack({
    facts: [
      "lifetime_license_customers: denied_on_non_platform_workspace",
      "rule=never invent a customer list",
      "rule=never cite API-key sources for license lookup",
    ],
    naturalDraft: draft,
    sourceId: "denied-lifetime-licenses",
    sourceLabel: isNoFamily(locale) ? "Lisens" : "License",
    actionKeys: appShell ? ["license"] : [],
  });
}

/** Academy knowledge start — honest learner path, never Command Center or ABOS routing. */
export function isAcademyStartQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  if (/\b(selger\w*|seller|sertifisert|certified)\b/.test(q)) return false;
  const academyCue = /\b(academy|akademi\w*|opplæring\w*|training)\b/.test(q);
  const startCue =
    /\b(hva er|what is|hvordan starter|how (do i|to) start|start|begynn|opplæring\w*)\b/.test(q);
  return academyCue && startCue;
}

/** Personal/APP overview — Aipify APP language, never Command Center or ABOS routing. */
export function isAipifyOverviewQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  if (isAcademyStartQuery(q)) return false;
  if (/\b(kompis\s*web|kompis\s*bedrift|academy|selger|seller)\b/.test(q) && !/\bhva er aipify\b|\bwhat is aipify\b/.test(q)) {
    return false;
  }
  return (
    /\b(hva er aipify|what is aipify|vad är aipify|hvad er aipify|czym jest aipify|що таке aipify)\b/.test(
      q,
    ) ||
    (/\baipify\b/.test(q) &&
      /\b(denne kontoen|this account|hva kan jeg gjøre|what can i do)\b/.test(q))
  );
}

export function buildAipifyOverviewEvidence(locale: string, workspace: string): LiveEvidencePack {
  const appShell = workspace === "app";
  const draft = isNoFamily(locale)
    ? appShell
      ? "Aipify er arbeidsområdet ditt. I denne kontoen kan du åpne Kompis, se produkter og lisens, og fullføre arbeidsområdeoppsett når du er klar."
      : "Aipify hjelper deg med produkter og veiledning i det aktuelle arbeidsområdet."
    : appShell
      ? "Aipify is your workspace. In this account you can open Kompis, review products and license, and finish workspace setup when you are ready."
      : "Aipify helps with products and guidance in the current workspace.";
  return pack({
    facts: [
      "aipify_overview: app_workspace",
      "rule=never invent Command Center, Companion, or ABOS routing on APP overview",
    ],
    naturalDraft: draft,
    sourceId: "aipify-overview",
    sourceLabel: "Aipify",
    actionKeys: appShell ? ["license"] : [],
  });
}

export function buildAcademyStartEvidence(locale: string, workspace: string): LiveEvidencePack {
  const appShell = workspace === "app";
  const draft = isNoFamily(locale)
    ? appShell
      ? "Aipify Academy er opplæringen for autoriserte brukere. Åpne Academy i Aipify APP for kurs og sertifisering når kontoen din har tilgang. Jeg finner ikke opp kurssteg, og jeg later ikke som Academy er åpen hvis tilgangen mangler."
      : "Aipify Academy er opplæringen for autoriserte brukere. Jeg finner ikke opp kurssteg. Start krever tilgang til Academy på en autorisert konto."
    : appShell
      ? "Aipify Academy is the training for authorized users. Open Academy in the Aipify APP for courses and certification when your account has access. I will not invent course steps, and I will not pretend Academy is open if access is missing."
      : "Aipify Academy is the training for authorized users. I will not invent course steps. Starting requires Academy access on an authorized account.";
  return pack({
    facts: [
      "academy_start: learner_path",
      "rule=never invent Command Center, Companion, or ABOS routing for Academy start",
      "rule=do not claim Academy is LIVE when the learner API is denied",
    ],
    naturalDraft: draft,
    sourceId: "academy-start",
    sourceLabel: "Aipify Academy",
    actionKeys: appShell ? ["academyEngine"] : workspace === "public" ? ["public.start"] : [],
  });
}

export function buildExtraDomainPricingEvidence(locale: string): LiveEvidencePack {
  const rows = STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.filter((r) =>
    r.manifestKey.startsWith("buddy_web_extra_"),
  );
  const stdMonth = rows.find((r) => r.manifestKey === "buddy_web_extra_standard_month");
  const proMonth = rows.find((r) => r.manifestKey === "buddy_web_extra_pro_month");
  const stdYear = rows.find((r) => r.manifestKey === "buddy_web_extra_standard_year");
  const proYear = rows.find((r) => r.manifestKey === "buddy_web_extra_pro_year");

  const facts: string[] = [
    "addon_product: kompis_web_extra_domain",
    "discount_policy: approved 40% off matching Web tier list price for extra domains",
    "vat_note: sealed manifest amounts are list prices exclusive of VAT presentation rules in checkout",
    "quantity: calculate unit × requested domains (e.g. 3)",
  ];
  for (const r of rows) {
    facts.push(
      `extra_domain_price: ${r.manifestKey}; ${formatManifestNokMajor(r.unitAmountMinor, locale)}; interval=${r.interval}; tier=${r.displayProduct}`,
    );
  }
  if (stdMonth) {
    facts.push(
      `example_3_domains_standard_month_ex_vat: ${formatManifestNokMajor(stdMonth.unitAmountMinor * 3, locale)}`,
    );
  }
  if (proMonth) {
    facts.push(
      `example_3_domains_pro_month_ex_vat: ${formatManifestNokMajor(proMonth.unitAmountMinor * 3, locale)}`,
    );
  }

  const draft = isNoFamily(locale)
    ? [
        "Ekstra domener prises etter din Web-nivå med godkjent 40 % rabatt (LIVE-prisregister).",
        stdMonth
          ? `Standard mnd: ${formatManifestNokMajor(stdMonth.unitAmountMinor, locale)} per domene → 3 domener = ${formatManifestNokMajor(stdMonth.unitAmountMinor * 3, locale)} (eks. MVA-presentasjon i kasse).`
          : null,
        proMonth
          ? `Pro mnd: ${formatManifestNokMajor(proMonth.unitAmountMinor, locale)} per domene → 3 domener = ${formatManifestNokMajor(proMonth.unitAmountMinor * 3, locale)}.`
          : null,
        stdYear && proYear
          ? `Årlig: Standard ${formatManifestNokMajor(stdYear.unitAmountMinor, locale)} / Pro ${formatManifestNokMajor(proYear.unitAmountMinor, locale)} per domene.`
          : null,
        "Hvis jeg ikke kjenner ditt aktive nivå, spør jeg hvilket (Standard eller Pro) og intervall (mnd/år) du har — uten å finne opp binding.",
      ]
        .filter(Boolean)
        .join(" ")
    : [
        "Extra domains use your Web tier with the approved 40% discount (LIVE price register).",
        stdMonth
          ? `Standard monthly: ${formatManifestNokMajor(stdMonth.unitAmountMinor, locale)} per domain → 3 domains = ${formatManifestNokMajor(stdMonth.unitAmountMinor * 3, locale)} (ex VAT presentation at checkout).`
          : null,
        proMonth
          ? `Pro monthly: ${formatManifestNokMajor(proMonth.unitAmountMinor, locale)} per domain → 3 domains = ${formatManifestNokMajor(proMonth.unitAmountMinor * 3, locale)}.`
          : null,
        "If your active tier is unknown, I will ask Standard vs Pro and month vs year — I will not invent a commitment.",
      ]
        .filter(Boolean)
        .join(" ");

  return pack({
    facts,
    naturalDraft: draft,
    sourceId: "extra-domain-sealed-manifest",
    sourceLabel: isNoFamily(locale) ? "Ekstra domene" : "Extra domain",
    actionKeys: ["appExplore", "subscription"],
    productCards: [
      {
        id: "kompis_web_extra_domain",
        title: isNoFamily(locale) ? "Ekstra domene" : "Extra domain",
        state: "not_licensed",
        lifetime: false,
        priceLabel: stdMonth
          ? formatManifestNokMajor(stdMonth.unitAmountMinor, locale)
          : null,
        href: "/app/explore",
        iconId: "product.extra_domain",
        checkoutEnabled: true,
      },
    ],
  });
}

export function buildWebVsBedriftEvidence(locale: string): LiveEvidencePack {
  const web = buildCommercialPlanComparisonAnswer("kompis_web", locale);
  const bedrift = buildCommercialPlanComparisonAnswer("kompis_bedrift", locale);
  const facts = [
    "product_role: Kompis i Aipify / Buddy in Aipify — in-app system guidance within the signed-in user's access",
    "product_role: Kompis Web / Buddy Web — website visitor companion on the customer site",
    "product_role: Kompis Bedrift / Buddy Business — internal employee companion inside the organization",
    "product_role: Kompis i Plattform / Buddy in Platform — administrative assistant for authorized operators, not a commercial package",
    "isolation: never mix APP tenant entitlements into public marketing answers",
    "claim_limit: Kompis Web does not grant every internal Aipify tool, unlimited translation, or human replacement",
  ];
  if (web) facts.push(`web_catalog_draft: ${web.answer.split("\n").slice(0, 6).join(" | ")}`);
  if (bedrift)
    facts.push(`bedrift_catalog_draft: ${bedrift.answer.split("\n").slice(0, 6).join(" | ")}`);

  const draft = isNoFamily(locale)
    ? [
        "Én teknologi. Din Kompis, tilpasset oppgaven.",
        "Kompis i Aipify hjelper deg med å bruke Aipify innen din tilgang.",
        "Kompis Web hjelper besøkende på nettstedet med svar fra godkjent kunnskap — offentlig/kundeinstallasjon. Det er ikke en administrator og ikke hele Aipify-verktøysettet.",
        "Kompis Bedrift hjelper ansatte internt med rollebasert tilgang — ikke det samme som Web-widgeten.",
        "Kompis i Plattform er Aipifys administrative assistent for autoriserte operatører, ikke en ekstra kommersiell pakke.",
        web?.answer ?? "",
        bedrift?.answer ?? "",
        "Velg Web for kundevendt nettstedshjelp, Bedrift for intern arbeidsstøtte. Sales Partner er et eget selgerprogram og må ikke forveksles med Bedrift-abonnement.",
      ]
        .filter(Boolean)
        .join("\n\n")
    : [
        "One technology. Your companion, fitted to the task.",
        "Buddy in Aipify helps you use Aipify within your access.",
        "Buddy Web helps website visitors with approved knowledge — public/customer installation. It is not an administrator and not the full Aipify toolkit.",
        "Buddy Business helps employees internally with role-based access — not the same as the Web widget.",
        "Buddy in Platform is Aipify’s administrative assistant for authorized operators, not an extra commercial package.",
        web?.answer ?? "",
        bedrift?.answer ?? "",
        "Choose Web for customer-facing site help, Business for internal work support. Sales Partner is a separate seller program — do not confuse it with a Business subscription.",
      ]
        .filter(Boolean)
        .join("\n\n");

  const productCards: KompisCatalogProductCard[] = [
    {
      id: "kompis_web",
      title: isNoFamily(locale) ? "Kompis Web" : "Buddy Web",
      state: "not_licensed",
      lifetime: false,
      priceLabel: null,
      href: "/kompis-web",
      iconId: "product.kompis_web",
      checkoutEnabled: false,
    },
    {
      id: "kompis_bedrift",
      title: isNoFamily(locale) ? "Kompis Bedrift" : "Buddy Business",
      state: "not_licensed",
      lifetime: false,
      priceLabel: null,
      href: "/kompis-bedrift",
      iconId: "product.kompis_business",
      checkoutEnabled: false,
    },
  ];

  return pack({
    facts,
    naturalDraft: draft,
    sourceId: "web-vs-bedrift-catalog",
    sourceLabel: isNoFamily(locale) ? "Kompis Web og Bedrift" : "Buddy Web and Business",
    actionKeys: ["public.kompisWeb", "public.start"],
    productCards,
  });
}

export function buildEcommerceHelpEvidence(locale: string): LiveEvidencePack {
  const web = getCommercialProductKnowledge("kompis_web", locale);
  const bedrift = getCommercialProductKnowledge("kompis_bedrift", locale);
  const facts = [
    "use_case: ecommerce storefront visitor support via Kompis Web / Buddy Web",
    "integrations_note: only mention integrations that are genuinely available in Core — never invent Shopify/Woo wiring",
    `kompis_web_purchase_open: ${web.mayOpenPurchase}`,
    `kompis_bedrift_purchase_open: ${bedrift.mayOpenPurchase}`,
    "optional: Kompis Bedrift for internal ops; Sales Partner only when the company wants its own seller program",
  ];
  const draft = isNoFamily(locale)
    ? "Driver du nettbutikk, kan Kompis Web hjelpe besøkende med produkt-, frakt- og retursvar fra godkjent kunnskap på nettstedet — uten at de må logge inn i Aipify. Interne ansatte kan bruke Kompis Bedrift når dere trenger rollebasert intern hjelp. Sales Partner er aktuelt bare hvis bedriften skal kjøre eget selgerprogram — det er ikke det samme som Web. Jeg beskriver bare integrasjoner som faktisk er tilgjengelige i Core."
    : "If you run an online store, Buddy Web can help visitors with product, shipping, and returns answers from approved site knowledge — without logging into Aipify. Internal staff can use Buddy Business for role-based internal help. Sales Partner only applies if the company wants its own seller program — that is not the same as Web. I only describe integrations that are genuinely available in Core.";

  const productCards: KompisCatalogProductCard[] = [
    {
      id: "kompis_web",
      title: isNoFamily(locale) ? "Kompis Web" : "Buddy Web",
      state: "not_licensed",
      lifetime: false,
      priceLabel: web.plans[0]
        ? formatManifestNokMajor(web.plans[0].unitAmountMinor, locale)
        : null,
      href: "/kompis-web",
      iconId: "product.kompis_web",
      checkoutEnabled: false,
    },
    {
      id: "kompis_bedrift",
      title: isNoFamily(locale) ? "Kompis Bedrift" : "Buddy Business",
      state: "not_licensed",
      lifetime: false,
      priceLabel: bedrift.plans[0]
        ? formatManifestNokMajor(bedrift.plans[0].unitAmountMinor, locale)
        : null,
      href: "/kompis-bedrift",
      iconId: "product.kompis_business",
      checkoutEnabled: false,
    },
  ];

  return pack({
    facts,
    naturalDraft: draft,
    sourceId: "public-ecommerce-help",
    sourceLabel: isNoFamily(locale) ? "Nettbutikk med Aipify" : "Ecommerce with Aipify",
    actionKeys: ["public.kompisWeb", "public.start", "public.aipifySeller"],
    productCards,
  });
}

export function buildSellerPayoutTimingDraft(locale: string): string {
  return isNoFamily(locale)
    ? "Godkjente Aipify-regler: månedlige planer opptjenes etter andre reelle betalte periode; årlig/engangs etter første bekreftede betaling; fornyelser gir ikke ny provisjon. Utbetaling er manuell via oppgjør — jeg lover ikke dato uten oppgjørsstatus. Åpne Provisjon eller Oppgjør for status ventende, opptjent eller oppgjort."
    : "Approved Aipify rules: monthly plans earn after the second real paid period; annual/one-time after the first confirmed payment; renewals do not create new commission. Payout is manual via settlement — I will not promise a date without settlement status. Open Commission or Settlement for pending, earned, or settled status.";
}

const FAIL_CLOSED_LIVE_SOURCE_IDS = new Set([
  "denied-platform-seller-counts",
  "denied-lifetime-licenses",
  "academy-start",
]);

/** Prefer the authorized seller draft when the model invents, withholds, or omits sealed rules. */
export function preferSellerAuthorizedDraft(
  answer: string,
  pack: { sourceId: string; naturalDraft: string | null },
): boolean {
  const draft = pack.naturalDraft;
  if (!draft || pack.sourceId !== "seller-partner-overview") return false;
  const text = answer.trim();
  if (!text) return true;
  if (
    /ikke tilgang|dessverre ikke|could not find|ingen god nok|do not have access|don't have access|kunne ikke hente|could not load|sjekker selgerportalen|check the seller portal/i.test(
      text,
    )
  ) {
    return true;
  }
  if (/csp_get_partner_overview|seller_partner_overview: unavailable/i.test(text)) {
    return true;
  }
  if (
    /andre reelle betalte periode|second real paid period/i.test(draft) &&
    !/andre reelle betalte|second real paid|andre betalte periode/i.test(text)
  ) {
    return true;
  }
  if (
    /finner ikke opp hvilke produkter|will not invent which products/i.test(draft) &&
    !/finner ikke opp hvilke produkter|will not invent which products|ikke en autorisert selgerkatalog|does not have an authorized seller catalog/i.test(
      text,
    )
  ) {
    return true;
  }
  if (
    /kan ikke beregne provisjon|cannot calculate commission/i.test(draft) &&
    !/kan ikke beregne|cannot calculate|finner ikke opp beløp|will not invent amounts/i.test(text)
  ) {
    return true;
  }
  return false;
}

/** Prefer fail-closed APP drafts when the model invents platform destinations or sources. */
export function preferAuthorizedLiveDraft(
  answer: string,
  pack: { sourceId: string; naturalDraft: string | null },
): boolean {
  if (preferSellerAuthorizedDraft(answer, pack)) return true;
  const draft = pack.naturalDraft?.trim() ?? "";
  if (!draft) return false;
  const text = answer.trim();
  if (pack.sourceId === "extra-domain-sealed-manifest") {
    if (!text) return true;
    if (/ikke tilgang|do not have access|don't have access|dessverre ikke/i.test(text)) {
      return true;
    }
    if (/359/.test(draft) && !/359/.test(text)) return true;
    if (/719/.test(draft) && !/719/.test(text)) return true;
    if (
      /3[\s.\u00a0]?594/.test(draft) &&
      /år|year|annual/i.test(text) &&
      !/3[\s.\u00a0]?594|3594/.test(text)
    ) {
      return true;
    }
    return false;
  }
  if (pack.sourceId === "aipify-overview") {
    if (!text) return true;
    if (
      /command center|business operating system|aipify companion|\babos\b/i.test(text)
    ) {
      return true;
    }
    return false;
  }
  if (pack.sourceId === "app-product-store-catalog") {
    if (!text) return true;
    if (
      /ikke tilgang|do not have access|don't have access|dessverre ikke|could not find/i.test(
        text,
      )
    ) {
      return true;
    }
    if (
      /utilgjengelig|unverified|ikke en bekreftet tom|not a confirmed empty/i.test(draft) &&
      /ingen lisensierte produkter|no licensed products/i.test(text)
    ) {
      return true;
    }
    return false;
  }
  if (!FAIL_CLOSED_LIVE_SOURCE_IDS.has(pack.sourceId)) return false;
  if (!text) return true;
  if (
    /command center|business operating system|aipify companion|\babos\b|find-api-key|api-nøkkel|api key|\/platform\/|teamadministrasjon|brukeradministrasjon|kompis bedrift.*team|bedrift.*bruker/i.test(
      text,
    )
  ) {
    return true;
  }
  if (pack.sourceId === "denied-platform-seller-counts") {
    if (/\b\d+\s*(aktive\s+)?(selgere|sellers|partnere|partners)\b/i.test(text)) return true;
    return !/kan ikke oppgi|cannot report|ikke tilgang|not available|finner ikke opp tall|will not invent numbers/i.test(
      text,
    );
  }
  if (pack.sourceId === "denied-lifetime-licenses") {
    return !/kan ikke slå opp|cannot look up|lister ikke|will not list|ikke tilgang|not available/i.test(
      text,
    );
  }
  if (pack.sourceId === "academy-start") {
    if (!/\bacademy\b/i.test(text)) return true;
    if (/steg\s*\d|step\s*\d/i.test(text)) return true;
    return false;
  }
  return false;
}

export async function loadSellerPartnerEvidence(
  supabase: SupabaseClient,
  locale: string,
  message: string,
): Promise<LiveEvidencePack | null> {
  const result = await callCspRpc(supabase, "csp_get_partner_overview");
  if (!result.ready) {
    let draft: string;
    if (isSellerPayoutTimingQuery(message)) {
      draft = buildSellerPayoutTimingDraft(locale);
    } else if (isSellerEligibleProductsQuery(message)) {
      draft = isNoFamily(locale)
        ? "Denne kontoen har ikke en autorisert selgerkatalog akkurat nå. Salgsrettigheter følger godkjenning og sertifisering. Jeg finner ikke opp hvilke produkter du kan selge."
        : "This account does not have an authorized seller catalog right now. Selling rights follow approval and certification. I will not invent which products you can sell.";
    } else if (isSellerCommissionCalcQuery(message)) {
      draft = isNoFamily(locale)
        ? "Jeg kan ikke beregne provisjon uten din autoriserte selgerkatalog. Jeg finner ikke opp beløp. Etter godkjenning vises konfigurerte satser under Produkter."
        : "I cannot calculate commission without your authorized seller catalog. I will not invent amounts. After approval, configured rates appear under Products.";
    } else {
      draft = isNoFamily(locale)
        ? "Jeg kunne ikke hente din autoriserte selgerkatalog akkurat nå. Åpne Produkter i selgerportalen for live provisjon og lenker — jeg finner ikke opp beløp."
        : "I could not load your authorized seller catalog right now. Open Products in the seller portal for live commission and links — I will not invent amounts.";
    }
    return pack({
      facts: [
        `seller_partner_overview: unavailable; reason=${result.error}`,
        "rule=never invent commission amounts",
        "rule=payout timing uses approved Aipify earning rules, not a promised date",
        "authorized_surfaces=products,sales_links,commission,settlement",
      ],
      naturalDraft: draft,
      sourceId: "seller-partner-overview",
      sourceLabel: isNoFamily(locale) ? "Selgerprodukter" : "Seller products",
      actionKeys: ["aipifySellerApply"],
    });
  }

  const view = parseCspPortalView(result.data);
  const products = view.overview.products;
  const facts: string[] = [
    `seller_partner_status: ${view.overview.partnerStatus ?? "unknown"}`,
    `seller_published_product_count: ${products.length}`,
    "rule=commission amounts come from Core fixed_commission_amount — explicit zero vs unset",
    "rule=Sales Partner company subscription is distinct from individual Aipify seller eligibility",
  ];

  const productCards: KompisCatalogProductCard[] = [];
  for (const p of products.slice(0, 12)) {
    const key = p.productKey ?? p.id ?? "product";
    const commissionStatus =
      p.fixedCommissionAmount == null
        ? "unset"
        : p.fixedCommissionAmount === 0
          ? "zero"
          : "configured";
    facts.push(
      `seller_product: key=${key}; certification=${p.certificationStatus ?? "unknown"}; commission_status=${commissionStatus}; commission_amount=${p.fixedCommissionAmount ?? "null"}; currency=${p.currency ?? "NOK"}`,
    );
    productCards.push({
      id: key,
      title: key.replace(/_/g, " "),
      state: p.certificationStatus === "passed" ? "active" : "not_licensed",
      lifetime: false,
      priceLabel:
        p.fixedCommissionAmount == null
          ? null
          : `${p.fixedCommissionAmount} ${p.currency ?? "NOK"}`,
      href: "/app/sales-partner/products",
      iconId: "product.generic",
      checkoutEnabled: false,
    });
  }

  let naturalDraft: string | null = null;
  if (isSellerCommissionCalcQuery(message)) {
    const proish = products.find(
      (p) =>
        (p.productKey ?? "").toLowerCase().includes("pro") ||
        (p.productKey ?? "").toLowerCase().includes("kompis_web") ||
        (p.productKey ?? "").toLowerCase().includes("buddy_web"),
    );
    const amount = proish?.fixedCommissionAmount ?? null;
    if (amount == null) {
      naturalDraft = isNoFamily(locale)
        ? "Core har ikke satt en provisjonssats for det etterspurte årsabonnementet i din autoriserte katalog (unset). Jeg gjetter ikke beløp. Åpne Produkter / Provisjon for konfigurert sats."
        : "Core has no configured commission amount for the requested annual plan in your authorized catalog (unset). I will not guess. Open Products / Commission for the configured rate.";
      facts.push("commission_calc: unset — no 5x multiplication performed");
    } else if (amount === 0) {
      naturalDraft = isNoFamily(locale)
        ? "Konfigurert provisjon for aktuell variant er eksplisitt 0. Fem salg × 0 = 0. Skille dette fra manglende konfigurasjon."
        : "Configured commission for the matching variant is explicitly 0. Five sales × 0 = 0. This is distinct from an unset rate.";
      facts.push("commission_calc: zero; five_sales_total=0");
    } else {
      const total = amount * 5;
      naturalDraft = isNoFamily(locale)
        ? `Fra din autoriserte Core-katalog: provisjon ${amount} ${proish?.currency ?? "NOK"} (engangs per kvalifisert salg for den produktvarianten). Fem årsabonnement: 5 × ${amount} = ${total} ${proish?.currency ?? "NOK"}. Når provisjonen opptjenes følger de publiserte vilkårene for produktet og faktureringsintervallet. Dette er opptjening — ikke utbetalingsdato.`
        : `From your authorized Core catalog: commission ${amount} ${proish?.currency ?? "NOK"} (one-time per qualifying sale for that product variant). Five annual subscriptions: 5 × ${amount} = ${total} ${proish?.currency ?? "NOK"}. When commission is earned follows the published terms for that product and billing interval. This is earning — not a payout date.`;
      facts.push(`commission_calc: unit=${amount}; quantity=5; total=${total}`);
    }
  } else if (isSellerEligibleProductsQuery(message)) {
    naturalDraft = isNoFamily(locale)
      ? products.length === 0
        ? "Core viser ingen publiserte salgsprodukter for din selgerkonto akkurat nå (tomt — ikke det samme som null provisjon). Fullfør godkjenning/sertifisering og se Produkter i portalen."
        : `Du kan selge ${products.length} publiserte produkt(er) fra din autoriserte katalog. Sertifisering og provisjon følger Core per produkt. Sales Partner-abonnement for bedrifter er et annet produkt — ikke forveksle med dine personlige Aipify-selgerrettigheter.`
      : products.length === 0
        ? "Core shows no published sale products for your seller account right now (empty — not the same as zero commission). Complete approval/certification and open Products in the portal."
        : `You can sell ${products.length} published product(s) from your authorized catalog. Certification and commission follow Core per product. A company Sales Partner subscription is a different product — do not confuse it with your individual Aipify seller eligibility.`;
  } else if (isSellerPayoutTimingQuery(message)) {
    naturalDraft = buildSellerPayoutTimingDraft(locale);
    facts.push(
      `ledger_by_currency_json: ${JSON.stringify(view.ledgerByCurrency)}`,
      `sales_by_status_json: ${JSON.stringify(view.salesByStatus)}`,
    );
  } else {
    naturalDraft = isNoFamily(locale)
      ? `Din selgerstatus er ${view.overview.partnerStatus ?? "ukjent"} med ${products.length} publiserte produkt(er) i Core. Åpne Produkter, Salgslenker og Provisjon for live detaljer.`
      : `Your seller status is ${view.overview.partnerStatus ?? "unknown"} with ${products.length} published product(s) in Core. Open Products, Sales links, and Commission for live detail.`;
  }

  return pack({
    facts,
    naturalDraft,
    sourceId: "seller-partner-overview",
    sourceLabel: isNoFamily(locale) ? "Selgerkatalog" : "Seller catalog",
    actionKeys: [],
    productCards,
  });
}

/**
 * Platform Admin — Core sale-catalog + fixed commission evidence.
 * Same overview RPC as seller counts; products[] only for authorized Platform Admin.
 * Never invents percent commission; never exposes tenant private sales.
 */
export async function loadPlatformCommercialCatalogEvidence(
  supabase: SupabaseClient,
  locale: string,
): Promise<LiveEvidencePack | null> {
  const result = await callCspRpc(supabase, "csp_get_platform_overview");
  if (!result.ready) {
    const draft = isNoFamily(locale)
      ? `Jeg kunne ikke hente produkt-/provisjonskatalog fra Core (${result.error}). Åpne Provisjonssatser (\`/platform/sellers/commission-rates\`) for autoriserte satser — jeg finner ikke opp beløp.`
      : `I could not load the product/commission catalog from Core (${result.error}). Open Commission rates (\`/platform/sellers/commission-rates\`) for authorized rates — I will not invent amounts.`;
    return pack({
      facts: [
        `platform_commercial_catalog: unavailable; reason=${result.error}`,
        "authorized_platform_route: Commission rates; href=/platform/sellers/commission-rates",
        "rule=never invent commission amounts or percent rates",
      ],
      naturalDraft: draft,
      sourceId: "platform-commercial-catalog",
      sourceLabel: isNoFamily(locale) ? "Produktprovisjon" : "Product commission",
      actionKeys: ["platform.sellersCommissionRates", "platform.sellersOverview"],
    });
  }

  const products = parsePlatformOverviewProducts(result.data);
  const facts: string[] = [
    `platform_sale_product_count: ${products.length}`,
    "rule=fixed_commission_amount from Core — explicit zero vs unset",
    "rule=percent commission remains core_blocked until A1 settlement contract",
    "rule=tenant private sales/earnings are never listed here",
    "authorized_platform_route: Commission rates; href=/platform/sellers/commission-rates",
  ];

  const productCards: KompisCatalogProductCard[] = [];
  let configured = 0;
  let unset = 0;
  let zero = 0;
  let salePublished = 0;

  for (const p of products.slice(0, 24)) {
    const canonical = getCanonicalProduct(p.productKey);
    const title =
      canonical?.copy?.en?.title ??
      canonical?.copy?.no?.title ??
      p.title ??
      p.productKey.replace(/_/g, " ");
    const commissionStatus =
      p.fixedCommissionAmount == null
        ? "unset"
        : p.fixedCommissionAmount === 0
          ? "zero"
          : "configured";
    if (commissionStatus === "configured") configured += 1;
    else if (commissionStatus === "zero") zero += 1;
    else unset += 1;
    if (p.publishSale === true || p.published === true) salePublished += 1;

    facts.push(
      `platform_product: key=${p.productKey}; title=${title}; publish_sale=${p.publishSale ?? p.published ?? "unknown"}; commission_status=${commissionStatus}; commission_amount=${p.fixedCommissionAmount ?? "null"}; currency=${p.currency ?? "NOK"}`,
    );
    productCards.push({
      id: p.productKey,
      title,
      state: p.publishSale === true || p.published === true ? "active" : "not_licensed",
      lifetime: false,
      priceLabel:
        p.fixedCommissionAmount == null
          ? null
          : `${p.fixedCommissionAmount} ${p.currency ?? "NOK"}`,
      href: "/platform/sellers/commission-rates",
      iconId: "product.generic",
      checkoutEnabled: false,
    });
  }

  facts.push(
    `commission_configured_count: ${configured}`,
    `commission_zero_count: ${zero}`,
    `commission_unset_count: ${unset}`,
    `sale_published_count: ${salePublished}`,
  );

  const naturalDraft = isNoFamily(locale)
    ? products.length === 0
      ? "Core viser ingen salgsprodukter i plattformoversikten akkurat nå. Åpne Produktregister / Provisjonssatser for å konfigurere."
      : `Fra Core plattformoversikt: ${products.length} salgsprodukt(er); ${salePublished} publisert for salg; provisjon konfigurert=${configured}, eksplisitt 0=${zero}, ikke satt=${unset}. Beløp kommer fra fixed_commission_amount — ikke prosent (prosent er blokkert til eierkontrakt). Åpne Provisjonssatser for permanent lagring.`
    : products.length === 0
      ? "Core shows no sale products in the platform overview right now. Open Product register / Commission rates to configure."
      : `From Core platform overview: ${products.length} sale product(s); ${salePublished} sale-published; commission configured=${configured}, explicit zero=${zero}, unset=${unset}. Amounts come from fixed_commission_amount — not percent (percent remains blocked until owner contract). Open Commission rates for permanent saves.`;

  return pack({
    facts,
    naturalDraft,
    sourceId: "platform-commercial-catalog",
    sourceLabel: isNoFamily(locale) ? "Produktprovisjon" : "Product commission",
    actionKeys: ["platform.sellersCommissionRates", "platform.sellersOverview"],
    productCards,
  });
}
