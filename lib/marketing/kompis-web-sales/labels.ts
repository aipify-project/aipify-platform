import type { MarketingDictionary } from "@/lib/marketing/get-marketing-context";
import { getSection } from "@/lib/marketing/parse-marketing";
import { formatKompisWebQuotaFigure } from "./plan-cta";
import { getKompisWebSalesPlanTruth } from "./plans-from-catalog";

export type KompisWebSalesLabels = {
  meta: { title: string; description: string };
  nav: {
    product: string;
    salesPartner: string;
    how: string;
    pricing: string;
    faq: string;
    login: string;
    startFree: string;
    becomeSeller: string;
    language: string;
    languageMenu: string;
    languageSwitchFailed: string;
  };
  moreProducts: {
    title: string;
    subtitle: string;
    salesPartnerTitle: string;
    salesPartnerBody: string;
    salesPartnerCta: string;
    sellerTitle: string;
    sellerBody: string;
    sellerCta: string;
  };
  hero: {
    eyebrow: string;
    titleBefore: string;
    titleHighlight: string;
    subtitle: string;
    benefit: string;
    primaryCta: string;
    secondaryCta: string;
    contactCta: string;
    trustNoCard: string;
    trustSetup: string;
    trustFreeQuota: string;
    mascotAlt: string;
  };
  signupCard: {
    title: string;
    emailLabel: string;
    emailPlaceholder: string;
    websiteLabel: string;
    websitePlaceholder: string;
    websiteOptional: string;
    companyLabel: string;
    companyPlaceholder: string;
    languageLabel: string;
    submit: string;
    continueHint: string;
    loginPrompt: string;
    errorRequired: string;
    errorEmail: string;
    errorWebsite: string;
  };
  growthPartners: {
    title: string;
    body: string;
    commissionNote: string;
    cta: string;
    /** Distinct secondary action — never duplicate the primary “Become a seller” label. */
    learnMore: string;
    /** Separate Aipify Group AS Certified Sales Partner recruitment — not Growth Partners. */
    certifiedPartnerCta: string;
    certifiedPartnerNote: string;
  };
  benefits: {
    title: string;
    items: Array<{ title: string; body: string }>;
  };
  how: {
    title: string;
    intro: string;
    steps: Array<{ title: string; body: string }>;
  };
  demo: {
    title: string;
    subtitle: string;
    illustrationBadge: string;
    widgetTitle: string;
    widgetStatus: string;
    widgetVisitor: string;
    widgetReply: string;
    controlTitle: string;
    controlBody: string;
    controlItems: string[];
  };
  pricing: {
    title: string;
    subtitle: string;
    asideTitle: string;
    asideBody: string;
    plannedNote: string;
    free: {
      badge: string;
      name: string;
      quota: string;
      quotaFigure: string;
      quotaUnit: string;
      noCardPill: string;
      price: string;
      features: string[];
      cta: string;
    };
      paid: {
        name: string;
        badge: string;
        tagline: string;
        quota: string;
        quotaFigure: string;
        quotaUnit: string;
        priceMonthly: string;
        priceAnnual: string;
        priceNote: string;
        features: string[];
        cta: string;
        checkoutUnavailable: string;
      };
      pro: {
        name: string;
        tagline: string;
      quota: string;
      quotaFigure: string;
      quotaUnit: string;
      priceMonthly: string;
      priceAnnual: string;
      priceNote: string;
      features: string[];
      cta: string;
      checkoutUnavailable: string;
    };
  };
  faq: {
    title: string;
    items: Array<{ question: string; answer: string }>;
  };
  finalCta: {
    title: string;
    subtitle: string;
    primary: string;
    secondary: string;
  };
  footer: {
    product: string;
    how: string;
    pricing: string;
    faq: string;
    privacy: string;
    terms: string;
    cookies: string;
    subscriptionPolicy: string;
    dpa: string;
    contact: string;
    becomeSeller: string;
    home: string;
    tagline: string;
  };
  start: {
    metaTitle: string;
    metaDescription: string;
    backHome: string;
    selectedPlanFree: string;
    selectedPlanStandard: string;
    selectedPlanPro: string;
    collectTitle: string;
    collectSubtitle: string;
    accountTitle: string;
    accountSubtitle: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    passwordLabel: string;
    confirmPasswordLabel: string;
    termsLabel: string;
    continue: string;
    createAccount: string;
    back: string;
    successTitle: string;
    successBody: string;
    loginCta: string;
    continueCta: string;
    helpHint: string;
    homeCta: string;
    errorRequired: string;
    errorEmail: string;
    errorWebsite: string;
    errorPasswordShort: string;
    errorPasswordMismatch: string;
    errorTerms: string;
    errorGeneric: string;
    errorExists: string;
    errorRateLimit: string;
  };
  hrefs: {
    start: string;
    login: string;
    privacy: string;
    terms: string;
    cookies: string;
    subscription: string;
    dpa: string;
    contact: string;
    contactMailto: "mailto:hello@aipify.ai";
    growthPartners: string;
    becomeSeller: string;
    certifiedSalesPartner: string;
    salesPartner: string;
    faq: string;
    home: string;
    aipify: "https://aipify.ai";
  };
};

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function interpolateQuota(value: string, quota: string): string {
  return value.replaceAll("{quota}", quota);
}

