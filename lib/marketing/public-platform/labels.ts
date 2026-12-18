/**
 * Public platform + Sales Partner landing labels from marketing dictionary.
 */

export type PublicPlatformNavLabels = {
  products: string;
  salesPartner: string;
  howItWorks: string;
  pricing: string;
  growthPartners: string;
  languageMenu: string;
  login: string;
  startFree: string;
  menu: string;
  privacy: string;
  terms: string;
  support: string;
};

export type PublicPlatformHomeLabels = {
  eyebrow: string;
  title: string;
  subtitle: string;
  primaryCta: string;
  secondaryCta: string;
  productsTitle: string;
  productsSubtitle: string;
  buddyWebName: string;
  buddyWebBody: string;
  buddyWebCta: string;
  salesPartnerName: string;
  salesPartnerBody: string;
  salesPartnerCta: string;
  growthName: string;
  growthBody: string;
  growthCta: string;
  howTitle: string;
  howBody: string;
  trustTitle: string;
  trustBody: string;
};

export type SalesPartnerLandingLabels = {
  eyebrow: string;
  title: string;
  subtitle: string;
  primaryCta: string;
  secondaryCta: string;
  networkTitle: string;
  networkBody: string;
  benefitsTitle: string;
  benefitReachTitle: string;
  benefitReach: string;
  benefitBrandTitle: string;
  benefitBrand: string;
  benefitCommissionTitle: string;
  benefitCommission: string;
  benefitCentralTitle: string;
  benefitCentral: string;
  segmentsTitle: string;
  segmentEcommerceTitle: string;
  segmentEcommerce: string;
  segmentCreatorsTitle: string;
  segmentCreators: string;
  segmentBusinessTitle: string;
  segmentBusiness: string;
  howTitle: string;
  howSteps: Array<string | { title: string; body: string }>;
  heroBody: string;
  tagline: string;
  benefitsIntro: string;
  featureItems: Array<{ title: string; body: string }>;
  segmentsIntro: string;
  experienceAdminPoints: string[];
  experienceSellerPoints: string[];
  kompisHelp: string;
  integrationsIntro: string;
  calculatorAnnual: string;
  calculatorAfterCommission: string;
  calculatorInvalid: string;
  plansUnavailableNote: string;
  seoTitle: string;
  seoDescription: string;
  experienceTitle: string;
  experienceBody: string;
  experienceAdminTitle: string;
  experienceAdminBody: string;
  experienceSellerTitle: string;
  experienceSellerBody: string;
  commissionTitle: string;
  commissionBody: string;
  emailStudioTitle: string;
  emailStudioBody: string;
  kompisTitle: string;
  kompisBody: string;
  analyticsTitle: string;
  analyticsBody: string;
  calculatorTitle: string;
  calculatorSubtitle: string;
  calculatorSellers: string;
  calculatorSales: string;
  calculatorAov: string;
  calculatorCommission: string;
  calculatorGross: string;
  calculatorCommissionCost: string;
  calculatorDisclaimer: string;
  calculatorExample10: string;
  calculatorExample50: string;
  plansTitle: string;
  plansSubtitle: string;
  plansBestChoice: string;
  plansSellers: string;
  plansFeatureSame: string;
  plansFeatureCapacity: string;
  plansInterestCta: string;
  plansPriceUnavailable: string;
  plansYearSuffix: string;
  plansExVatHint: string;
  /** Optional sales conversation — never the primary purchase path. */
  salesContactCta: string;
  faqTitle: string;
  faqs: Array<{ q: string; a: string }>;
  trustTitle: string;
  trustBody: string;
  trustPoints: string[];
  finalTitle: string;
  finalBody: string;
  finalCta: string;
  distinctFromGrowth: string;
  shopifyStatus: string;
  wooCommerceStatus: string;
  integrationsTitle: string;
  integrationsShopifyTitle: string;
  integrationsWooTitle: string;
  illustrationBadge: string;
  tiktokOmittedNote: string;
};

