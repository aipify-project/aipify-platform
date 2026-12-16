/**
 * Administrative grant catalog — consumes Canonical Product Registry (SSoT).
 * Feature owner: PLATFORM ADMIN.
 *
 * Never maintain a page-local product list. Newly registered products appear
 * automatically via CANONICAL_PRODUCT_REGISTRY / buildUnifiedCatalog.
 * Admin grant eligibility is resolved per product from Core plane readiness,
 * scope rules, and dependencies — distinct from commercial checkout availability.
 */

import {
  buildUnifiedCatalog,
  type CoreSalesProductRow,
} from "@/lib/product-catalog/merge";
import {
  applyAuthoritativeCorePricing,
} from "@/lib/product-catalog/authoritative-pricing";
import {
  CANONICAL_PRODUCT_REGISTRY,
  getCanonicalProduct,
} from "@/lib/product-catalog/registry";
import type {
  CanonicalProductDefinition,
  ProductCatalogLocaleCode,
  UnifiedCatalogProduct,
} from "@/lib/product-catalog/types";
import type { ProductVariantDefinition } from "@/lib/product-catalog/variants";
import { SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS } from "@/lib/sales-partner-commercial-product/constants";
import { getCommercialProductKnowledge } from "@/lib/app-commerce/commercial-product-knowledge";
import type { CommerceProductFamily } from "@/lib/app-commerce/commerce-product-activation-policy";

export type AdminGrantScope = "organization" | "installation" | "quantity_addon";

export type AdminGrantEligibilityStatus =
  | "grantable"
  | "site_scoped"
  | "dependency_required"
  | "core_extension_required"
  | "not_applicable";

export type AdminGrantPlane =
  | "tenant_modules_or_product_access"
  | "sales_partner_program_licenses"
  | "organization_domain_license_pool"
  | "site_scoped_design_pack"
  | "unspecified";

export type AdminGrantEligibility = {
  status: AdminGrantEligibilityStatus;
  plane: AdminGrantPlane;
  /** Core RPC used when status === grantable */
  rpc: string | null;
  /** Product keys that must already be entitled (ALL semantics). */
  dependsOnProductKeys: string[];
  scope: AdminGrantScope;
  /** Stable reason code for UI / i18n — never invent customer copy here. */
  reasonCode: string | null;
};

export type AdminGrantPlanOption = {
  planKey: string;
  label: string;
  capacity: number | null;
  capacityUnit: string | null;
  capacityEditable: boolean;
  /** When true, capacity must be entered (Enterprise Plus / custom). */
  customCapacity: boolean;
};

export type AdminGrantCatalogProduct = {
  productKey: string;
  sku: string;
  title: string;
  tagline: string;
  description: string;
  localeApproved: boolean;
  logoSrc: string | null;
  letter: string;
  accent: UnifiedCatalogProduct["accent"];
  moduleKey: string | null;
  category: UnifiedCatalogProduct["category"];
  dependsOnProductKeys: string[];
  eligibility: AdminGrantEligibility;
  plans: AdminGrantPlanOption[];
  /** Core / registry variants (quota truth when present). */
  variants: ProductVariantDefinition[];
  /** Synthetic discovery marker — never Production. */
  synthetic: boolean;
};

export type AdminGrantCatalog = {
  source: "canonical_product_registry";
  locale: ProductCatalogLocaleCode;
  products: AdminGrantCatalogProduct[];
  registryProductCount: number;
  grantableCount: number;
};

/**
 * Core `admin_commercial_product_entitlements.product_chk` keys accepted in Production today.
 * This documents Core writer surface — not a UI product list.
 */
export const CORE_ADMIN_PRODUCT_ENTITLEMENT_KEYS = [
  "kompis_web",
  "website_kompis",
  "kompis_bedrift",
] as const;

const FAMILY_BY_PRODUCT: Partial<Record<string, CommerceProductFamily>> = {
  kompis_web: "kompis_web",
  website_kompis: "kompis_web",
  kompis_bedrift: "kompis_bedrift",
  sales_partner_commercial: "sales_partner",
  design_pack: "design_pack",
  aipify_booking: "aipify_booking",
  aipify_rental: "aipify_rental",
};

/**
 * Resolve administrative grant eligibility for one registry product.
 * Checkout / sale publication is intentionally ignored.
 */
