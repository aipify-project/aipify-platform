import { buildCanonicalNavContracts } from "@/lib/app-portal/canonical-nav/contract";
import { organizationRoleAllows } from "@/lib/tenant/organization-role";
import { APP_MENU_CAPABILITY_CONTRACT_VERSION } from "./version";
import type {
  AppCapabilityState,
  AppMenuCapability,
  AppMenuCapabilityBundle,
  AppMenuCapabilityLoadContext,
} from "./types";

function roleAllows(required: "any" | "owner_admin" | "manager_plus", role: string | null): boolean {
  return organizationRoleAllows(required, role);
}

function resolveOne(
  contract: ReturnType<typeof buildCanonicalNavContracts>[number],
  ctx: AppMenuCapabilityLoadContext
): AppMenuCapability {
  const capabilityId = contract.id;

  if (contract.readiness === "foundation") {
    return {
      capabilityId,
      state: "foundation",
      visibleInNavigation: false,
      usable: false,
      reasonCode: "foundation_hidden",
    };
  }
  if (contract.readiness === "disabled") {
    return {
      capabilityId,
      state: "disabled",
      visibleInNavigation: false,
      usable: false,
      reasonCode: "disabled_hidden",
    };
  }
  if (contract.readiness === "preview") {
    return {
      capabilityId,
      state: "available",
      visibleInNavigation: false,
      usable: false,
      reasonCode: "preview_catalog_only",
    };
  }

  if (!roleAllows(contract.requiredRole, ctx.role)) {
    return {
      capabilityId,
      state: "disabled",
      visibleInNavigation: false,
      usable: false,
      reasonCode: "unauthorized_role",
    };
  }

  if (contract.requiredPermissionKeys?.length) {
    const allowed = contract.requiredPermissionKeys.some(
      (key) => ctx.permissionGranted.get(key) === true
    );
    if (!allowed) {
      return {
        capabilityId,
        state: "disabled",
        visibleInNavigation: false,
        usable: false,
        reasonCode: "permission_denied",
      };
    }
  }

  if (contract.requiredEntitlement === "business_packs") {
    const hasRevoked = ctx.revokedPackKeys.size > 0 && ctx.activePackKeys.size === 0;
    if (hasRevoked) {
      return {
        capabilityId,
        state: "revoked",
        visibleInNavigation: false,
        usable: false,
        reasonCode: "pack_revoked",
      };
    }
    if (ctx.pendingPackKeys.size > 0 && ctx.activePackKeys.size === 0) {
      return {
        capabilityId,
        state: "pending",
        visibleInNavigation: false,
        usable: false,
        reasonCode: "pack_pending",
      };
    }
    const featureOn = ctx.featureEnabled.get("business_packs") !== false;
    if (!featureOn && ctx.activePackKeys.size === 0) {
      return {
        capabilityId,
        state: "available",
        visibleInNavigation: false,
        usable: false,
        reasonCode: "pack_not_active",
      };
    }
  } else if (contract.requiredEntitlement === "website_kompis") {
    // Job 62 control plane: require explicit tenant_modules enable — fail closed on unknown.
    if (ctx.activeModuleKeys.has("__website_kompis_denied__")) {
      return {
        capabilityId,
        state: "available",
        visibleInNavigation: false,
        usable: false,
        reasonCode: "feature_not_entitled",
      };
    }
    if (!ctx.activeModuleKeys.has("website_kompis")) {
      return {
        capabilityId,
        state: "available",
        visibleInNavigation: false,
        usable: false,
        reasonCode: "module_status_unknown",
      };
    }
  } else if (contract.requiredEntitlement === "kompis_bedrift") {
    if (
      ctx.activeModuleKeys.has("__kompis_bedrift_denied__") ||
      !ctx.activeModuleKeys.has("kompis_bedrift")
    ) {
      return {
        capabilityId,
        state: "available",
        visibleInNavigation: false,
        usable: false,
        reasonCode: ctx.activeModuleKeys.has("__kompis_bedrift_denied__")
          ? "feature_not_entitled"
          : "module_status_unknown",
      };
    }
  } else if (contract.requiredFeatureKey) {
    const enabled = ctx.featureEnabled.get(contract.requiredFeatureKey);
    if (enabled === false) {
      return {
        capabilityId,
        state: "available",
        visibleInNavigation: false,
        usable: false,
        reasonCode: "feature_not_entitled",
      };
    }
  }

  // Tenant commercial Sales Partner compact module vs seller personal/workspace.
  // Seller personal + company menus are available to Growth Partners (CSP) and/or commercial.
  if (capabilityId.startsWith("salesPartner")) {
    const commercialOk =
      ctx.salesPartnerCommercialAuthorized === true ||
      // Backward-compatible: older callers only set the combined flag.
      (ctx.salesPartnerCommercialAuthorized === undefined &&
        ctx.salesPartnerAuthorized === true);
    const growthOk = ctx.growthPartnersAuthorized === true;
    const sellerWorkspaceId =
      capabilityId.startsWith("salesPartnerSeller") ||
      capabilityId.startsWith("salesPartnerMy") ||
      capabilityId.startsWith("salesPartnerWorkspace") ||
      capabilityId === "salesPartnerPartnerMarketplace";
    const allowed = sellerWorkspaceId ? commercialOk || growthOk : commercialOk;
    if (!allowed) {
      return {
        capabilityId,
        state: "available",
        visibleInNavigation: false,
        usable: false,
        reasonCode: "partner_not_authorized",
      };
    }
  }

  // Growth Partners (Aipify CSP) — independent program entry.
  if (capabilityId === "growthPartnersHome") {
    if (ctx.growthPartnersAuthorized !== true) {
      return {
        capabilityId,
        state: "available",
        visibleInNavigation: false,
        usable: false,
        reasonCode: "partner_not_authorized",
      };
    }
  }

  if (contract.visibilityPolicy === "catalog_only") {
    return {
      capabilityId,
      state: "available",
      visibleInNavigation: false,
      usable: false,
      reasonCode: "catalog_only",
    };
  }

  const state: AppCapabilityState =
    contract.requiredFeatureKey || contract.requiredEntitlement ? "active" : "included";

  return {
    capabilityId,
    state,
    visibleInNavigation: true,
    usable: true,
    reasonCode: "visible",
  };
}

