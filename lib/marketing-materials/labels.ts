import type { Translator } from "@/lib/i18n/translate";
import {
  MARKETING_MATERIALS_PLATFORM_TABS,
  MARKETING_MATERIALS_SELLER_TABS,
  type MarketingMaterialType,
  type MarketingMaterialsPlatformTab,
  type MarketingMaterialsSellerTab,
} from "./constants";

export type MarketingMaterialsLabels = {
  platformTitle: string;
  platformSubtitle: string;
  sellerTitle: string;
  sellerSubtitle: string;
  platformTabs: Record<MarketingMaterialsPlatformTab, string>;
  sellerTabs: Record<MarketingMaterialsSellerTab, string>;
  counts: {
    banners: string;
    links: string;
    files: string;
    emails: string;
    available: string;
    active: string;
    total: string;
  };
  types: Record<MarketingMaterialType, string>;
  actions: {
    download: string;
    copyLink: string;
    copyText: string;
    open: string;
    favorite: string;
    unfavorite: string;
    preview: string;
    useTemplate: string;
    saveDraft: string;
    publish: string;
    withdraw: string;
    upload: string;
    createPack: string;
    selectFiles: string;
    createLink: string;
    createEmail: string;
    retry: string;
  };
  filters: {
    product: string;
    language: string;
    format: string;
    category: string;
    allProducts: string;
    allLanguages: string;
    allFormats: string;
    favoritesOnly: string;
    search: string;
  };
  empty: {
    title: string;
    body: string;
    sellerBody: string;
  };
  gates: {
    writesOffTitle: string;
    writesOffBody: string;
    storageOffTitle: string;
    storageOffBody: string;
    backendOffTitle: string;
    backendOffBody: string;
  };
  help: {
    approvedTitle: string;
    approvedBody: string;
    howTitle: string;
    howSteps: string[];
    tipsTitle: string;
    tips: string[];
    recentTitle: string;
  };
  status: {
    draft: string;
    approved: string;
    published: string;
    withdrawn: string;
  };
  featured: string;
  unavailable: string;
  unknownProduct?: string;
  premium: {
    eyebrow: string;
    selectProduct: string;
    moreLanguages: string;
    availableFormats: string;
    shareBannerTitle: string;
    personalSalesLink: string;
    htmlCodeReady: string;
    referralInserted: string;
    copyHtml: string;
    downloadBanner: string;
    embedDisabledTitle: string;
    embedDisabledBody: string;
    copied: string;
    dimensionMismatch: string;
    languageNeutral: string;
    preferredLanguageMissing: string;
    designSuggestions: string;
    linkOnlyHtmlHint: string;
  };
  formats: {
    webRecommended: string;
    squareSocial: string;
    portraitFeed: string;
    storiesReels: string;
    widescreenPresentation: string;
    wideHeader: string;
    leaderboard: string;
    mediumRectangle: string;
    halfPage: string;
    custom: string;
  };
  fields: {
    title: string;
    description: string;
    product: string;
    category: string;
    audience: string;
    language: string;
    url: string;
    subject: string;
    content: string;
    materialKey: string;
  };
  settings: {
    publishing: string;
    fileUpload: string;
    publicEmbed: string;
    enterprisePrograms: string;
    signedUrlLifetime: string;
    maxUploadSize: string;
    materialLanguages: string;
    privateStorage: string;
    on: string;
    off: string;
  };
};

const NS = "platform.marketingMaterials";

function tabMap<T extends string>(
  t: Translator,
  prefix: string,
  tabs: readonly T[],
): Record<T, string> {
  const out = {} as Record<T, string>;
  for (const tab of tabs) {
    out[tab] = t(`${NS}.${prefix}.${tab}`);
  }
  return out;
}