export type PublicPlatformLabels = {
  nav: PublicPlatformNavLabels;
  home: PublicPlatformHomeLabels;
  salesPartner: SalesPartnerLandingLabels;
  hrefs: {
    home: string;
    products: string;
    salesPartner: string;
    howItWorks: string;
    pricing: string;
    growthPartners: string;
    buddyWeb: string;
    login: string;
    start: string;
    contact: string;
  };
};

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function strList(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback;
  const out = value.map((item) => str(item)).filter(Boolean);
  return out.length > 0 ? out : fallback;
}

function howStepList(
  value: unknown,
  fallback: Array<string | { title: string; body: string }>,
): Array<string | { title: string; body: string }> {
  if (!Array.isArray(value)) return fallback;
  const out: Array<string | { title: string; body: string }> = [];
  for (const item of value) {
    if (typeof item === "string" && item.trim()) {
      out.push(item.trim());
      continue;
    }
    if (item && typeof item === "object") {
      const title = str((item as { title?: unknown }).title);
      const body = str((item as { body?: unknown }).body);
      if (title && body) out.push({ title, body });
    }
  }
  return out.length > 0 ? out : fallback;
}

function pairList(value: unknown): Array<{ title: string; body: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const title = str((item as { title?: unknown }).title);
      const body = str((item as { body?: unknown }).body);
      return title && body ? { title, body } : null;
    })
    .filter((row): row is { title: string; body: string } => row != null);
}

function faqList(value: unknown): Array<{ q: string; a: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const q = str((row as { q?: unknown }).q);
      const a = str((row as { a?: unknown }).a);
      return q && a ? { q, a } : null;
    })
    .filter((row): row is { q: string; a: string } => row != null);
}

