import type {
  KompisProductAccessRead,
  WorkspaceLicenseRead,
} from "@/lib/commercial-packages/portfolio-presentation";
import { renewalPresentation } from "@/lib/commercial-packages/portfolio-presentation";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import {
  parseDeclaredDependencies,
  resolveStoreCategoryId,
  sortStoreCategoryIds,
  storeCategoryLabelKey,
} from "@/lib/app-portal/customer-catalog/categories";
import { APP_STORE_KNOWN_PRODUCT_HEROES } from "@/lib/app-portal/customer-catalog/brand-assets";
import {
  attachSealedFamilyDisplayMatrix,
  commerceFamilyForCatalogId,
  sealedFamilyDisplayState,
} from "@/lib/app-portal/customer-catalog/sealed-family-display";
import type { CommerceProductFamily } from "@/lib/app-commerce/commerce-product-activation-policy";
import { getCommerceActivationRow } from "@/lib/app-commerce/commerce-product-activation-policy";
import type {
  CatalogDisplayPlan,
  CatalogInterval,
  CatalogPlanPrice,
  CatalogPrice,
  CatalogProduct,
  CatalogProductState,
} from "@/lib/app-portal/customer-catalog/catalog-types";
import {
  buildSealedAddonCatalogProducts,
  overlaySealedAddonDisplayPrices,
} from "@/lib/app-portal/customer-catalog/sealed-addon-catalog";

export type {
  CatalogDisplayPlan,
  CatalogFamilyTitleKey,
  CatalogInterval,
  CatalogPlanPrice,
  CatalogPrice,
  CatalogProduct,
  CatalogProductState,
  CatalogTaxSemantics,
} from "@/lib/app-portal/customer-catalog/catalog-types";

/**
 * Customer storefront read model.
 * Purchase offerIds come only from published Platform/billing payload.
 * Display prices may also come from sealed LIVE owner manifests (no offerId).
 * Family cards for web/bedrift reflect live entitlement reads — technical keys unchanged.
 * Checkout stays closed unless the commerce gate is on and an offerId exists.
 */

export const CUSTOMER_CATALOG_ROUTE = "/app/explore";

const KNOWN_IMAGES: Record<string, string> = {
  ...APP_STORE_KNOWN_PRODUCT_HEROES,
};

const FAMILY_IDS = {
  website_kompis: ["website_kompis", "kompis_web", "kompis-web"],
  kompis_bedrift: ["kompis_bedrift", "kompis-bedrift"],
  sales_partner: [
    "sales_partner",
    "sales-partner",
    "aipify_sales_partner",
    "sales_partner_commercial",
  ],
  design_pack: ["design_pack", "design-pack", "aipify_design_pack"],
  aipify_booking: ["aipify_booking", "booking"],
  aipify_rental: ["aipify_rental", "rental"],
} as const;

export type CatalogCategory = {
  id: string;
  labelKey: ReturnType<typeof storeCategoryLabelKey>;
  label: string | null;
  count: number;
};

export type CustomerCatalog = {
  billingUnavailable: boolean;
  categories: CatalogCategory[];
  products: CatalogProduct[];
};

export type CustomerCatalogInput = {
  billing: unknown;
  access: KompisProductAccessRead;
  billingUnavailable: boolean;
  /** When false (default), purchase CTAs stay closed even if published prices exist. */
  commerceCheckoutEnabled?: boolean;
  /** Authoritative workspace license for Lifetime presentation. */
  license?: WorkspaceLicenseRead | null;
  /**
   * Design Pack site licenses (Agent 1 DTO). Null/undefined = status unavailable.
   * Empty array = known not entitled on any site.
   */
  designPackEntitledInstallIds?: readonly string[] | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function humanText(value: unknown, max = 180): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (text.length < 2 || text.length > max) return null;
  if (/^[a-z0-9_.:/-]+$/i.test(text) && !text.includes(" ")) return null;
  if (text.includes("customerApp.")) return null;
  return text;
}

function finiteAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    const amount = Number(value);
    return amount >= 0 ? amount : null;
  }
  return null;
}