export function buildMarketingMaterialsLabels(t: Translator): MarketingMaterialsLabels {
  return {
    platformTitle: t(`${NS}.platform.title`),
    platformSubtitle: t(`${NS}.platform.subtitle`),
    sellerTitle: t(`${NS}.seller.title`),
    sellerSubtitle: t(`${NS}.seller.subtitle`),
    platformTabs: tabMap(t, "platformTabs", MARKETING_MATERIALS_PLATFORM_TABS),
    sellerTabs: tabMap(t, "sellerTabs", MARKETING_MATERIALS_SELLER_TABS),
    counts: {
      banners: t(`${NS}.counts.banners`),
      links: t(`${NS}.counts.links`),
      files: t(`${NS}.counts.files`),
      emails: t(`${NS}.counts.emails`),
      available: t(`${NS}.counts.available`),
      active: t(`${NS}.counts.active`),
      total: t(`${NS}.counts.total`),
    },
    types: {
      banner: t(`${NS}.types.banner`),
      link: t(`${NS}.types.link`),
      file: t(`${NS}.types.file`),
      email: t(`${NS}.types.email`),
    },
    actions: {
      download: t(`${NS}.actions.download`),
      copyLink: t(`${NS}.actions.copyLink`),
      copyText: t(`${NS}.actions.copyText`),
      open: t(`${NS}.actions.open`),
      favorite: t(`${NS}.actions.favorite`),
      unfavorite: t(`${NS}.actions.unfavorite`),
      preview: t(`${NS}.actions.preview`),
      useTemplate: t(`${NS}.actions.useTemplate`),
      saveDraft: t(`${NS}.actions.saveDraft`),
      publish: t(`${NS}.actions.publish`),
      withdraw: t(`${NS}.actions.withdraw`),
      upload: t(`${NS}.actions.upload`),
      createPack: t(`${NS}.actions.createPack`),
      selectFiles: t(`${NS}.actions.selectFiles`),
      createLink: t(`${NS}.actions.createLink`),
      createEmail: t(`${NS}.actions.createEmail`),
      retry: t(`${NS}.actions.retry`),
    },
    filters: {
      product: t(`${NS}.filters.product`),
      language: t(`${NS}.filters.language`),
      format: t(`${NS}.filters.format`),
      category: t(`${NS}.filters.category`),
      allProducts: t(`${NS}.filters.allProducts`),
      allLanguages: t(`${NS}.filters.allLanguages`),
      allFormats: t(`${NS}.filters.allFormats`),
      favoritesOnly: t(`${NS}.filters.favoritesOnly`),
      search: t(`${NS}.filters.search`),
    },
    empty: {
      title: t(`${NS}.empty.title`),
      body: t(`${NS}.empty.body`),
      sellerBody: t(`${NS}.empty.sellerBody`),
    },
    gates: {
      writesOffTitle: t(`${NS}.gates.writesOffTitle`),
      writesOffBody: t(`${NS}.gates.writesOffBody`),
      storageOffTitle: t(`${NS}.gates.storageOffTitle`),
      storageOffBody: t(`${NS}.gates.storageOffBody`),
      backendOffTitle: t(`${NS}.gates.backendOffTitle`),
      backendOffBody: t(`${NS}.gates.backendOffBody`),
    },
    help: {
      approvedTitle: t(`${NS}.help.approvedTitle`),
      approvedBody: t(`${NS}.help.approvedBody`),
      howTitle: t(`${NS}.help.howTitle`),
      howSteps: [
        t(`${NS}.help.howStep1`),
        t(`${NS}.help.howStep2`),
        t(`${NS}.help.howStep3`),
      ],
      tipsTitle: t(`${NS}.help.tipsTitle`),
      tips: [t(`${NS}.help.tip1`), t(`${NS}.help.tip2`), t(`${NS}.help.tip3`)],
      recentTitle: t(`${NS}.help.recentTitle`),
    },
    status: {
      draft: t(`${NS}.status.draft`),
      approved: t(`${NS}.status.approved`),
      published: t(`${NS}.status.published`),
      withdrawn: t(`${NS}.status.withdrawn`),
    },
    featured: t(`${NS}.featured`),
    unavailable: t(`${NS}.unavailable`),
    premium: {
      eyebrow: t(`${NS}.premium.eyebrow`),
      selectProduct: t(`${NS}.premium.selectProduct`),
      moreLanguages: t(`${NS}.premium.moreLanguages`),
      availableFormats: t(`${NS}.premium.availableFormats`),
      shareBannerTitle: t(`${NS}.premium.shareBannerTitle`),
      personalSalesLink: t(`${NS}.premium.personalSalesLink`),
      htmlCodeReady: t(`${NS}.premium.htmlCodeReady`),
      referralInserted: t(`${NS}.premium.referralInserted`),
      copyHtml: t(`${NS}.premium.copyHtml`),
      downloadBanner: t(`${NS}.premium.downloadBanner`),
      embedDisabledTitle: t(`${NS}.premium.embedDisabledTitle`),
      embedDisabledBody: t(`${NS}.premium.embedDisabledBody`),
      copied: t(`${NS}.premium.copied`),
      dimensionMismatch: t(`${NS}.premium.dimensionMismatch`),
      languageNeutral: t(`${NS}.premium.languageNeutral`),
      preferredLanguageMissing: t(`${NS}.premium.preferredLanguageMissing`),
      designSuggestions: t(`${NS}.premium.designSuggestions`),
      linkOnlyHtmlHint: t(`${NS}.premium.linkOnlyHtmlHint`),
    },
    formats: {
      webRecommended: t(`${NS}.formats.webRecommended`),
      squareSocial: t(`${NS}.formats.squareSocial`),
      portraitFeed: t(`${NS}.formats.portraitFeed`),
      storiesReels: t(`${NS}.formats.storiesReels`),
      widescreenPresentation: t(`${NS}.formats.widescreenPresentation`),
      wideHeader: t(`${NS}.formats.wideHeader`),
      leaderboard: t(`${NS}.formats.leaderboard`),
      mediumRectangle: t(`${NS}.formats.mediumRectangle`),
      halfPage: t(`${NS}.formats.halfPage`),
      custom: t(`${NS}.formats.custom`),
    },
    fields: {
      title: t(`${NS}.fields.title`),
      description: t(`${NS}.fields.description`),
      product: t(`${NS}.fields.product`),
      category: t(`${NS}.fields.category`),
      audience: t(`${NS}.fields.audience`),
      language: t(`${NS}.fields.language`),
      url: t(`${NS}.fields.url`),
      subject: t(`${NS}.fields.subject`),
      content: t(`${NS}.fields.content`),
      materialKey: t(`${NS}.fields.materialKey`),
    },
    settings: {
      publishing: t(`${NS}.settings.publishing`),
      fileUpload: t(`${NS}.settings.fileUpload`),
      publicEmbed: t(`${NS}.settings.publicEmbed`),
      enterprisePrograms: t(`${NS}.settings.enterprisePrograms`),
      signedUrlLifetime: t(`${NS}.settings.signedUrlLifetime`),
      maxUploadSize: t(`${NS}.settings.maxUploadSize`),
      materialLanguages: t(`${NS}.settings.materialLanguages`),
      privateStorage: t(`${NS}.settings.privateStorage`),
      on: t(`${NS}.settings.on`),
      off: t(`${NS}.settings.off`),
    },
  };
}