function withPublicLocale(path: string, locale: string): string {
  const hashIndex = path.indexOf("#");
  const hash = hashIndex >= 0 ? path.slice(hashIndex) : "";
  const base = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}lang=${encodeURIComponent(locale)}${hash}`;
}

export function parsePublicPlatformLabels(
  marketing: Record<string, unknown>,
  locale = "en",
): PublicPlatformLabels {
  const root = (marketing.publicPlatform ?? {}) as Record<string, unknown>;
  const nav = (root.nav ?? {}) as Record<string, unknown>;
  const home = (root.home ?? {}) as Record<string, unknown>;
  const sp = (root.salesPartner ?? {}) as Record<string, unknown>;

  return {
    nav: {
      products: str(nav.products, "Products"),
      salesPartner: str(nav.salesPartner, "Sales Partner"),
      howItWorks: str(nav.howItWorks, "How it works"),
      pricing: str(nav.pricing, "Pricing"),
      growthPartners: str(nav.growthPartners, "Growth Partners"),
      languageMenu: str(nav.languageMenu, "Language"),
      login: str(nav.login, "Log in"),
      startFree: str(nav.startFree, "Start free"),
      menu: str(nav.menu, "Menu"),
      privacy: str(nav.privacy, "Privacy"),
      terms: str(nav.terms, "Terms"),
      support: str(nav.support, "Support"),
    },
    home: {
      eyebrow: str(home.eyebrow, "Aipify Business Operating System"),
      title: str(home.title, "One platform for the products that grow your business"),
      subtitle: str(
        home.subtitle,
        "Buddy Web for your website, Sales Partner for your own seller network, and Growth Partners for Aipify subscriptions — clearly separated.",
      ),
      primaryCta: str(home.primaryCta, "Explore Sales Partner"),
      secondaryCta: str(home.secondaryCta, "See Buddy Web"),
      productsTitle: str(home.productsTitle, "Products"),
      productsSubtitle: str(home.productsSubtitle, "Start with what is available today."),
      buddyWebName: str(home.buddyWebName, "Buddy Web"),
      buddyWebBody: str(
        home.buddyWebBody,
        "Website companion for visitors — free plan with a verified answer allowance.",
      ),
      buddyWebCta: str(home.buddyWebCta, "Open Buddy Web"),
      salesPartnerName: str(home.salesPartnerName, "Sales Partner"),
      salesPartnerBody: str(
        home.salesPartnerBody,
        "Build and manage your own seller network for your products — with branding, capacity, and commissions.",
      ),
      salesPartnerCta: str(home.salesPartnerCta, "Sales Partner overview"),
      growthName: str(home.growthName, "Growth Partners"),
      growthBody: str(
        home.growthBody,
        "Earn by referring Aipify subscriptions. Separate from merchant-owned Sales Partner programs.",
      ),
      growthCta: str(home.growthCta, "Growth Partners"),
      howTitle: str(home.howTitle, "How Aipify works"),
      howBody: str(
        home.howBody,
        "Install where your customers already are. Configure products you license. Keep people in control.",
      ),
      trustTitle: str(home.trustTitle, "Built for trust"),
      trustBody: str(
        home.trustBody,
        "Transparent licensing, privacy-first design, and honest availability — never invented claims.",
      ),
    },
    salesPartner: {
      eyebrow: str(sp.eyebrow, "Aipify Sales Partner"),
      title: str(sp.title, "Why sell alone when you can build your own sales team?"),
      subtitle: str(
        sp.subtitle,
        "Recruit independent sellers, ambassadors, and creators to promote your products — with your brand, your rules, and clear commissions.",
      ),
      primaryCta: str(sp.primaryCta, "Choose a Sales Partner package"),
      secondaryCta: str(sp.secondaryCta, "See how it works"),
      networkTitle: str(sp.networkTitle, "Your network. Your products."),
      networkBody: str(
        sp.networkBody,
        "Aipify helps merchants run a seller program: invite partners, approve sellers, share links, and track verified sales — without turning Aipify into a multi-level recruitment scheme.",
      ),
      benefitsTitle: str(sp.benefitsTitle, "What You Gain"),
      benefitReachTitle: str(sp.benefitReachTitle, "Wider reach"),
      benefitReach: str(sp.benefitReach, "Reach more buyers through trusted people who already talk to your market."),
      benefitBrandTitle: str(sp.benefitBrandTitle, "Your brand"),
      benefitBrand: str(sp.benefitBrand, "Keep your own brand on recruitment pages and seller materials."),
      benefitCommissionTitle: str(sp.benefitCommissionTitle, "Clear commissions"),
      benefitCommission: str(
        sp.benefitCommission,
        "Configure legitimate single-level product commissions — not recruitment fees or downline rewards.",
      ),
      benefitCentralTitle: str(sp.benefitCentralTitle, "One workspace"),
      benefitCentral: str(sp.benefitCentral, "Manage sellers, products, and results from one workspace."),
      segmentsTitle: str(sp.segmentsTitle, "Built for Three Kinds of Teams"),
      segmentEcommerceTitle: str(sp.segmentEcommerceTitle, "Online stores"),
      segmentEcommerce: str(
        sp.segmentEcommerce,
        "Expand reach with sellers on supported commerce channels.",
      ),
      segmentCreatorsTitle: str(sp.segmentCreatorsTitle, "Creators and influencers"),
      segmentCreators: str(
        sp.segmentCreators,
        "Promote products from supported stores with trackable links.",
      ),
      segmentBusinessTitle: str(sp.segmentBusinessTitle, "Businesses"),
      segmentBusiness: str(
        sp.segmentBusiness,
        "Build an ambassador or partner sales layer around your offerings.",
      ),
      heroBody: str(sp.heroBody, ""),
      tagline: str(sp.tagline, ""),
      benefitsIntro: str(sp.benefitsIntro, ""),
      featureItems: pairList(sp.featureItems),
      segmentsIntro: str(sp.segmentsIntro, ""),
      experienceAdminPoints: strList(sp.experienceAdminPoints, []),
      experienceSellerPoints: strList(sp.experienceSellerPoints, []),
      kompisHelp: str(sp.kompisHelp, ""),
      integrationsIntro: str(sp.integrationsIntro, ""),
      calculatorAnnual: str(sp.calculatorAnnual, "Turnover per year at the same activity level"),
      calculatorAfterCommission: str(
        sp.calculatorAfterCommission,
        "After commission, before other costs",
      ),
      calculatorInvalid: str(sp.calculatorInvalid, "Enter valid numbers to see the calculation example."),
      plansUnavailableNote: str(
        sp.plansUnavailableNote,
        "Not available to order right now. Contact us and we will help you with the next step.",
      ),
      seoTitle: str(sp.seoTitle, ""),
      seoDescription: str(sp.seoDescription, ""),
      howTitle: str(sp.howTitle, "How It Works"),
      howSteps: howStepList(sp.howSteps, [
        "Connect a supported store or configure supported products in Aipify.",
        "Import draft products and review them before they go live.",
        "Configure product and variant commissions.",
        "Brand and publish a recruitment page where authorized.",
        "Approve sellers within your seat allowance.",
        "Share seller-specific links and materials.",
        "Follow verified sales and review commissions.",
      ]),
      experienceTitle: str(sp.experienceTitle, "Seller and Admin Experience"),
      experienceBody: str(
        sp.experienceBody,
        "Merchants manage capacity and branding. Sellers get a clear workspace for links, materials, and results.",
      ),
      experienceAdminTitle: str(sp.experienceAdminTitle, "For your business"),
      experienceAdminBody: str(
        sp.experienceAdminBody,
        "Configure capacity, branding, products, commissions, and seller approvals in one place.",
      ),
      experienceSellerTitle: str(sp.experienceSellerTitle, "For your sellers"),
      experienceSellerBody: str(
        sp.experienceSellerBody,
        "Sellers receive their own links, materials, and results for the products you approve.",
      ),
      commissionTitle: str(sp.commissionTitle, "Commissions and attribution"),
      commissionBody: str(
        sp.commissionBody,
        "Commissions apply to verified product sales. Pending, qualified, and refunded states stay distinct. Duplicate commissions are rejected. Merchant funds remain with your payment provider.",
      ),
      emailStudioTitle: str(sp.emailStudioTitle, "Email Studio"),
      emailStudioBody: str(
        sp.emailStudioBody,
        "Prepare branded partner emails in Aipify before your team sends them.",
      ),
      kompisTitle: str(sp.kompisTitle, "Companion assistance"),
      kompisBody: str(
        sp.kompisBody,
        "Aipify Companion can explain products, capacity, and next steps using published public knowledge.",
      ),
      analyticsTitle: str(sp.analyticsTitle, "Analytics"),
      analyticsBody: str(
        sp.analyticsBody,
        "Follow program activity with clear availability when data sources are connected.",
      ),
      calculatorTitle: str(sp.calculatorTitle, "Illustrative turnover calculator"),
      calculatorSubtitle: str(
        sp.calculatorSubtitle,
        "Explore scenarios. This is not a forecast and not profit.",
      ),
      calculatorSellers: str(sp.calculatorSellers, "Sellers"),
      calculatorSales: str(sp.calculatorSales, "Sales per seller / month"),
      calculatorAov: str(sp.calculatorAov, "Average order value"),
      calculatorCommission: str(sp.calculatorCommission, "Commission % (optional)"),
      calculatorGross: str(sp.calculatorGross, "Illustrative gross turnover"),
      calculatorCommissionCost: str(sp.calculatorCommissionCost, "Illustrative commission cost"),
      calculatorDisclaimer: str(
        sp.calculatorDisclaimer,
        "Assumptions are illustrative only. Results exclude taxes, refunds, chargebacks, and unpaid commissions. No income is guaranteed.",
      ),
      calculatorExample10: str(sp.calculatorExample10, "Example: 10 sellers"),
      calculatorExample50: str(sp.calculatorExample50, "Example: 50 sellers"),
      plansTitle: str(sp.plansTitle, "Capacity Packages"),
      plansSubtitle: str(
        sp.plansSubtitle,
        "All packages include seller recruitment, personal links, commission tracking and program tools. Capacity is what changes.",
      ),
      plansBestChoice: str(sp.plansBestChoice, "Best Choice"),
      plansSellers: str(sp.plansSellers, "{count} sellers"),
      plansFeatureSame: str(
        sp.plansFeatureSame,
        "Recruit sellers, share sales links, track commissions and manage your program",
      ),
      plansFeatureCapacity: str(sp.plansFeatureCapacity, "Up to {count} active sellers"),
      plansInterestCta: str(sp.plansInterestCta, "Continue with this package"),
      plansPriceUnavailable: str(
        sp.plansPriceUnavailable,
        "The price is shown when it is published.",
      ),
      plansYearSuffix: str(sp.plansYearSuffix, "/ year"),
      plansExVatHint: str(sp.plansExVatHint, "excl. VAT"),
      salesContactCta: str(sp.salesContactCta, "Talk to sales"),
      faqTitle: str(sp.faqTitle, "Sales Partner FAQ"),
      faqs: faqList(sp.faqs),
      trustTitle: str(sp.trustTitle, "Privacy and trust"),
      trustBody: str(
        sp.trustBody,
        "Sales Partner is built so customer operational data stays with the customer organization.",
      ),
      trustPoints: Array.isArray(sp.trustPoints)
        ? (sp.trustPoints as unknown[]).map((item) => String(item)).filter(Boolean)
        : [
            "Public pages never expose private seller or customer records.",
            "Program activity follows the access rights of your organization.",
            "Privacy, terms and DPA are available from the site footer.",
            "Aipify does not invent availability, pricing or results on this page.",
          ],
      finalTitle: str(sp.finalTitle, "Ready to build your sales team?"),
      finalBody: str(
        sp.finalBody,
        "Choose the capacity that fits your team. Continue to registration — payment opens when checkout is authorized. Need help? Kompis is here for you.",
      ),
      finalCta: str(sp.finalCta, "Choose a package"),
      distinctFromGrowth:
        typeof sp.distinctFromGrowth === "string" ? sp.distinctFromGrowth.trim() : "",
      shopifyStatus: str(
        sp.shopifyStatus,
        "Shopify connection is being established. Not yet available in the Shopify App Store.",
      ),
      wooCommerceStatus: str(
        sp.wooCommerceStatus,
        "WooCommerce readiness follows verified platform support — ask us for current status.",
      ),
      integrationsTitle: str(sp.integrationsTitle, "Integrations"),
      integrationsShopifyTitle: str(sp.integrationsShopifyTitle, "Shopify"),
      integrationsWooTitle: str(sp.integrationsWooTitle, "WooCommerce"),
      illustrationBadge: str(sp.illustrationBadge, "Illustrative"),
      tiktokOmittedNote: str(sp.tiktokOmittedNote, ""),
    },
    hrefs: {
      home: withPublicLocale("/", locale),
      products: withPublicLocale("/#products", locale),
      salesPartner: withPublicLocale("/sales-partner", locale),
      howItWorks: withPublicLocale("/#how", locale),
      pricing: withPublicLocale("/sales-partner#plans", locale),
      growthPartners: withPublicLocale("/growth-partners", locale),
      buddyWeb: withPublicLocale("/kompis-web", locale),
      login: withPublicLocale("/login", locale),
      start: withPublicLocale("/start", locale),
      contact: withPublicLocale("/contact/support", locale),
    },
  };
}
