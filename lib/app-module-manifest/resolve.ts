import type { AppMenuCapabilityBundle } from "@/lib/core/app-menu-capability/types";
import { getVisibleCapabilityIds } from "@/lib/core/app-menu-capability/resolve";
import { APP_SOFTWARE_MODULE_MANIFESTS } from "./registry";
import type {
  ModuleEntitlementState,
  ModuleManifest,
  ResolvedModuleAccess,
} from "./types";

export type ResolveModuleAccessInput = {
  bundle: AppMenuCapabilityBundle;
  /**
   * @deprecated Prefer salesPartnerCommercialAuthorized — kept for older call sites.
   * When commercial flag is omitted, this maps to commercial Sales Partner entitlement.
   */
  salesPartnerAuthorized?: boolean;
  /** Paid tenant commercial Sales Partner — Mine produkter / APP module card. */
  salesPartnerCommercialAuthorized?: boolean;
  /** Growth Partners (Aipify CSP) — independent of commercial license. */
  growthPartnersAuthorized?: boolean;
  /** Optional setup signals — never invent; omit when unknown. */
  webNeedsSetup?: boolean;
};

function readinessBlocksAccess(manifest: ModuleManifest): boolean {
  return manifest.readiness === "hidden" || manifest.readiness === "inactive";
}

function stateForTenantModule(
  entitled: boolean,
  needsSetup: boolean | undefined
): ModuleEntitlementState {
  if (!entitled) return "not_entitled";
  if (needsSetup === true) return "setup_required";
  return "active";
}

/**
 * Resolve which software modules the organization may see in Mine Produkter / dashboard.
 * Capability ids remain the sole menu allowlist for route children.
 */
export function resolveSoftwareModuleAccess(
  input: ResolveModuleAccessInput
): ResolvedModuleAccess[] {
  const allowed = getVisibleCapabilityIds(input.bundle);
  const commercialAuthorized =
    input.salesPartnerCommercialAuthorized === true ||
    (input.salesPartnerCommercialAuthorized === undefined &&
      input.salesPartnerAuthorized === true);
  const growthAuthorized = input.growthPartnersAuthorized === true;

  return APP_SOFTWARE_MODULE_MANIFESTS.map((manifest) => {
    if (readinessBlocksAccess(manifest)) {
      return {
        moduleKey: manifest.moduleKey,
        entitled: false,
        state: "not_ready" as const,
        openHref: null,
      };
    }

    if (manifest.accessPolicy === "partner_identity") {
      const entitled = commercialAuthorized;
      return {
        moduleKey: manifest.moduleKey,
        entitled,
        state: entitled
          ? ("active" as const)
          : commercialAuthorized === false ||
              input.salesPartnerCommercialAuthorized === false ||
              input.salesPartnerAuthorized === false
            ? ("not_entitled" as const)
            : ("unknown" as const),
        openHref: entitled ? manifest.canonicalRoute : null,
      };
    }

    if (manifest.accessPolicy === "growth_partner_identity") {
      const entitled = growthAuthorized;
      return {
        moduleKey: manifest.moduleKey,
        entitled,
        state: entitled
          ? ("active" as const)
          : input.growthPartnersAuthorized === false
            ? ("not_entitled" as const)
            : ("unknown" as const),
        openHref: entitled ? manifest.canonicalRoute : null,
      };
    }

    if (manifest.accessPolicy === "tenant_module") {
      const primaryNavIds = manifest.menuChildren
        .filter((c) => c.primaryNav !== false)
        .map((c) => c.navId);
      const entitled = primaryNavIds.some((id) => allowed.has(id));
      return {
        moduleKey: manifest.moduleKey,
        entitled,
        state: stateForTenantModule(
          entitled,
          manifest.moduleKey === "website_kompis" ? input.webNeedsSetup : undefined
        ),
        openHref: entitled ? manifest.canonicalRoute : null,
      };
    }

    return {
      moduleKey: manifest.moduleKey,
      entitled: false,
      state: "not_entitled",
      openHref: null,
    };
  });
}

export function entitledSoftwareModules(
  input: ResolveModuleAccessInput
): ModuleManifest[] {
  const resolved = resolveSoftwareModuleAccess(input);
  const entitledKeys = new Set(
    resolved.filter((r) => r.entitled).map((r) => r.moduleKey)
  );
  return APP_SOFTWARE_MODULE_MANIFESTS.filter((m) => entitledKeys.has(m.moduleKey));
}