export function resolveAdminGrantEligibility(input: {
  productKey: string;
  moduleKey: string | null;
  dependsOnProductKeys: string[];
  category: UnifiedCatalogProduct["category"] | CanonicalProductDefinition["category"];
}): AdminGrantEligibility {
  const key = input.productKey.trim().toLowerCase();
  const deps = input.dependsOnProductKeys.map((d) => d.toLowerCase());

  if (key === "aipify_voice") {
    return {
      status: "not_applicable",
      plane: "unspecified",
      rpc: null,
      dependsOnProductKeys: deps,
      scope: "organization",
      reasonCode: "voice_not_admin_grantable",
    };
  }

  if (key === "design_pack") {
    return {
      status: "site_scoped",
      plane: "site_scoped_design_pack",
      rpc: "admin_provision_design_pack_site_entitlement",
      dependsOnProductKeys: deps.length > 0 ? deps : ["kompis_web"],
      scope: "installation",
      reasonCode: "design_pack_site_scope_required",
    };
  }

  if (key === "sales_partner_commercial") {
    return {
      status: "grantable",
      plane: "sales_partner_program_licenses",
      rpc: "admin_provision_commercial_entitlement",
      dependsOnProductKeys: deps,
      scope: "organization",
      reasonCode: null,
    };
  }

  if (key === "kompis_web_extra_domain") {
    return {
      status: "grantable",
      plane: "organization_domain_license_pool",
      rpc: "admin_provision_commercial_entitlement",
      dependsOnProductKeys: deps.length > 0 ? deps : ["kompis_web"],
      scope: "quantity_addon",
      reasonCode: null,
    };
  }

  if (
    (CORE_ADMIN_PRODUCT_ENTITLEMENT_KEYS as readonly string[]).includes(key)
  ) {
    return {
      status: "grantable",
      plane: "tenant_modules_or_product_access",
      rpc: "admin_provision_commercial_entitlement",
      dependsOnProductKeys: deps,
      scope: "organization",
      reasonCode: null,
    };
  }

  // Registry product present but Core admin writer product_chk / plane not extended yet.
  if (deps.length > 0) {
    return {
      status: "dependency_required",
      plane: "unspecified",
      rpc: null,
      dependsOnProductKeys: deps,
      scope: "organization",
      reasonCode: "dependency_and_core_extension",
    };
  }

  return {
    status: "core_extension_required",
    plane: "unspecified",
    rpc: null,
    dependsOnProductKeys: deps,
    scope: "organization",
    reasonCode: "core_admin_product_chk_extension_required",
  };
}

function parseCapacityFromLabel(label: string): number | null {
  const match = label.match(/(\d[\d\s]*)/);
  if (!match) return null;
  const n = Number(match[1].replace(/\s/g, ""));
  return Number.isFinite(n) ? n : null;
}

function capacityUnitForProduct(productKey: string, variantUnit: string | null): string {
  if (variantUnit) return variantUnit;
  switch (productKey) {
    case "kompis_web":
    case "website_kompis":
    case "kompis_web_extra_domain":
    case "design_pack":
      return "sites";
    case "kompis_bedrift":
    case "kompis_bedrift_extra_employee":
      return "employees";
    case "sales_partner_commercial":
      return "sellers";
    case "faq_space_pack":
      return "faq_entries";
    case "product_space_pack":
      return "products";
    case "aipify_storage":
      return "gb";
    case "aipify_booking":
    case "aipify_rental":
      return "objects";
    default:
      return "units";
  }
}

function humanizePlanTierFromKnowledge(
  family: CommerceProductFamily,
  locale: string,
  unit: string,
): AdminGrantPlanOption[] {
  const knowledge = getCommercialProductKnowledge(family, locale);
  const byTier = new Map<string, AdminGrantPlanOption>();
  for (const plan of knowledge.plans) {
    const tier =
      plan.manifestKey
        .replace(/^buddy_(web|business)_/, "")
        .replace(/^sales_partner_/, "")
        .replace(/_(month|year|one_time)$/, "") || plan.manifestKey;
    if (byTier.has(tier)) continue;
    const capacity = parseCapacityFromLabel(plan.capacityLabel);
    // Prefer displayProduct tier ("Starter") — never a generic "Standard" for Buddy Business.
    const label =
      plan.displayProduct.replace(/^Buddy (Web|Business)\s*/i, "").trim() ||
      tier.charAt(0).toUpperCase() + tier.slice(1);
    byTier.set(tier, {
      planKey: tier,
      label,
      capacity,
      capacityUnit: unit,
      capacityEditable: capacity == null,
      customCapacity: /plus|custom|quote/i.test(tier),
    });
  }
  return [...byTier.values()];
}

/**
 * Plan options from sealed commercial knowledge / Sales Partner contracts when
 * authoritative for the product. Core variants enrich Website Buddy answer quotas
 * only — Buddy Business always uses Starter/Professional/Business/Enterprise
 * (5 employees = Starter), never a generic "Standard".
 */