/**
 * Pure Core resolver — authoritative visibility decisions.
 * Unknown capability ids are never emitted as visible.
 */
export function resolveAppMenuCapabilityBundle(
  ctx: AppMenuCapabilityLoadContext
): AppMenuCapabilityBundle {
  const capabilities: AppMenuCapability[] = [];
  const seen = new Set<string>();

  for (const contract of buildCanonicalNavContracts()) {
    if (seen.has(contract.id)) continue;
    seen.add(contract.id);
    capabilities.push(resolveOne(contract, ctx));
  }

  return {
    organizationId: ctx.organizationId ?? "",
    userId: ctx.userId ?? "",
    role: ctx.role ?? "",
    version: APP_MENU_CAPABILITY_CONTRACT_VERSION,
    capabilities,
    generatedAt: new Date().toISOString(),
  };
}

/** Fail-closed minimal allowlist when resolver cannot load entitlements. */
export const FAIL_CLOSED_SAFE_CAPABILITY_IDS = [
  "appDashboard",
  "workspaceDashboard",
  "softwareStore",
  "supportTickets",
  "accountNotifications",
  "accountSubscription",
  "accountInvoices",
  "accountProfile",
] as const;

export function buildFailClosedAppMenuCapabilityBundle(input: {
  organizationId: string | null;
  userId: string | null;
  role: string | null;
}): AppMenuCapabilityBundle {
  const safe = new Set<string>(FAIL_CLOSED_SAFE_CAPABILITY_IDS);
  const capabilities: AppMenuCapability[] = buildCanonicalNavContracts().map((contract) => {
    const roleOk = roleAllows(contract.requiredRole, input.role);
    const allowed =
      safe.has(contract.id) && contract.readiness === "operational" && roleOk;
    return {
      capabilityId: contract.id,
      state: allowed ? "included" : contract.readiness === "foundation" ? "foundation" : "disabled",
      visibleInNavigation: allowed,
      usable: allowed,
      reasonCode: allowed
        ? "fail_closed_safe"
        : !roleOk
          ? "unauthorized_role"
          : "fail_closed_hidden",
    };
  });

  return {
    organizationId: input.organizationId ?? "",
    userId: input.userId ?? "",
    role: input.role ?? "",
    version: APP_MENU_CAPABILITY_CONTRACT_VERSION,
    capabilities,
    generatedAt: new Date().toISOString(),
  };
}

export function getVisibleCapabilityIds(bundle: AppMenuCapabilityBundle): Set<string> {
  return new Set(
    bundle.capabilities
      .filter((item) => item.visibleInNavigation && item.usable)
      .map((item) => item.capabilityId)
  );
}

export function isCapabilityAllowed(
  bundle: AppMenuCapabilityBundle,
  capabilityId: string
): boolean {
  const match = bundle.capabilities.find((item) => item.capabilityId === capabilityId);
  if (!match) return false;
  return match.visibleInNavigation === true && match.usable === true;
}
