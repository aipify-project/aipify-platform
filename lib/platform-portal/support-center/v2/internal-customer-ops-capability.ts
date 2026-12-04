/**
 * Support Center V2 — exclusive Aipify Platform Support capability for the
 * extended customer-ops detail rail (install visibility, verification, secure access).
 *
 * Feature owner: PLATFORM ADMIN (/platform/support only).
 * Never expose this capability surface in APP, merchant, Growth Partners,
 * Sales Partner customer panels, or public routes.
 *
 * Fail-closed: secrets, vault reveal, and paid-work activation stay blocked
 * until separate owner YES + Core contracts exist.
 */

export const PLATFORM_SUPPORT_INTERNAL_CUSTOMER_OPS_SURFACE =
  "/platform/support" as const;

/** Explicit capability id — not granted by generic platform_admin alone. */
export const PLATFORM_SUPPORT_INTERNAL_CUSTOMER_OPS_CAPABILITY =
  "platform_support.internal_customer_ops.v2" as const;

export const PLATFORM_SUPPORT_INTERNAL_OPS_ROLES = [
  "platform_support",
  "super_admin",
] as const;

export type PlatformSupportInternalOpsRole =
  (typeof PLATFORM_SUPPORT_INTERNAL_OPS_ROLES)[number];

export type InternalCustomerOpsAccessDecision =
  | {
      ok: true;
      capability: typeof PLATFORM_SUPPORT_INTERNAL_CUSTOMER_OPS_CAPABILITY;
      role: PlatformSupportInternalOpsRole;
      /** Secure access / vault remain fail-closed until separate YES. */
      secureAccessLive: false;
      /** Paid professional-services Stripe products not published by this job. */
      professionalServicesCheckoutLive: false;
    }
  | {
      ok: false;
      code:
        | "wrong_surface"
        | "missing_role"
        | "missing_capability"
        | "inactive_assignment"
        | "unauthorized";
      message: string;
    };

export type InternalCustomerOpsActor = {
  /** pathname must start with /platform/support */
  pathname: string;
  role: string | null | undefined;
  /** Explicit assignment / employment active — never inferred from admin alone. */
  assignmentActive: boolean;
  /** Capability grant from Core IAM — false until assigned. */
  hasInternalCustomerOpsCapability: boolean;
  authenticated: boolean;
};

/**
 * Authorize the extended internal customer-ops rail.
 * Super Admin still needs the explicit capability for secret-adjacent actions.
 */
export function authorizeInternalCustomerOps(
  actor: InternalCustomerOpsActor,
): InternalCustomerOpsAccessDecision {
  if (!actor.authenticated) {
    return {
      ok: false,
      code: "unauthorized",
      message: "Sign in is required for Aipify Platform Support.",
    };
  }
  if (!actor.pathname.startsWith(PLATFORM_SUPPORT_INTERNAL_CUSTOMER_OPS_SURFACE)) {
    return {
      ok: false,
      code: "wrong_surface",
      message:
        "Internal customer operations are only available in Aipify Platform Support.",
    };
  }
  const role = String(actor.role ?? "").trim();
  if (
    !(PLATFORM_SUPPORT_INTERNAL_OPS_ROLES as readonly string[]).includes(role)
  ) {
    return {
      ok: false,
      code: "missing_role",
      message: "This Platform role cannot open internal customer operations.",
    };
  }
  if (!actor.assignmentActive) {
    return {
      ok: false,
      code: "inactive_assignment",
      message: "Internal customer operations require an active support assignment.",
    };
  }
  if (!actor.hasInternalCustomerOpsCapability) {
    return {
      ok: false,
      code: "missing_capability",
      message:
        "Internal customer operations require an explicit capability grant. Platform administrator access alone is not enough.",
    };
  }
  return {
    ok: true,
    capability: PLATFORM_SUPPORT_INTERNAL_CUSTOMER_OPS_CAPABILITY,
    role: role as PlatformSupportInternalOpsRole,
    secureAccessLive: false,
    professionalServicesCheckoutLive: false,
  };
}

/** Surfaces that must never receive the internal ops rail. */
export const INTERNAL_CUSTOMER_OPS_FORBIDDEN_SURFACES = [
  "/app/support",
  "/app/sales-partner",
  "/partners",
  "/contact",
  "/api/embed",
  "/api/install",
] as const;

export function isForbiddenInternalOpsSurface(pathname: string): boolean {
  return INTERNAL_CUSTOMER_OPS_FORBIDDEN_SURFACES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