export function resolveAdminGrantPlans(
  product: UnifiedCatalogProduct,
  locale: string = "en",
): AdminGrantPlanOption[] {
  const key = product.productKey;
  const unit = capacityUnitForProduct(key, null);

  if (key === "sales_partner_commercial") {
    return Object.entries(SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS).map(
      ([planKey, req]) => ({
        planKey,
        label: planKey.charAt(0).toUpperCase() + planKey.slice(1),
        capacity: req.maxActiveSellers,
        capacityUnit: "sellers",
        capacityEditable: false,
        customCapacity: false,
      }),
    );
  }

  // Buddy Business — sealed commercial knowledge only (Starter for 5 employees).
  if (key === "kompis_bedrift") {
    const fromKnowledge = humanizePlanTierFromKnowledge("kompis_bedrift", locale, unit);
    if (fromKnowledge.length > 0) return fromKnowledge;
  }

  if (key === "kompis_web_extra_domain" || key === "kompis_bedrift_extra_employee") {
    return [
      {
        planKey: "quantity",
        label: "Quantity",
        capacity: 1,
        capacityUnit: unit,
        capacityEditable: true,
        customCapacity: false,
      },
    ];
  }

  // Website Buddy — Core/planned variants use free/standard/pro ids (Standard is valid here).
  if (product.variants.length > 0 && (key === "kompis_web" || key === "website_kompis")) {
    return product.variants
      .filter((v) => v.active)
      .map((v) => {
        const rawKey = (v.adminName || v.variantKey || "standard").replace(
          /^kompis_web_/,
          "",
        );
        const label =
          rawKey.charAt(0).toUpperCase() + rawKey.slice(1).replace(/_/g, " ");
        return {
          planKey: rawKey,
          label,
          capacity: v.quotaValue,
          capacityUnit: capacityUnitForProduct(key, v.quotaUnit),
          capacityEditable: v.quotaValue == null,
          customCapacity: v.quotaValue == null,
        };
      });
  }

  if (product.variants.length > 0) {
    return product.variants
      .filter((v) => v.active)
      .map((v) => {
        const rawKey = v.variantKey || v.adminName;
        const rawLabel = (v.customerLabel || v.adminName || rawKey).trim();
        // Avoid numeric-only quota labels as the plan name when adminName is clearer.
        const label =
          /^\d+$/.test(rawLabel) && v.adminName
            ? v.adminName.charAt(0).toUpperCase() + v.adminName.slice(1)
            : rawLabel;
        return {
          planKey: rawKey,
          label,
          capacity: v.quotaValue,
          capacityUnit: capacityUnitForProduct(key, v.quotaUnit),
          capacityEditable: v.quotaValue == null,
          customCapacity: v.quotaValue == null,
        };
      });
  }

  const family = FAMILY_BY_PRODUCT[key];
  if (family) {
    const fromKnowledge = humanizePlanTierFromKnowledge(family, locale, unit);
    if (fromKnowledge.length > 0) return fromKnowledge;
  }

  // Space packs — sealed capacity from owner commercial contracts when Core variants absent.
  if (key === "faq_space_pack") {
    return [
      {
        planKey: "plus_3000",
        label: "+3000 FAQ entries",
        capacity: 3000,
        capacityUnit: "faq_entries",
        capacityEditable: false,
        customCapacity: false,
      },
    ];
  }
  if (key === "product_space_pack") {
    return [
      {
        planKey: "plus_50",
        label: "+50 products",
        capacity: 50,
        capacityUnit: "products",
        capacityEditable: false,
        customCapacity: false,
      },
    ];
  }

  return [
    {
      planKey: "default",
      label: product.title,
      capacity: null,
      capacityUnit: unit,
      capacityEditable: true,
      customCapacity: true,
    },
  ];
}

/**
 * Map UI product + plan to Core dispatcher arguments.
 */
export function mapAdminGrantToCoreDispatch(input: {
  productKey: string;
  planKey: string;
  capacity: number | null;
  lifetime: boolean;
}): {
  coreProductKey: string;
  licenseType: string;
  capacity: number | null;
} {
  const key = input.productKey.trim().toLowerCase();
  if (key === "kompis_web_extra_domain") {
    return {
      coreProductKey: "kompis_web",
      licenseType: "extra_site_capacity",
      capacity: input.capacity ?? 1,
    };
  }
  if (key === "sales_partner_commercial") {
    return {
      coreProductKey: "sales_partner_commercial",
      licenseType: input.planKey || "starter",
      capacity: input.capacity,
    };
  }
  // Module products: Core writer accepts admin_manual | lifetime | trial | subscription.
  // Canonical plan (e.g. starter) rides in capacity + audit metadata via execute route.
  return {
    coreProductKey: key === "website_kompis" ? "kompis_web" : key,
    licenseType: input.lifetime ? "lifetime" : "admin_manual",
    capacity: input.capacity,
  };
}

