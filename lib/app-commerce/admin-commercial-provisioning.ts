/**
 * Unified Platform Admin commercial entitlement provisioning.
 * Catalog: Canonical Product Registry (SSoT) via admin-grant-from-registry.
 * Execute: Core admin_provision_commercial_entitlement (+ revoke).
 * Feature owner: PLATFORM ADMIN. No fake Stripe revenue.
 */

import {
  buildAdminGrantCatalog,
  mapAdminGrantToCoreDispatch,
  resolveAdminGrantEligibility,
  type AdminGrantCatalog,
  type AdminGrantCatalogProduct,
} from "./admin-grant-from-registry";
import { ADMIN_COMMERCIAL_LICENSE_RPC } from "./admin-commercial-license-contract";
import {
  CANONICAL_PRODUCT_REGISTRY,
  getCanonicalProduct,
} from "@/lib/product-catalog/registry";
import type { ProductCatalogLocaleCode } from "@/lib/product-catalog/types";

/**
 * Permanent admin grant execute path — authorized Super Admin confirms each
 * action in Platform UI (not a developer YES token). Server still enforces
 * platform admin / super_admin on every mutation.
 */
export const ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED = true as const;

/** @deprecated Prefer listAdminGrantCatalog() — derived from Canonical Product Registry. */
export const ADMIN_COMMERCIAL_PROVISION_PRODUCTS = CANONICAL_PRODUCT_REGISTRY.map(
  (p) => p.productKey,
) as readonly string[];

export type AdminCommercialLicenseType =
  | "subscription"
  | "lifetime"
  | "trial"
  | "admin_manual"
  | "extra_site_capacity"
  | string;

export type AdminCommercialProvisionPrepareInput = {
  organizationId: string;
  productKey: string;
  planKey: string;
  licenseType: AdminCommercialLicenseType;
  capacity: number | null;
  expiresAtIso: string | null;
  lifetime: boolean;
  reason: string;
  idempotencyKey: string;
  confirmation: boolean;
  locale?: ProductCatalogLocaleCode;
  /** Required for site-scoped products (Design Pack). */
  installationId?: string | null;
};

export type AdminCommercialProvisionPlaneAction = {
  plane: string;
  rpc: string | null;
  ready: boolean;
};

export type AdminCommercialProvisionPlan = {
  mode: "prepare";
  dryRun: true;
  organizationId: string;
  productKey: string;
  planKey: string;
  licenseType: AdminCommercialLicenseType;
  capacity: number | null;
  expiresAtIso: string | null;
  lifetime: boolean;
  reason: string;
  idempotencyKey: string;
  installationId: string | null;
  catalogProduct: AdminGrantCatalogProduct | null;
  planeAction: AdminCommercialProvisionPlaneAction;
  coreDispatch: {
    coreProductKey: string;
    licenseType: string;
    capacity: number | null;
  };
  createsStripeArtifacts: false;
  createsRevenue: false;
  executeEnabled: boolean;
  executeBlockedReasons: string[];
  auditFields: {
    actorRequired: true;
    reasonRequired: true;
    idempotencyRequired: true;
  };
};

export type AdminCommercialProvisionExecuteResult =
  | {
      ok: true;
      rpc: string;
      organizationId: string;
      productKey: string;
      planKey: string;
      capacity: number | null;
      lifetime: boolean;
      expiresAtIso: string | null;
      reason: string;
      idempotencyKey: string;
      installationId: string | null;
      createsRevenue: false;
      createsStripeArtifacts: false;
      coreArgs: {
        p_organization_id: string;
        p_product_key: string;
        p_license_type: string;
        p_capacity: number | null;
        p_expires_at: string | null;
        p_lifetime: boolean;
        p_reason: string;
        p_idempotency_key: string;
        p_installation_id?: string;
        p_source?: string;
        p_confirmation?: boolean;
      };
    }
  | { ok: false; error: string };

export function listAdminGrantCatalog(
  locale: ProductCatalogLocaleCode = "en",
): AdminGrantCatalog {
  return buildAdminGrantCatalog({ locale });
}

export function resolvePlaneAction(
  productKey: string,
  licenseType: AdminCommercialLicenseType,
): AdminCommercialProvisionPlaneAction {
  const def = getCanonicalProduct(productKey);
  const eligibility = resolveAdminGrantEligibility({
    productKey,
    moduleKey: def?.moduleKey ?? null,
    dependsOnProductKeys: [],
    category: def?.category ?? "addons",
  });

  if (productKey === "kompis_web" && licenseType === "extra_site_capacity") {
    return {
      plane: "organization_domain_license_pool",
      rpc: "admin_provision_commercial_entitlement",
      ready: true,
    };
  }

  return {
    plane: eligibility.plane,
    rpc: eligibility.rpc,
    ready:
      eligibility.status === "grantable" || eligibility.status === "site_scoped",
  };
}

