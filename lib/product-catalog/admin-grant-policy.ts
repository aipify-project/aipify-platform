/**
 * Shared Core administrative grant policy — single source for Platform grant eligibility.
 * Feature owner: PLATFORM ADMIN.
 *
 * Distinct from:
 *   - APP catalog publication (defaultAppPublished / Core publish_app)
 *   - SALE / commercial checkout availability (CSP published + Stripe)
 *   - Customer entitlement state (tenant_modules / license registry)
 *
 * Must stay aligned with protected SQL candidate
 * docs/platform/sql-candidates/admin_commercial_entitlement_registry_propagation_corrected_v1.sql
 * (supersedes admin_commercial_product_chk_expansion_v1.sql) and sales-partner /
 * domain-pool writers. Never invent a parallel product list in UI.
 */

export type AdminGrantPolicyStatus =
  | "grantable"
  | "site_scoped"
  | "not_applicable";

export type AdminGrantPolicyPlane =
  | "tenant_modules_or_product_access"
  | "sales_partner_program_licenses"
  | "organization_domain_license_pool"
  | "site_scoped_design_pack"
  | "unspecified";

export type AdminGrantPolicyScope =
  | "organization"
  | "installation"
  | "quantity_addon";

export type AdminGrantProductPolicy = {
  status: AdminGrantPolicyStatus;
  plane: AdminGrantPolicyPlane;
  rpc: string | null;
  scope: AdminGrantPolicyScope;
  /** Default ALL-semantics dependencies when Core taxonomy omits them. */
  defaultDependsOnProductKeys: readonly string[];
  reasonCode: string | null;
};

/**
 * Product keys accepted by Core `admin_commercial_product_entitlements.product_chk`
 * after the expansion candidate (and aliases already on Production).
 * This documents the Core writer surface — discovery still comes from the registry.
 */
export const CORE_ADMIN_COMMERCIAL_ENTITLEMENT_PRODUCT_KEYS = [
  "kompis_web",
  "website_kompis",
  "kompis_bedrift",
  "faq_space_pack",
  "product_space_pack",
  "aipify_storage",
  "aipify_booking",
  "aipify_rental",
  "kompis_bedrift_extra_employee",
] as const;

const ORG_MODULE_RPC = "admin_provision_commercial_entitlement";

