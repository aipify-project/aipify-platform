import type { AppOrganizationContextState } from "@/lib/tenant/resolve-app-organization-context";

export type AppKompisAskDecision =
  | {
      ok: true;
      organizationId: string | null;
    }
  | {
      ok: false;
      status: 401 | 403;
      error: "unauthorized" | "forbidden";
    };

const TENANT_BOUND_APP_STATES = new Set<AppOrganizationContextState>([
  "ready",
  "license_inactive",
  "subscription_inactive",
  "entitlement_missing",
  "permission_missing",
]);

const PERSONAL_APP_ASK_STATES = new Set<AppOrganizationContextState>([
  "membership_missing",
  "organization_missing",
  "user_not_provisioned",
  "selection_required",
]);

/**
 * Authenticated APP users may ask Kompis without a paid company workspace.
 * Tenant knowledge is attached only when Core resolved a real organization.
 * Personal, unprovisioned, and unresolved multi-org selection never inherit
 * another tenant, first-org fallback, or client-supplied organization id.
 */
export function resolveAppKompisAskDecision(input: {
  authenticated: boolean;
  state: AppOrganizationContextState;
  organizationId: string | null;
}): AppKompisAskDecision {
  if (!input.authenticated || input.state === "unauthenticated") {
    return { ok: false, status: 401, error: "unauthorized" };
  }
  if (input.state === "access_denied" || input.state === "database_execution_error") {
    return { ok: false, status: 403, error: "forbidden" };
  }
  if (TENANT_BOUND_APP_STATES.has(input.state) && input.organizationId) {
    return { ok: true, organizationId: input.organizationId };
  }
  if (PERSONAL_APP_ASK_STATES.has(input.state) || TENANT_BOUND_APP_STATES.has(input.state)) {
    return { ok: true, organizationId: null };
  }
  return { ok: false, status: 403, error: "forbidden" };
}