function asPairs(
  value: unknown,
): Array<{ title: string; body: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      const title = asString(row.title);
      const body = asString(row.body);
      if (!title || !body) return null;
      return { title, body };
    })
    .filter((row): row is { title: string; body: string } => Boolean(row));
}

function asFaq(value: unknown): Array<{ question: string; answer: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      const question = asString(row.question);
      const answer = asString(row.answer);
      if (!question || !answer) return null;
      return { question, answer };
    })
    .filter((row): row is { question: string; answer: string } => Boolean(row));
}

function withPublicLocale(path: string, locale: string): string {
  const hashIndex = path.indexOf("#");
  const hash = hashIndex >= 0 ? path.slice(hashIndex) : "";
  const base = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}lang=${encodeURIComponent(locale)}${hash}`;
}

export function parseKompisWebSalesLabels(
  marketing: MarketingDictionary,
  locale = "en",
): KompisWebSalesLabels {
  const truth = getKompisWebSalesPlanTruth();
  const paidFigure = formatKompisWebQuotaFigure(truth.paidAnswerQuota, locale);
  const proFigure = formatKompisWebQuotaFigure(truth.proAnswerQuota, locale);
  const raw = getSection<Record<string, unknown>>(marketing, "kompisWebSales");
  const nav = (raw.nav ?? {}) as Record<string, unknown>;
  const moreProducts = (raw.moreProducts ?? {}) as Record<string, unknown>;
  const hero = (raw.hero ?? {}) as Record<string, unknown>;
  const growthPartners = (raw.growthPartners ?? {}) as Record<string, unknown>;
  const signupCard = (raw.signupCard ?? {}) as Record<string, unknown>;
  const benefits = (raw.benefits ?? {}) as Record<string, unknown>;
  const how = (raw.how ?? {}) as Record<string, unknown>;
  const demo = (raw.demo ?? {}) as Record<string, unknown>;
  const pricing = (raw.pricing ?? {}) as Record<string, unknown>;
  const free = (pricing.free ?? {}) as Record<string, unknown>;
  const paid = (pricing.paid ?? {}) as Record<string, unknown>;
  const pro = (pricing.pro ?? {}) as Record<string, unknown>;
  const faq = (raw.faq ?? {}) as Record<string, unknown>;
  const finalCta = (raw.finalCta ?? {}) as Record<string, unknown>;
  const footer = (raw.footer ?? {}) as Record<string, unknown>;
  const meta = (raw.meta ?? {}) as Record<string, unknown>;
  const start = (raw.start ?? {}) as Record<string, unknown>;

  const benefitItems = asPairs(benefits.items);
  const howSteps = asPairs(how.steps);
  const faqItems = asFaq(faq.items);

  if (benefitItems.length !== 5) {
    throw new Error(`kompisWebSales.benefits.items must be exactly 5 (got ${benefitItems.length})`);
  }
  if (howSteps.length !== 4) {
    throw new Error(`kompisWebSales.how.steps must be exactly 4 (got ${howSteps.length})`);
  }
  if (faqItems.length < 5) {
    throw new Error(`kompisWebSales.faq.items must include at least 5 entries`);
  }

  return {
    meta: {
      title: asString(meta.title, "Aipify works for you | Buddy Web"),
      description: asString(
        meta.description,
        "Buddy Web answers visitor questions from approved content on your website. Start with 150 free answers — no credit card. Part of Aipify.",
      ),
    },
    nav: {
      product: asString(nav.product, "Product"),
      salesPartner: asString(nav.salesPartner, "Sales Partner"),
      how: asString(nav.how, "How it works"),
      pricing: asString(nav.pricing, "Pricing"),
      faq: asString(nav.faq, "FAQ"),
      login: asString(nav.login, "Login"),
      startFree: asString(nav.startFree, "Start free"),
      becomeSeller: asString(nav.becomeSeller, "Become an Aipify seller"),
      language: asString(nav.language, "Language"),
      languageMenu: asString(nav.languageMenu, "Choose language"),
      languageSwitchFailed: asString(nav.languageSwitchFailed, "Language switch failed. Please try again."),
    },
    moreProducts: {
      title: asString(moreProducts.title, "Also available from Aipify"),
      subtitle: asString(
        moreProducts.subtitle,
        "Discover solutions that help your business with sales, customers, and everyday work.",
      ),
      salesPartnerTitle: asString(moreProducts.salesPartnerTitle, "Sales Partner"),
      salesPartnerBody: asString(
        moreProducts.salesPartnerBody,
        "Sales Partner helps merchants build their own seller network for their products — separate from the Aipify Seller Program.",
      ),
      salesPartnerCta: asString(moreProducts.salesPartnerCta, "Explore Sales Partner"),
      sellerTitle: asString(moreProducts.sellerTitle, "Become an Aipify Seller"),
      sellerBody: asString(
        moreProducts.sellerBody,
        "Apply free to represent approved Aipify products and earn commission on qualifying sales.",
      ),
      sellerCta: asString(moreProducts.sellerCta, "Apply to become a seller"),
    },
    hero: {
      eyebrow: asString(hero.eyebrow, "Aipify Buddy Web"),
      titleBefore: asString(hero.titleBefore, "Aipify — the AI helper for your"),
      titleHighlight: asString(hero.titleHighlight, "website visitors"),
      subtitle: asString(
        hero.subtitle,
        "Buddy Web answers questions, guides visitors, and makes approved content on your website easier to find.",
      ),
      benefit: asString(
        hero.benefit,
        "Give customers better service and free up time for what matters in your business.",
      ),
      primaryCta: asString(hero.primaryCta, "Start free"),
      secondaryCta: asString(hero.secondaryCta, "See how it works"),
      contactCta: asString(hero.contactCta, "Contact us"),
      trustNoCard: asString(hero.trustNoCard, "No credit card required"),
      trustSetup: asString(hero.trustSetup, "Connect your website when you are ready"),
      trustFreeQuota: interpolateQuota(
        asString(hero.trustFreeQuota, `${truth.freeAnswerQuota} free answers in total per website`),
        String(truth.freeAnswerQuota),
      ),
      mascotAlt: asString(hero.mascotAlt, "Aipify Buddy mascot"),
    },
    signupCard: {
      title: asString(signupCard.title, "Create your free account"),
      emailLabel: asString(signupCard.emailLabel, "Work email"),
      emailPlaceholder: asString(signupCard.emailPlaceholder, "you@company.com"),
      websiteLabel: asString(signupCard.websiteLabel, "Website URL"),
      websitePlaceholder: asString(signupCard.websitePlaceholder, "https://"),
      websiteOptional: asString(signupCard.websiteOptional, "optional"),
      companyLabel: asString(signupCard.companyLabel, "Company name"),
      companyPlaceholder: asString(signupCard.companyPlaceholder, "Your company"),
      languageLabel: asString(signupCard.languageLabel, "Language"),
      submit: asString(signupCard.submit, "Create free account"),
      continueHint: asString(
        signupCard.continueHint,
        "Continues to Aipify account registration with the details you entered. No card is required for the free answer allowance.",
      ),
      loginPrompt: asString(signupCard.loginPrompt, "Already have an account? Sign in."),
      errorRequired: asString(signupCard.errorRequired, "Please fill in all required fields."),
      errorEmail: asString(signupCard.errorEmail, "Enter a valid work email."),
      errorWebsite: asString(
        signupCard.errorWebsite,
        "Enter a valid website address (for example example.com).",
      ),
    },
    growthPartners: {
      title: asString(growthPartners.title, "Aipify Growth Partners"),
      body: asString(
        growthPartners.body,
        "Independent partners can apply, complete training and certification, share approved sales links, and earn commission on qualified paid product sales — never on free plans.",
      ),
      commissionNote: asString(
        growthPartners.commissionNote,
        "Commission is product-specific and paid only after qualifying confirmed payments. It is not guaranteed income, employment, or lifetime recurring payout.",
      ),
      cta: asString(growthPartners.cta, "Become an Aipify Seller"),
      learnMore: asString(growthPartners.learnMore, "Learn about the Seller Program"),
      certifiedPartnerCta: asString(growthPartners.certifiedPartnerCta, ""),
      certifiedPartnerNote: asString(growthPartners.certifiedPartnerNote, ""),
    },
    benefits: {
      title: asString(benefits.title, "Why website owners choose Buddy Web"),
      items: benefitItems,
    },
    how: {
      title: asString(how.title, "From your content to helpful conversations"),
      intro: asString(
        how.intro,
        "Connect your site, let visitors ask, stay in control, and reduce repetitive support — in four clear steps.",
      ),
      steps: howSteps,
    },
    demo: {
      title: asString(demo.title, "See Buddy Web in context"),
      subtitle: asString(demo.subtitle),
      illustrationBadge: asString(
        demo.illustrationBadge,
        "Illustration — not a live Production ask",
      ),
      widgetTitle: asString(demo.widgetTitle, "The helper on your website"),
      widgetStatus: asString(demo.widgetStatus, "Online"),
      widgetVisitor: asString(demo.widgetVisitor),
      widgetReply: asString(demo.widgetReply),
      controlTitle: asString(demo.controlTitle, "Your control center"),
      controlBody: asString(demo.controlBody),
      controlItems: asStringList(demo.controlItems),
    },
    pricing: {
      title: asString(pricing.title, "Start free. Upgrade when you need more answers."),
      subtitle: asString(
        pricing.subtitle,
        "Three Buddy Web packages for website owners. Free starts without a card. Standard and Pro add monthly answer capacity.",
      ),
      asideTitle: asString(pricing.asideTitle, "Simple packages for website owners"),
      asideBody: asString(
        pricing.asideBody,
        "Begin with a free lifetime answer allowance. Choose Standard or Pro when your site needs renewing monthly capacity.",
      ),
      plannedNote: asString(
        pricing.plannedNote,
        "Purchase for Standard and Pro opens soon. You can create your workspace now with the package preselected.",
      ),
      free: {
        badge: asString(free.badge, "No card required"),
        name: asString(free.name, "Free"),
        quota: interpolateQuota(
          asString(free.quota, `${truth.freeAnswerQuota} answers total`),
          String(truth.freeAnswerQuota),
        ),
        quotaFigure: asString(free.quotaFigure, String(truth.freeAnswerQuota)),
        quotaUnit: asString(free.quotaUnit, "free answers · lifetime per website"),
        noCardPill: asString(free.noCardPill, "No credit card required"),
        price: asString(free.price, "NOK 0 · lifetime total per website"),
        features: asStringList(free.features).map((item) =>
          interpolateQuota(item, String(truth.freeAnswerQuota)),
        ),
        cta: asString(free.cta, "Start free"),
      },
      paid: {
        name: asString(paid.name, "Standard"),
        badge: asString(paid.badge, "Best Place to Start"),
        tagline: asString(paid.tagline, "For growing websites"),
        quota: interpolateQuota(
          asString(paid.quota, `${paidFigure} answers per month`),
          paidFigure,
        ),
        quotaFigure: asString(paid.quotaFigure, paidFigure),
        quotaUnit: asString(paid.quotaUnit, "answers per month"),
        priceMonthly: asString(
          paid.priceMonthly,
          `NOK ${truth.paidMonthlyDisplay} / month`,
        )
          .replace("{amount}", truth.paidMonthlyDisplay)
          .replace("{currency}", truth.paidCurrency),
        priceAnnual: asString(
          paid.priceAnnual,
          `NOK ${truth.paidAnnualDisplay} / year`,
        )
          .replace("{amount}", truth.paidAnnualDisplay)
          .replace("{currency}", truth.paidCurrency),
        priceNote: asString(paid.priceNote, "excl. VAT"),
        features: asStringList(paid.features).map((item) => interpolateQuota(item, paidFigure)),
        cta: asString(paid.cta, "Continue with Standard"),
        checkoutUnavailable: asString(
          paid.checkoutUnavailable,
          "Create your workspace with Standard selected. Payment opens in the next step when checkout is available.",
        ),
      },
      pro: {
        name: asString(pro.name, "Pro"),
        tagline: asString(pro.tagline, "For high-traffic websites"),
        quota: interpolateQuota(
          asString(pro.quota, `${proFigure} answers per month`),
          proFigure,
        ),
        quotaFigure: asString(pro.quotaFigure, proFigure),
        quotaUnit: asString(pro.quotaUnit, "answers per month"),
        priceMonthly: asString(
          pro.priceMonthly,
          `NOK ${truth.proMonthlyDisplay} / month`,
        )
          .replace("{amount}", truth.proMonthlyDisplay)
          .replace("{currency}", truth.paidCurrency),
        priceAnnual: asString(
          pro.priceAnnual,
          `NOK ${truth.proAnnualDisplay} / year`,
        )
          .replace("{amount}", truth.proAnnualDisplay)
          .replace("{currency}", truth.paidCurrency),
        priceNote: asString(pro.priceNote, "excl. VAT"),
        features: (() => {
          const listed = asStringList(pro.features).map((item) => interpolateQuota(item, proFigure));
          if (listed.length > 0) return listed;
          return [
            `${proFigure} renewing answers per month per website license`,
            "Same Buddy Web product — highest listed monthly capacity",
            "Create your workspace now with Pro preselected",
          ];
        })(),
        cta: asString(pro.cta, "Continue with Pro"),
        checkoutUnavailable: asString(
          pro.checkoutUnavailable,
          "Create your workspace with Pro selected. Payment opens in the next step when checkout is available.",
        ),
      },
    },
    faq: {
      title: asString(faq.title, "Questions website owners ask"),
      items: faqItems,
    },
    finalCta: {
      title: asString(finalCta.title, "Give your website a helpful Aipify colleague"),
      subtitle: interpolateQuota(asString(finalCta.subtitle), String(truth.freeAnswerQuota)),
      primary: asString(finalCta.primary, "Start free"),
      secondary: asString(finalCta.secondary, "Questions? Contact us"),
    },
    footer: {
      product: asString(footer.product, "Product"),
      how: asString(footer.how, "How it works"),
      pricing: asString(footer.pricing, "Pricing"),
      faq: asString(footer.faq, "FAQ"),
      privacy: asString(footer.privacy, "Privacy"),
      terms: asString(footer.terms, "Terms"),
      cookies: asString(footer.cookies, "Cookies"),
      subscriptionPolicy: asString(footer.subscriptionPolicy, "Subscription"),
      dpa: asString(footer.dpa, "DPA"),
      contact: asString(footer.contact, "Contact"),
      becomeSeller: asString(footer.becomeSeller, "Become an Aipify Seller"),
      home: asString(footer.home, "Aipify home"),
      tagline: asString(footer.tagline, "Aipify works for you"),
    },
    start: {
      metaTitle: asString(start.metaTitle, "Start free | Buddy Web"),
      metaDescription: asString(
        start.metaDescription,
        "Create your free Buddy Web account with work email, website, company, and language.",
      ),
      backHome: asString(start.backHome, "Back to Buddy Web"),
      selectedPlanFree: asString(start.selectedPlanFree, "Selected package: Free"),
      selectedPlanStandard: asString(
        start.selectedPlanStandard,
        "Selected package: Standard — continue to create your workspace",
      ),
      selectedPlanPro: asString(
        start.selectedPlanPro,
        "Selected package: Pro — continue to create your workspace",
      ),
      collectTitle: asString(start.collectTitle, "Create your free account"),
      collectSubtitle: asString(start.collectSubtitle, "Four details to begin. No credit card required."),
      accountTitle: asString(start.accountTitle, "Secure your account"),
      accountSubtitle: asString(
        start.accountSubtitle,
        "Set a password to finish signup. You can connect your website after email confirmation.",
      ),
      fullNameLabel: asString(start.fullNameLabel, "Your name"),
      fullNamePlaceholder: asString(start.fullNamePlaceholder, "Full name"),
      passwordLabel: asString(start.passwordLabel, "Password"),
      confirmPasswordLabel: asString(start.confirmPasswordLabel, "Confirm password"),
      termsLabel: asString(start.termsLabel, "I accept the Terms and Privacy Policy"),
      continue: asString(start.continue, "Continue"),
      createAccount: asString(start.createAccount, "Create free account"),
      back: asString(start.back, "Back"),
      successTitle: asString(start.successTitle, "Check your email"),
      successBody: asString(
        start.successBody,
        "We sent a confirmation link to {email}. After confirming, sign in to continue with Buddy Web.",
      ),
      loginCta: asString(start.loginCta, "Go to login"),
      continueCta: asString(start.continueCta, "Continue to your account"),
      helpHint: asString(
        start.helpHint,
        "Buddy can help you with the next step after you sign in.",
      ),
      homeCta: asString(start.homeCta, "Back to home"),
      errorRequired: asString(start.errorRequired, "Please fill in all required fields."),
      errorEmail: asString(start.errorEmail, "Enter a valid work email."),
      errorWebsite: asString(
        start.errorWebsite,
        "Enter a valid website address (for example example.com).",
      ),
      errorPasswordShort: asString(start.errorPasswordShort, "Password must be at least 8 characters."),
      errorPasswordMismatch: asString(start.errorPasswordMismatch, "Passwords do not match."),
      errorTerms: asString(start.errorTerms, "Accept Terms and Privacy to continue."),
      errorGeneric: asString(start.errorGeneric, "Something went wrong. Please try again."),
      errorExists: asString(start.errorExists, "An account with this email already exists. Sign in instead."),
      errorRateLimit: asString(start.errorRateLimit, "Too many attempts. Please wait and try again."),
    },
    hrefs: {
      start: withPublicLocale("/start", locale),
      login: withPublicLocale("/login", locale),
      privacy: withPublicLocale("/privacy", locale),
      terms: withPublicLocale("/terms", locale),
      cookies: withPublicLocale("/cookies", locale),
      subscription: withPublicLocale("/subscription-refund", locale),
      dpa: withPublicLocale("/dpa", locale),
      contact: withPublicLocale("/contact/support", locale),
      contactMailto: "mailto:hello@aipify.ai",
      growthPartners: withPublicLocale("/growth-partners", locale),
      becomeSeller: withPublicLocale("/growth-partners#apply", locale),
      certifiedSalesPartner: withPublicLocale("/certified-sales-partner", locale),
      salesPartner: withPublicLocale("/sales-partner", locale),
      faq: withPublicLocale("/#faq", locale),
      home: withPublicLocale("/", locale),
      aipify: "https://aipify.ai",
    },
  };
}