export function buildAdminCommercialProvisionPlan(
  input: AdminCommercialProvisionPrepareInput,
): AdminCommercialProvisionPlan | { ok: false; error: string } {
  if (!input.confirmation) {
    return { ok: false, error: "confirmation_required" };
  }
  if (!input.organizationId.trim()) {
    return { ok: false, error: "organization_required" };
  }
  if (!input.idempotencyKey.trim() || input.idempotencyKey.trim().length < 8) {
    return { ok: false, error: "idempotency_required" };
  }
  if (!input.reason || input.reason.trim().length < 8) {
    return { ok: false, error: "reason_required" };
  }
  if (input.lifetime && input.expiresAtIso) {
    return { ok: false, error: "lifetime_and_expiry_conflict" };
  }
  if (
    input.capacity != null &&
    (!Number.isInteger(input.capacity) || input.capacity < 0 || input.capacity > 100000)
  ) {
    return { ok: false, error: "capacity_invalid" };
  }

  const catalog = buildAdminGrantCatalog({ locale: input.locale ?? "en" });
  const catalogProduct =
    catalog.products.find((p) => p.productKey === input.productKey) ?? null;
  if (!catalogProduct || catalogProduct.synthetic) {
    // Unknown / synthetic keys are not Production-grantable.
    if (!getCanonicalProduct(input.productKey)) {
      return { ok: false, error: "product_unsupported" };
    }
  }

  const product = catalogProduct ?? null;
  if (!product) {
    return { ok: false, error: "product_unsupported" };
  }
  const grantStatuses = new Set(["grantable", "site_scoped"]);
  if (!grantStatuses.has(product.eligibility.status)) {
    return {
      ok: false,
      error: product.eligibility.reasonCode ?? product.eligibility.status,
    };
  }

  const installationId =
    typeof input.installationId === "string" && input.installationId.trim()
      ? input.installationId.trim()
      : null;
  if (product.eligibility.status === "site_scoped" && !installationId) {
    return { ok: false, error: "installation_required" };
  }

  const planOption =
    product.plans.find((p) => p.planKey === input.planKey) ?? product.plans[0] ?? null;
  const capacity =
    input.capacity != null
      ? input.capacity
      : planOption?.capacity ?? null;

  const coreDispatch = mapAdminGrantToCoreDispatch({
    productKey: input.productKey,
    planKey: input.planKey || planOption?.planKey || "default",
    capacity,
    lifetime: input.lifetime,
  });

  const planeAction = resolvePlaneAction(
    coreDispatch.coreProductKey === "kompis_web" &&
      coreDispatch.licenseType === "extra_site_capacity"
      ? "kompis_web"
      : input.productKey,
    coreDispatch.licenseType,
  );

  const blocked: string[] = [];
  if (!ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED) {
    blocked.push("execute_flag_disabled");
  }
  if (!planeAction.ready) {
    blocked.push("core_rpc_not_ready");
  }
  if (planeAction.rpc == null) {
    blocked.push("product_plane_unspecified");
  }
  if (product.eligibility.status === "site_scoped" && !installationId) {
    blocked.push("installation_required");
  }

  return {
    mode: "prepare",
    dryRun: true,
    organizationId: input.organizationId.trim(),
    productKey: input.productKey,
    planKey: input.planKey || planOption?.planKey || "default",
    licenseType: coreDispatch.licenseType,
    capacity: coreDispatch.capacity,
    expiresAtIso: input.lifetime ? null : input.expiresAtIso,
    lifetime: input.lifetime,
    reason: input.reason.trim(),
    idempotencyKey: input.idempotencyKey.trim(),
    installationId,
    catalogProduct: product,
    planeAction,
    coreDispatch,
    createsStripeArtifacts: false,
    createsRevenue: false,
    executeEnabled: blocked.length === 0,
    executeBlockedReasons: blocked,
    auditFields: {
      actorRequired: true,
      reasonRequired: true,
      idempotencyRequired: true,
    },
  };
}

/**
 * Builds the authorized execute payload for Core RPC.
 * Caller must invoke admin_provision_commercial_entitlement with these args
 * under an authenticated Super Admin / platform admin session.
 */
export function adminCommercialProvisionExecute(
  plan: AdminCommercialProvisionPlan,
): AdminCommercialProvisionExecuteResult {
  if (!ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED) {
    return { ok: false, error: "execute_disabled" };
  }
  if (!plan.executeEnabled || plan.executeBlockedReasons.length > 0) {
    return { ok: false, error: plan.executeBlockedReasons[0] ?? "execute_blocked" };
  }
  if (plan.planeAction.rpc == null) {
    return { ok: false, error: "product_plane_unspecified" };
  }
  const isSiteScoped = plan.planeAction.rpc === "admin_provision_design_pack_site_entitlement";
  return {
    ok: true,
    rpc: plan.planeAction.rpc,
    organizationId: plan.organizationId,
    productKey: plan.productKey,
    planKey: plan.planKey,
    capacity: plan.capacity,
    lifetime: plan.lifetime,
    expiresAtIso: plan.expiresAtIso,
    reason: plan.reason,
    idempotencyKey: plan.idempotencyKey,
    installationId: plan.installationId,
    createsRevenue: false,
    createsStripeArtifacts: false,
    coreArgs: isSiteScoped
      ? {
          p_organization_id: plan.organizationId,
          p_product_key: plan.coreDispatch.coreProductKey,
          p_installation_id: plan.installationId ?? undefined,
          p_license_type: "admin_manual",
          p_source: "admin_manual",
          p_capacity: null,
          p_expires_at: null,
          p_lifetime: false,
          p_reason: plan.reason,
          p_idempotency_key: plan.idempotencyKey,
          p_confirmation: true,
        }
      : {
          p_organization_id: plan.organizationId,
          p_product_key: plan.coreDispatch.coreProductKey,
          p_license_type: plan.coreDispatch.licenseType,
          p_capacity: plan.coreDispatch.capacity,
          p_expires_at: plan.expiresAtIso,
          p_lifetime: plan.lifetime,
          p_reason: plan.reason,
          p_idempotency_key: plan.idempotencyKey,
        },
  };
}

export { ADMIN_COMMERCIAL_LICENSE_RPC };