function isPublished(row: Record<string, unknown>): boolean {
  return (
    row.published === true ||
    row.catalog_status === "published" ||
    row.publication_status === "published"
  );
}

function publishedPrice(row: Record<string, unknown>, interval: CatalogInterval): CatalogPrice | null {
  if (row.price_status !== "published") return null;
  const amount = finiteAmount(row.amount ?? row.price_amount);
  const currency = typeof row.currency === "string" ? row.currency.trim().toUpperCase() : "";
  if (amount == null || !/^[A-Z]{3}$/.test(currency)) return null;
  const offerRaw = row.offer_id ?? row.offerId;
  const offerId =
    typeof offerRaw === "string" && offerRaw.trim().length > 0 ? offerRaw.trim() : undefined;
  const variantKey = typeof row.variant_key === "string" && /^[a-z0-9_-]{1,96}$/i.test(row.variant_key)
    ? row.variant_key : undefined;
  const tax = row.vat_label === "inclusive" || row.vat_label === "exclusive" ? row.vat_label : undefined;
  return { amount, currency, interval, ...(offerId ? { offerId } : {}), ...(variantKey ? { variantKey } : {}), ...(tax ? { tax } : {}) };
}

function pricesFromRow(row: Record<string, unknown>): CatalogPrice[] {
  const prices = Array.isArray(row.prices) ? row.prices.flatMap((source): CatalogPrice[] => {
    const price = asRecord(source);
    if (!price || (price.interval !== "month" && price.interval !== "year" && price.interval !== "one_time")) return [];
    const item = publishedPrice(price, price.interval);
    return item ? [item] : [];
  }) : [];
  const directInterval =
    row.interval === "year" || row.interval === "month" || row.interval === "one_time"
      ? row.interval
      : row.billing_kind === "one_time" || row.billingKind === "one_time"
        ? "one_time"
        : null;
  if (directInterval) {
    const price = publishedPrice(row, directInterval);
    if (price) prices.push(price);
  }
  const month = asRecord(row.monthly);
  const year = asRecord(row.annual);
  const oneTime = asRecord(row.one_time) ?? asRecord(row.oneTime);
  if (month) {
    const price = publishedPrice({ ...month, price_status: month.price_status ?? row.price_status }, "month");
    if (price) prices.push(price);
  }
  if (year) {
    const price = publishedPrice({ ...year, price_status: year.price_status ?? row.price_status }, "year");
    if (price) prices.push(price);
  }
  if (oneTime) {
    const price = publishedPrice(
      { ...oneTime, price_status: oneTime.price_status ?? row.price_status },
      "one_time",
    );
    if (price) prices.push(price);
  }
  const seen = new Set<string>();
  return prices.filter((price) => {
    const key = price.offerId ?? `${price.variantKey ?? ""}:${price.interval}:${price.currency}:${price.amount}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function featuresFromRow(row: Record<string, unknown>): string[] {
  if (!Array.isArray(row.features)) return [];
  return row.features
    .map((feature) => humanText(feature, 120))
    .filter((feature): feature is string => Boolean(feature))
    .slice(0, 12);
}

function safeImage(value: unknown, fallbackId: string): string | null {
  if (typeof value === "string" && value.startsWith("/brand/") && !value.includes("..")) return value;
  return Object.hasOwn(KNOWN_IMAGES, fallbackId) ? KNOWN_IMAGES[fallbackId] : null;
}

function offerRows(billing: unknown): Record<string, unknown>[] {
  const root = asRecord(billing);
  if (!root) return [];
  const rows: Record<string, unknown>[] = [];
  for (const key of ["catalog_products", "published_products", "offers"]) {
    const value = root[key];
    if (!Array.isArray(value)) continue;
    for (const item of value) {
      const row = asRecord(item);
      if (row && isPublished(row)) rows.push(row);
    }
  }
  return rows;
}

function rowId(row: Record<string, unknown>): string | null {
  const raw = row.id ?? row.product_key ?? row.package_key ?? row.key;
  if (typeof raw !== "string") return null;
  const id = raw.trim().toLowerCase();
  if (!/^[a-z0-9_-]{1,64}$/.test(id)) return null;
  return id;
}

function matchesFamily(id: string, family: keyof typeof FAMILY_IDS): boolean {
  return (FAMILY_IDS[family] as readonly string[]).includes(id);
}

function webState(access: KompisProductAccessRead): CatalogProductState {
  // Match Mine produkter: module ownership (known or unknown plan) is active.
  // Do not map unavailable/unauthenticated → not_licensed (would invent a denial).
  if (access.webKind === "known_plan" || access.webKind === "unknown_plan") return "active";
  if (access.webKind === "no_module") return "not_licensed";
  return "unknown";
}

function bedriftState(access: KompisProductAccessRead): CatalogProductState {
  if (access.bedrift === "licensed") return "active";
  if (access.bedrift === "not_licensed") return "not_licensed";
  return "unknown";
}

function salesPartnerState(access: KompisProductAccessRead): CatalogProductState {
  if (access.salesPartnerCommercial === "licensed") return "active";
  if (access.salesPartnerCommercial === "not_licensed") return "not_licensed";
  return "unknown";
}

function designPackState(input: CustomerCatalogInput): CatalogProductState {
  const installs = input.designPackEntitledInstallIds;
  if (installs && installs.length > 0) return "active";
  // Prefer actionable states over “status unavailable” when entitlement read is empty/unknown.
  return sealedFamilyDisplayState("design_pack", "not_licensed");
}

/**
 * Authoritative sealed family matrix for display (plans + Fra prices).
 * Overrides incomplete Core rows and excludes add-on amounts from base packages.
 * Preserves Core offerId when amounts match; never invents purchaseability.
 */
function withSealedDisplayPrices(
  product: CatalogProduct,
  family: CommerceProductFamily,
): CatalogProduct {
  return attachSealedFamilyDisplayMatrix(product, family);
}

function isKnownFamilyProductId(id: string): boolean {
  return (
    matchesFamily(id, "website_kompis") ||
    matchesFamily(id, "kompis_bedrift") ||
    matchesFamily(id, "sales_partner") ||
    matchesFamily(id, "design_pack") ||
    matchesFamily(id, "aipify_booking") ||
    matchesFamily(id, "aipify_rental")
  );
}

function sealedInfoFamilyCard(
  family: "aipify_booking" | "aipify_rental",
): CatalogProduct {
  const titleKey = family === "aipify_booking" ? "aipifyBooking" : "aipifyRental";
  // Published in catalog; purchase stays fail-closed. Display Available (not Coming soon)
  // while Agent 5 ops + owner YES remain outstanding — restriction via purchaseClosed.
  return attachSealedFamilyDisplayMatrix(
    {
      id: family,
      categoryId: resolveStoreCategoryId({
        productKey: family,
        category: "booking_rental",
      }),
      titleKey,
      title: null,
      descriptionKey: titleKey,
      description: null,
      imagePath: Object.hasOwn(KNOWN_IMAGES, family) ? KNOWN_IMAGES[family] : null,
      state: sealedFamilyDisplayState(family, "not_licensed"),
      lifetime: false,
      prices: [],
      features: [],
      dependsOnProductKeys: [],
      openHref: null,
      checkoutEnabled: false,
    },
    family,
  );
}

function mergeOffer(
  product: CatalogProduct,
  row: Record<string, unknown>,
  commerceCheckoutEnabled: boolean
): CatalogProduct {
  const description = humanText(row.description);
  const features = featuresFromRow(row);
  const prices = pricesFromRow(row);
  const dependsOn = parseDeclaredDependencies(row);
  const comingLater = row.availability === "coming_later" || row.purchasable === false;
  const mergedPrices = prices.length > 0 ? prices : product.prices;
  const canPurchase =
    commerceCheckoutEnabled &&
    !comingLater &&
    !product.lifetime &&
    (product.state === "not_licensed" || product.state === "active") &&
    mergedPrices.some((price) => Boolean(price.offerId));
  const publishedTitle = humanText(row.name ?? row.title, 120);
  return {
    ...product,
    categoryId: resolveStoreCategoryId({ productKey: product.id, category: row.category }),
    /** Prefer Core-published locale title when present — never invent. */
    title: publishedTitle ?? product.title,
    description: description ?? product.description,
    imagePath: safeImage(row.image_path ?? row.imagePath, product.id) ?? product.imagePath,
    features: features.length > 0 ? features : product.features,
    prices: mergedPrices,
    dependsOnProductKeys: dependsOn.length > 0 ? dependsOn : product.dependsOnProductKeys,
    // Keep purchase fail-closed when comingLater; do not surface “Kommer snart” on launch cards.
    state:
      comingLater && product.state !== "active"
        ? "not_licensed"
        : product.state,
    lifetime: product.lifetime,
    checkoutEnabled: canPurchase,
  };
}

function dynamicProduct(
  row: Record<string, unknown>,
  commerceCheckoutEnabled: boolean
): CatalogProduct | null {
  const id = rowId(row);
  if (!id) return null;
  if (isKnownFamilyProductId(id)) {
    return null;
  }
  const title = humanText(row.name ?? row.title);
  if (!title) return null;
  const comingLater = row.availability === "coming_later" || row.purchasable === false;
  const prices = pricesFromRow(row);
  return {
    id,
    categoryId: resolveStoreCategoryId({ productKey: id, category: row.category }),
    titleKey: null,
    title,
    descriptionKey: null,
    description: humanText(row.description),
    iconId: humanText(row.icon_id, 64),
    imagePath: safeImage(row.image_path ?? row.imagePath, id),
    state: "not_licensed",
    lifetime: false,
    prices,
    features: featuresFromRow(row),
    dependsOnProductKeys: parseDeclaredDependencies(row),
    openHref: null,
    checkoutEnabled:
      commerceCheckoutEnabled &&
      !comingLater &&
      prices.some((price) => Boolean(price.offerId)),
  };
}

export function buildCustomerCatalog(input: CustomerCatalogInput): CustomerCatalog {
  const commerceCheckoutEnabled = input.commerceCheckoutEnabled === true;
  const offers = offerRows(input.billing);
  const webOffer = offers.find((row) => {
    const id = rowId(row);
    return id ? matchesFamily(id, "website_kompis") : false;
  });
  const bedriftOffer = offers.find((row) => {
    const id = rowId(row);
    return id ? matchesFamily(id, "kompis_bedrift") : false;
  });
  const workspaceLifetime =
    renewalPresentation({
      statusKey: input.license?.licenseStatus ?? null,
      licenseStatus: input.license?.licenseStatus ?? null,
      renewalDate: null,
      planName: input.license?.planName ?? null,
    }) === "lifetime";

  const webStateValue = webState(input.access);
  let web: CatalogProduct = {
    id: "website_kompis",
    categoryId: resolveStoreCategoryId({
      productKey: "website_kompis",
      category: webOffer?.category ?? "kompis",
    }),
    titleKey: "kompisWeb",
    title: null,
    descriptionKey: "kompisWeb",
    description: null,
    imagePath: KNOWN_IMAGES.website_kompis,
    state: webStateValue,
    currentPlanId: webStateValue === "active" ? input.access.webPlan : null,
    lifetime: webStateValue === "active" && workspaceLifetime,
    prices: [],
    features: [],
    dependsOnProductKeys: [],
    openHref: webStateValue === "active" ? FOUNDATION_NAV_BINDINGS.kompisWebDashboard : null,
    checkoutEnabled: false,
  };
  if (webOffer) web = mergeOffer(web, webOffer, commerceCheckoutEnabled);

  const bedriftStateValue = bedriftState(input.access);
  let bedrift: CatalogProduct = {
    id: "kompis_bedrift",
    categoryId: resolveStoreCategoryId({
      productKey: "kompis_bedrift",
      category: bedriftOffer?.category ?? "kompis",
    }),
    titleKey: "kompisBedrift",
    title: null,
    descriptionKey: "kompisBedrift",
    description: null,
    imagePath: KNOWN_IMAGES.kompis_bedrift,
    state: bedriftStateValue,
    lifetime: false,
    prices: [],
    features: [],
    dependsOnProductKeys: [],
    openHref: bedriftStateValue === "active" ? FOUNDATION_NAV_BINDINGS.kompisBedriftDashboard : null,
    checkoutEnabled: false,
  };
  if (bedriftOffer) bedrift = mergeOffer(bedrift, bedriftOffer, commerceCheckoutEnabled);

  const salesPartnerStateValue = salesPartnerState(input.access);
  const salesPartnerOffer = offers.find((row) => {
    const id = rowId(row);
    return id ? matchesFamily(id, "sales_partner") : false;
  });
  const seatRead = input.access.salesPartnerCapacity;
  const seats = salesPartnerStateValue === "active" && seatRead?.state === "meter" &&
    seatRead.used != null && seatRead.max != null
    ? { used: seatRead.used, total: seatRead.max }
    : undefined;
  let salesPartner: CatalogProduct = {
    id: "sales_partner",
    categoryId: resolveStoreCategoryId({
      productKey: "sales_partner",
      category: salesPartnerOffer?.category ?? "sales_growth",
    }),
    titleKey: "salesPartner",
    title: null,
    descriptionKey: "salesPartner",
    description: null,
    imagePath:
      safeImage(salesPartnerOffer?.image_path ?? salesPartnerOffer?.imagePath, "sales_partner") ??
      KNOWN_IMAGES.sales_partner ??
      null,
    state: salesPartnerStateValue,
    currentPlanId: salesPartnerStateValue === "active" ? seatRead?.licenseLevelKey : null,
    capacity: seats,
    lifetime: false,
    prices: [],
    features: [],
    dependsOnProductKeys: [],
    openHref:
      salesPartnerStateValue === "active" ? FOUNDATION_NAV_BINDINGS.salesPartnerOverview : null,
    checkoutEnabled: false,
  };
  if (salesPartnerOffer) {
    salesPartner = mergeOffer(salesPartner, salesPartnerOffer, commerceCheckoutEnabled);
    // Entitlement preserves manage href; upgrade of other tiers stays guard-gated.
    if (salesPartnerStateValue === "active") {
      salesPartner = {
        ...salesPartner,
        state: "active",
        openHref: FOUNDATION_NAV_BINDINGS.salesPartnerOverview,
      };
    } else if (salesPartnerStateValue === "unknown") {
      salesPartner = { ...salesPartner, state: "unknown", checkoutEnabled: false };
    } else if (salesPartnerStateValue === "not_licensed") {
      salesPartner = { ...salesPartner, state: "not_licensed" };
    }
  }

  const designPackStateValue = designPackState(input);
  const designPackOffer = offers.find((row) => {
    const id = rowId(row);
    return id ? matchesFamily(id, "design_pack") : false;
  });
  let designPack: CatalogProduct = {
    id: "design_pack",
    categoryId: resolveStoreCategoryId({
      productKey: "design_pack",
      category: designPackOffer?.category ?? "addons",
    }),
    titleKey: "designPack",
    title: null,
    descriptionKey: "designPack",
    description: null,
    imagePath:
      safeImage(designPackOffer?.image_path ?? designPackOffer?.imagePath, "design_pack") ??
      KNOWN_IMAGES.design_pack ??
      null,
    state: designPackStateValue,
    lifetime: false,
    prices: [],
    features: [],
    dependsOnProductKeys: ["kompis_web"],
    openHref:
      designPackStateValue === "active" ? FOUNDATION_NAV_BINDINGS.kompisWebDesignStudio : null,
    checkoutEnabled: false,
  };
  if (designPackOffer) {
    designPack = mergeOffer(designPack, designPackOffer, commerceCheckoutEnabled);
    if (designPackStateValue === "active") {
      designPack = {
        ...designPack,
        state: "active",
        checkoutEnabled: false,
        openHref: FOUNDATION_NAV_BINDINGS.kompisWebDesignStudio,
      };
    } else {
      designPack = {
        ...designPack,
        state: designPackStateValue,
        checkoutEnabled: false,
      };
    }
  }

  web = withSealedDisplayPrices(web, "kompis_web");
  // Published catalog: do not leave Buddy Web stuck on “Status unavailable” when
  // entitlement read is empty/unknown — sealed display maps to Available browse.
  // True access errors stay unknown only when presentInCatalog is false.
  if (web.state === "not_licensed" || web.state === "unknown") {
    web = {
      ...web,
      state: sealedFamilyDisplayState("kompis_web", web.state),
    };
  }
  bedrift = withSealedDisplayPrices(bedrift, "kompis_bedrift");
  if (bedrift.state === "not_licensed" || bedrift.state === "unknown") {
    bedrift = {
      ...bedrift,
      state: sealedFamilyDisplayState("kompis_bedrift", bedrift.state),
    };
  }
  salesPartner = withSealedDisplayPrices(salesPartner, "sales_partner");
  if (salesPartner.state === "not_licensed" || salesPartner.state === "unknown") {
    salesPartner = {
      ...salesPartner,
      state: sealedFamilyDisplayState("sales_partner", salesPartner.state),
    };
  }
  designPack = withSealedDisplayPrices(designPack, "design_pack");

  const dynamic = offers
    .map((row) => dynamicProduct(row, commerceCheckoutEnabled))
    .filter((product): product is CatalogProduct => Boolean(product))
    .filter((product) => !isKnownFamilyProductId(product.id))
    .map((product) => {
      const family = commerceFamilyForCatalogId(product.id);
      return family ? withSealedDisplayPrices(product, family) : product;
    });

  const coreIds = new Set<string>([
    web.id,
    bedrift.id,
    salesPartner.id,
    designPack.id,
    ...dynamic.map((p) => p.id),
  ]);
  const addonSealed = buildSealedAddonCatalogProducts(coreIds);
  // Launch order: main products first, then add-ons (owner visual contract).
  const products: CatalogProduct[] = [
    web,
    bedrift,
    salesPartner,
    designPack,
  ];

  for (const family of ["aipify_booking", "aipify_rental"] as const) {
    if (!getCommerceActivationRow(family).presentInCatalog) continue;
    if (products.some((p) => matchesFamily(p.id, family) || p.id === family)) continue;
    products.push(sealedInfoFamilyCard(family));
  }

  const mainIds = new Set(products.map((p) => p.id));
  for (const product of dynamic) {
    if (!mainIds.has(product.id)) products.push(product);
  }
  for (const product of addonSealed) {
    if (!mainIds.has(product.id) && !products.some((p) => p.id === product.id)) {
      products.push(product);
    }
  }
  // Display-only sealed overlay when Core add-on rows lack prices (avoids “Etter avtale”).
  for (let i = 0; i < products.length; i += 1) {
    products[i] = overlaySealedAddonDisplayPrices(products[i]!);
  }
  const categoryIds = sortStoreCategoryIds(["all", "mine", ...products.map((product) => product.categoryId)]);
  const categories: CatalogCategory[] = categoryIds.map((id) => {
    const sample = products.find((product) => product.categoryId === id);
    const offer = offers.find(
      (row) => resolveStoreCategoryId({ productKey: rowId(row), category: row.category }) === id
    );
    return {
      id,
      labelKey: storeCategoryLabelKey(id),
      label:
        id === "all" || storeCategoryLabelKey(id)
          ? null
          : humanText(offer?.category_label) ?? sample?.title ?? null,
      count: id === "all" ? products.length : products.filter((product) =>
        id === "mine" ? product.state === "active" : product.categoryId === id
      ).length,
    };
  });

  return {
    billingUnavailable: input.billingUnavailable,
    categories: categories.filter((category) => category.id === "mine" || category.count > 0),
    products,
  };
}

export function selectCatalogProducts(
  catalog: CustomerCatalog,
  categoryId: string | null | undefined
): CatalogProduct[] {
  const category = categoryId && catalog.categories.some((item) => item.id === categoryId) ? categoryId : "all";
  if (category === "all") return catalog.products;
  if (category === "mine") return catalog.products.filter((product) => product.state === "active");
  return catalog.products.filter((product) => product.categoryId === category);
}

export function catalogHasBothIntervals(products: CatalogProduct[]): boolean {
  return products.some(
    (product) =>
      product.prices.some((price) => price.interval === "month") &&
      product.prices.some((price) => price.interval === "year")
  );
}