const POLICY_BY_KEY: Record<string, AdminGrantProductPolicy> = {
  aipify_voice: {
    status: "not_applicable",
    plane: "unspecified",
    rpc: null,
    scope: "organization",
    defaultDependsOnProductKeys: [],
    reasonCode: "voice_not_admin_grantable",
  },
  design_pack: {
    status: "site_scoped",
    plane: "site_scoped_design_pack",
    rpc: "admin_provision_design_pack_site_entitlement",
    scope: "installation",
    defaultDependsOnProductKeys: ["kompis_web"],
    reasonCode: "design_pack_site_scope_required",
  },
  sales_partner_commercial: {
    status: "grantable",
    plane: "sales_partner_program_licenses",
    rpc: ORG_MODULE_RPC,
    scope: "organization",
    defaultDependsOnProductKeys: [],
    reasonCode: null,
  },
  kompis_web_extra_domain: {
    status: "grantable",
    plane: "organization_domain_license_pool",
    rpc: ORG_MODULE_RPC,
    scope: "quantity_addon",
    defaultDependsOnProductKeys: ["kompis_web"],
    reasonCode: null,
  },
  kompis_web: {
    status: "grantable",
    plane: "tenant_modules_or_product_access",
    rpc: ORG_MODULE_RPC,
    scope: "organization",
    defaultDependsOnProductKeys: [],
    reasonCode: null,
  },
  website_kompis: {
    status: "grantable",
    plane: "tenant_modules_or_product_access",
    rpc: ORG_MODULE_RPC,
    scope: "organization",
    defaultDependsOnProductKeys: [],
    reasonCode: null,
  },
  kompis_bedrift: {
    status: "grantable",
    plane: "tenant_modules_or_product_access",
    rpc: ORG_MODULE_RPC,
    scope: "organization",
    defaultDependsOnProductKeys: [],
    reasonCode: null,
  },
  faq_space_pack: {
    status: "grantable",
    plane: "tenant_modules_or_product_access",
    rpc: ORG_MODULE_RPC,
    scope: "quantity_addon",
    defaultDependsOnProductKeys: ["kompis_web"],
    reasonCode: null,
  },
  product_space_pack: {
    status: "grantable",
    plane: "tenant_modules_or_product_access",
    rpc: ORG_MODULE_RPC,
    scope: "quantity_addon",
    defaultDependsOnProductKeys: ["sales_partner_commercial"],
    reasonCode: null,
  },
  aipify_storage: {
    status: "grantable",
    plane: "tenant_modules_or_product_access",
    rpc: ORG_MODULE_RPC,
    scope: "quantity_addon",
    defaultDependsOnProductKeys: [],
    reasonCode: null,
  },
  aipify_booking: {
    status: "grantable",
    plane: "tenant_modules_or_product_access",
    rpc: ORG_MODULE_RPC,
    scope: "organization",
    defaultDependsOnProductKeys: [],
    reasonCode: null,
  },
  aipify_rental: {
    status: "grantable",
    plane: "tenant_modules_or_product_access",
    rpc: ORG_MODULE_RPC,
    scope: "organization",
    defaultDependsOnProductKeys: [],
    reasonCode: null,
  },
  kompis_bedrift_extra_employee: {
    status: "grantable",
    plane: "tenant_modules_or_product_access",
    rpc: ORG_MODULE_RPC,
    scope: "quantity_addon",
    defaultDependsOnProductKeys: ["kompis_bedrift"],
    reasonCode: null,
  },
};

/**
 * Resolve administrative grant policy for a registry product key.
 * Unknown future registry keys default to grantable org plane when they match
 * the Core entitlement key set; otherwise not_applicable until policy is extended.
 */
export function resolveAdminGrantProductPolicy(
  productKey: string,
): AdminGrantProductPolicy {
  const key = productKey.trim().toLowerCase();
  const explicit = POLICY_BY_KEY[key];
  if (explicit) return explicit;

  if (
    (CORE_ADMIN_COMMERCIAL_ENTITLEMENT_PRODUCT_KEYS as readonly string[]).includes(
      key,
    )
  ) {
    return {
      status: "grantable",
      plane: "tenant_modules_or_product_access",
      rpc: ORG_MODULE_RPC,
      scope: "organization",
      defaultDependsOnProductKeys: [],
      reasonCode: null,
    };
  }

  // New registry products appear in selectors automatically; grant stays closed
  // until shared policy (and Core writer) names them — never invent grantability.
  return {
    status: "not_applicable",
    plane: "unspecified",
    rpc: null,
    scope: "organization",
    defaultDependsOnProductKeys: [],
    reasonCode: "admin_grant_policy_not_configured",
  };
}

export function mergeAdminGrantDependencies(input: {
  productKey: string;
  coreDependsOnProductKeys?: readonly string[] | null;
}): string[] {
  const policy = resolveAdminGrantProductPolicy(input.productKey);
  const fromCore = (input.coreDependsOnProductKeys ?? [])
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  if (fromCore.length > 0) return [...new Set(fromCore)];
  return [...policy.defaultDependsOnProductKeys];
}

/** Prefer purple icon SVG brand assets when both PNG and SVG exist in /public/brand. */
export function resolveCanonicalProductVisualPath(
  path: string | null | undefined,
): string | null {
  if (!path || typeof path !== "string") return null;
  const trimmed = path.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/brand/") && trimmed.endsWith(".png")) {
    const svg = trimmed.replace(/\.png$/i, ".svg");
    return svg;
  }
  return trimmed;
}