function toGrantProduct(
  product: UnifiedCatalogProduct,
  locale: string,
  synthetic: boolean,
): AdminGrantCatalogProduct {
  const eligibility = resolveAdminGrantEligibility({
    productKey: product.productKey,
    moduleKey: product.moduleKey,
    dependsOnProductKeys: product.dependsOnProductKeys,
    category: product.category,
  });
  return {
    productKey: product.productKey,
    sku: product.sku,
    title: product.title,
    tagline: product.tagline,
    description: product.description,
    localeApproved: product.localeApproved,
    logoSrc: product.logoSrc,
    letter: product.letter,
    accent: product.accent,
    moduleKey: product.moduleKey,
    category: product.category,
    dependsOnProductKeys: product.dependsOnProductKeys,
    eligibility,
    plans: resolveAdminGrantPlans(product, locale),
    variants: product.variants,
    synthetic,
  };
}

/**
 * Build the administrative grant catalog from the Canonical Product Registry.
 * Optional Core rows / variants enrich plans and dependencies.
 * `syntheticProducts` is test-only discovery — never Production writes.
 */
export function buildAdminGrantCatalog(input: {
  locale?: ProductCatalogLocaleCode;
  coreProducts?: CoreSalesProductRow[] | null;
  coreVariantsByKey?: Record<string, ProductVariantDefinition[]> | null;
  coreVariantsResolved?: boolean;
  /** Synthetic fixture products for discovery tests only. */
  syntheticProducts?: readonly CanonicalProductDefinition[];
}): AdminGrantCatalog {
  const locale = input.locale ?? "en";
  let products = buildUnifiedCatalog({
    locale,
    coreProducts: input.coreProducts ?? [],
    coreChannelApplied: false,
  });

  if (input.coreVariantsResolved) {
    products = applyAuthoritativeCorePricing({
      products,
      coreVariantsByKey: input.coreVariantsByKey ?? {},
      coreVariantsResolved: true,
      stripCommission: true,
    });
  }

  const grantProducts = products.map((p) => toGrantProduct(p, locale, false));

  for (const syn of input.syntheticProducts ?? []) {
    // Synthetic keys are not in CANONICAL_PRODUCT_REGISTRY — inject presentation manually.
    const copy = syn.copy[locale] ?? syn.copy.en;
    grantProducts.push(
      toGrantProduct(
        {
          productKey: syn.productKey,
          sku: syn.sku,
          category: syn.category,
          storeCategoryId: syn.category,
          productType: null,
          dependsOnProductKeys: [],
          title: copy?.title ?? syn.productKey,
          tagline: copy?.tagline ?? "",
          description: copy?.description ?? "",
          localeApproved: copy?.localeApproved ?? false,
          logoSrc: syn.logoSrc,
          heroImagePath: syn.heroImagePath,
          accent: syn.accent,
          letter: syn.letter,
          openHref: syn.openHref,
          moduleKey: syn.moduleKey,
          app: { status: "unpublished", visibleInStore: false, source: "none" },
          sale: { status: "not_configured", visibleInStore: false, source: "none" },
          customerPrice: {
            currency: "NOK",
            fromMonthly: null,
            fromYearly: null,
            status: "unavailable",
          },
          variants: [],
          commission: { kind: "unknown" },
          coreProductId: null,
          purchaseReadiness: "info_only",
          entitlementActive: false,
          updatedAt: null,
        },
        locale,
        true,
      ),
    );
  }

  return {
    source: "canonical_product_registry",
    locale,
    products: grantProducts,
    registryProductCount: CANONICAL_PRODUCT_REGISTRY.length,
    grantableCount: grantProducts.filter((p) => p.eligibility.status === "grantable").length,
  };
}

/** True when a newly registered registry product would appear without page code changes. */
export function adminGrantCatalogIncludesRegistryKey(productKey: string): boolean {
  return getCanonicalProduct(productKey) != null;
}

/** Synthetic fixture definition for discovery verification (never Production). */
export function createSyntheticAdminGrantFixtureProduct(
  productKey = "synthetic_admin_grant_fixture_v1",
): CanonicalProductDefinition {
  return {
    productKey,
    sku: "AIP-SYNTHETIC-ADMIN-GRANT",
    category: "addons",
    defaultAppPublished: false,
    defaultSaleEligible: false,
    moduleKey: null,
    openHref: null,
    logoSrc: null,
    heroImagePath: null,
    accent: "violet",
    letter: "X",
    copy: {
      en: {
        title: "Synthetic Admin Grant Fixture",
        tagline: "Discovery only — not a Production product",
        description: "Used to verify dynamic admin-grant catalog discovery.",
        localeApproved: true,
      },
    },
  };
}
