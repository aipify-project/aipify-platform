/**
 * Unified Platform Admin commercial entitlement provisioning (V25).
 * One shared prepare/execute contract; product-specific Core planes behind the interface.
 * Execute remains fail-closed until owner YES + Core RPCs installed.
 * Feature owner: PLATFORM ADMIN. No fake Stripe revenue.
 */

import {
  ADMIN_PRODUCT_ARCHITECTURE_MATRIX,
  adminSchemaSupportsProduct,
  type AdminProductArchitectureRow,
} from "./admin-product-architecture-matrix";
import { ADMIN_COMMERCIAL_LICENSE_RPC } from "./admin-commercial-license-contract";

export const ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED = false as const;

export const ADMIN_COMMERCIAL_PROVISION_PRODUCTS = [
  "kompis_web",
  "kompis_bedrift",
  "design_pack",
  "sales_partner_commercial",
] as const;

export type AdminCommercialProvisionProductKey =
  (typeof ADMIN_COMMERCIAL_PROVISION_PRODUCTS)[number];

export type AdminCommercialLicenseType =
  | "subscription"
  | "lifetime"
  | "trial"
  | "admin_manual"
  | "extra_site_capacity";

export type AdminCommercialProvisionPrepareInput = {
  organizationId: string;
  productKey: AdminCommercialProvisionProductKey;
  licenseType: AdminCommercialLicenseType;
  capacity: number | null;
  expiresAtIso: string | null;
  lifetime: boolean;
  reason: string;
  idempotencyKey: string;
  confirmation: boolean;
};

export type AdminCommercialProvisionPlaneAction =
  | {
      plane: "sales_partner_program_licenses";
      rpc: typeof ADMIN_COMMERCIAL_LICENSE_RPC;
      ready: boolean;
    }
  | {
      plane: "organization_domain_license_pool";
      rpc: "admin_provision_domain_license_capacity";
      ready: boolean;
    }
  | {
      plane: "tenant_modules_or_product_access";
      rpc:
        | "admin_provision_product_module_access"
        | "admin_provision_commercial_entitlement";
      ready: boolean;
    }
  | {
      plane: "unspecified_requires_new_candidate";
      rpc: null;
      ready: false;
    };

export type AdminCommercialProvisionPlan = {
  mode: "prepare";
  dryRun: true;
  organizationId: string;
  productKey: AdminCommercialProvisionProductKey;
  licenseType: AdminCommercialLicenseType;
  capacity: number | null;
  expiresAtIso: string | null;
  lifetime: boolean;
  reason: string;
  idempotencyKey: string;
  architecture: AdminProductArchitectureRow | null;
  planeAction: AdminCommercialProvisionPlaneAction;
  createsStripeArtifacts: false;
  createsRevenue: false;
  executeEnabled: false;
  executeBlockedReasons: string[];
  auditFields: {
    actorRequired: true;
    reasonRequired: true;
    idempotencyRequired: true;
  };
};

export function resolvePlaneAction(
  productKey: AdminCommercialProvisionProductKey,
  licenseType: AdminCommercialLicenseType,
): AdminCommercialProvisionPlaneAction {
  if (productKey === "sales_partner_commercial") {
    return {
      plane: "sales_partner_program_licenses",
      rpc: ADMIN_COMMERCIAL_LICENSE_RPC,
      ready: adminSchemaSupportsProduct("sales_partner_commercial"),
    };
  }
  if (productKey === "kompis_web" && licenseType === "extra_site_capacity") {
    return {
      plane: "organization_domain_license_pool",
      rpc: "admin_provision_domain_license_capacity",
      // Production P4 applied — prepare may mark Core ready; execute stays flag-gated.
      ready: true,
    };
  }
  if (productKey === "design_pack") {
    return {
      plane: "tenant_modules_or_product_access",
      rpc: "admin_provision_commercial_entitlement",
      // Core product_chk excludes design_pack; site-scoped writer YES still open.
      ready: false,
    };
  }
  if (productKey === "kompis_web" || productKey === "kompis_bedrift") {
    return {
      plane: "tenant_modules_or_product_access",
      rpc: "admin_provision_commercial_entitlement",
      // Production P2 applied — prepare may mark Core ready; execute stays flag-gated.
      ready: true,
    };
  }
  return {
    plane: "unspecified_requires_new_candidate",
    rpc: null,
    ready: false,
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
  if (!ADMIN_COMMERCIAL_PROVISION_PRODUCTS.includes(input.productKey)) {
    return { ok: false, error: "product_unsupported" };
  }
  if (!input.idempotencyKey.trim()) {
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

  const architecture =
    ADMIN_PRODUCT_ARCHITECTURE_MATRIX.find((r) => r.productKey === input.productKey) ?? null;
  const planeAction = resolvePlaneAction(input.productKey, input.licenseType);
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

  return {
    mode: "prepare",
    dryRun: true,
    organizationId: input.organizationId.trim(),
    productKey: input.productKey,
    licenseType: input.licenseType,
    capacity: input.capacity,
    expiresAtIso: input.lifetime ? null : input.expiresAtIso,
    lifetime: input.lifetime,
    reason: input.reason.trim(),
    idempotencyKey: input.idempotencyKey.trim(),
    architecture,
    planeAction,
    createsStripeArtifacts: false,
    createsRevenue: false,
    executeEnabled: false,
    executeBlockedReasons: blocked,
    auditFields: {
      actorRequired: true,
      reasonRequired: true,
      idempotencyRequired: true,
    },
  };
}

export function adminCommercialProvisionExecute(
  _plan: AdminCommercialProvisionPlan,
): { ok: false; error: "execute_disabled" } {
  return { ok: false, error: "execute_disabled" };
}
