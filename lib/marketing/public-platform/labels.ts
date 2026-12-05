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
  benefitReach: string;
  benefitBrand: string;
  benefitCommission: string;
  benefitCentral: string;
  segmentsTitle: string;
  segmentEcommerce: string;
  segmentCreators: string;
  segmentBusiness: string;
  howTitle: string;
  howSteps: string[];
  experienceTitle: string;
  experienceBody: string;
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
  plansInterestCta: string;
  plansPriceUnavailable: string;
  plansExVatHint: string;
  faqTitle: string;
  faqs: Array<{ q: string; a: string }>;
  trustTitle: string;
  trustBody: string;
  finalTitle: string;
  finalBody: string;
  finalCta: string;
  distinctFromGrowth: string;
  shopifyStatus: string;
  integrationsTitle: string;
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

export function parsePublicPlatformLabels(marketing: Record<string, unknown>): PublicPlatformLabels {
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
      primaryCta: str(sp.primaryCta, "Request Sales Partner access"),
      secondaryCta: str(sp.secondaryCta, "See how it works"),
      networkTitle: str(sp.networkTitle, "Your network. Your products."),
      networkBody: str(
        sp.networkBody,
        "Aipify helps merchants run a seller program: invite partners, approve sellers, share links, and track verified sales — without turning Aipify into a multi-level recruitment scheme.",
      ),
      benefitsTitle: str(sp.benefitsTitle, "What you gain"),
      benefitReach: str(sp.benefitReach, "Reach more buyers through trusted people who already talk to your market."),
      benefitBrand: str(sp.benefitBrand, "Keep your own brand on recruitment pages and seller materials."),
      benefitCommission: str(
        sp.benefitCommission,
        "Configure legitimate single-level product commissions — not recruitment fees or downline rewards.",
      ),
      benefitCentral: str(sp.benefitCentral, "Manage sellers, products, and results from one workspace."),
      segmentsTitle: str(sp.segmentsTitle, "Built for three kinds of teams"),
      segmentEcommerce: str(
        sp.segmentEcommerce,
        "E-commerce — expand reach with affiliate-style sellers on supported commerce channels.",
      ),
      segmentCreators: str(
        sp.segmentCreators,
        "Creators and influencers — promote products from supported stores with trackable links.",
      ),
      segmentBusiness: str(
        sp.segmentBusiness,
        "Businesses — build an ambassador or partner sales layer around your offerings.",
      ),
      howTitle: str(sp.howTitle, "How it works"),
      howSteps: strList(sp.howSteps, [
        "Connect a supported store or configure products in Aipify.",
        "Set products, capacity, and commission rules.",
        "Recruit and approve sellers.",
        "Share branded links and materials.",
        "Track verified sales and settle commissions honestly.",
      ]),
      experienceTitle: str(sp.experienceTitle, "Seller and admin experience"),
      experienceBody: str(
        sp.experienceBody,
        "Merchants manage capacity and branding in APP. Sellers get a clear workspace for links, materials, and results — without APP admin privileges.",
      ),
      commissionTitle: str(sp.commissionTitle, "Commissions and attribution"),
      commissionBody: str(
        sp.commissionBody,
        "Commissions apply to verified product sales. Pending, qualified, and refunded states stay distinct. Duplicate commissions are rejected. Merchant funds remain with your payment provider.",
      ),
      emailStudioTitle: str(sp.emailStudioTitle, "Email Studio"),
      emailStudioBody: str(
        sp.emailStudioBody,
        "Prepare branded partner emails in APP. Sending stays gated until authorized — drafts never pretend a message was delivered.",
      ),
      kompisTitle: str(sp.kompisTitle, "Companion assistance"),
      kompisBody: str(
        sp.kompisBody,
        "Aipify Companion can explain products, capacity, and next steps using published public knowledge — never private tenant data.",
      ),
      analyticsTitle: str(sp.analyticsTitle, "Analytics"),
      analyticsBody: str(
        sp.analyticsBody,
        "Follow program activity with honest empty and unavailable states when sources are not live.",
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
      plansTitle: str(sp.plansTitle, "Capacity packages"),
      plansSubtitle: str(
        sp.plansSubtitle,
        "Same product capabilities — seller capacity differs. Live checkout opens when payment gates are confirmed.",
      ),
      plansBestChoice: str(sp.plansBestChoice, "Best choice"),
      plansSellers: str(sp.plansSellers, "{count} sellers"),
      plansInterestCta: str(sp.plansInterestCta, "Request this package"),
      plansPriceUnavailable: str(
        sp.plansPriceUnavailable,
        "Purchase price publishes when checkout is available. Reference capacity is shown now.",
      ),
      plansExVatHint: str(sp.plansExVatHint, "Reference monthly amount excl. VAT (when published)"),
      faqTitle: str(sp.faqTitle, "Sales Partner FAQ"),
      faqs: faqList(sp.faqs),
      trustTitle: str(sp.trustTitle, "Privacy and trust"),
      trustBody: str(
        sp.trustBody,
        "Customer data stays with the customer. Public pages never expose private tenant records. Review privacy, terms, and DPA from the footer.",
      ),
      finalTitle: str(sp.finalTitle, "Ready to build your sales team?"),
      finalBody: str(
        sp.finalBody,
        "Tell us which capacity package fits. We will confirm availability without inventing checkout.",
      ),
      finalCta: str(sp.finalCta, "Contact Aipify"),
      distinctFromGrowth: str(
        sp.distinctFromGrowth,
        "Sales Partner is a merchant-owned seller program. Growth Partners earn by referring Aipify subscriptions — a separate program.",
      ),
      shopifyStatus: str(
        sp.shopifyStatus,
        "Shopify: public app draft established; App Store review is pending. Not labeled approved or live.",
      ),
      integrationsTitle: str(sp.integrationsTitle, "Integrations"),
      illustrationBadge: str(sp.illustrationBadge, "Illustrative"),
      tiktokOmittedNote: str(
        sp.tiktokOmittedNote,
        "TikTok Shop is an internal future idea only and is not claimed as available here.",
      ),
    },
    hrefs: {
      home: "/",
      products: "/#products",
      salesPartner: "/sales-partner",
      howItWorks: "/#how",
      pricing: "/sales-partner#plans",
      growthPartners: "/growth-partners",
      buddyWeb: "/kompis-web",
      login: "/login",
      start: "/start",
      contact: "/contact/support",
    },
  };
}
