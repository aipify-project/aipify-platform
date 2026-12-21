import {
  parseAppOrganizationContext,
  type AppOrganizationContext,
  type AppOrganizationContextState,
} from "@/lib/tenant/resolve-app-organization-context";

export type OrganizationContextSidebarLabels = {
  contextLoading: string;
  contextUnavailable: string;
  organizationMissing: string;
  notAssigned: string;
  statusActive: string;
  statusGrace: string;
  statusPaused: string;
  /** Core missing-subscription maps to paused — sidebar must not present that as a real pause. */
  statusUnknown: string;
  notConfigured: string;
  /** Seller/growth workspace — not an APP Business subscription seat. */
  sellerProgram: string;
  sellerRoleGrowthPartner: string;
  sellerRoleCertified: string;
  sellerStatusActive: string;
  sellerApplicationPendingProgram: string;
  sellerApplicationPendingStatus: string;
  sellerApplicantAccountType: string;
  sellerAccountType: string;
  sellerStatusApproved: string;
  sellerStatusCertificationRequired: string;
  sellerStatus: string;
  sellerCertification: string;
  sellerCertificationRemaining: string;
  sellerCertificationComplete: string;
  sellerStatusBlocked: string;
};

export type PersonalSellerSidebarJourney = {
  stage: "pending" | "approved_training" | "certified" | "blocked";
  certificationStatus?: string | null;
};

export type ProfileOrganizationFallback = {
  companyName: string;
  isPlatform: boolean;
};

export type OrganizationContextFetchResult =
  | { ok: true; context: AppOrganizationContext }
  | { ok: false; reason: "http" | "network" };

export type SidebarOrganizationDisplayPhase =
  | "loading"
  | "ready"
  | "transient_error"
  | "organization_missing";

export type SidebarOrganizationDisplay = {
  phase: SidebarOrganizationDisplayPhase;
  workspaceName: string;
  licensedTo: string;
  planName: string;
  statusLabel: string;
  certificationLabel?: string | null;
  sellerJourneyActive?: boolean;
};

const RETRY_DELAYS_MS = [0, 350, 900] as const;

const ADMIN_ORG_ROLES = new Set(["owner", "admin", "administrator", "organization_owner"]);

export function isRealOrganizationMissingState(
  state: AppOrganizationContextState | null | undefined,
): boolean {
  return (
    state === "organization_missing" ||
    state === "membership_missing" ||
    state === "selection_required" ||
    state === "user_not_provisioned"
  );
}

export function isTransientOrganizationContext(context: AppOrganizationContext): boolean {
  if (context.state === "database_execution_error") {
    return true;
  }
  if (context.state === "access_denied" && context.has_organization_membership) {
    return true;
  }
  if (
    context.state !== "ready" &&
    !isRealOrganizationMissingState(context.state) &&
    (context.has_customer || context.has_organization_membership)
  ) {
    return true;
  }
  return false;
}

export function hasStableCustomerOrganizationContext(context: AppOrganizationContext): boolean {
  if (isRealOrganizationMissingState(context.state)) {
    return false;
  }
  if (context.state === "ready") {
    return context.has_customer === true || context.has_organization_membership === true;
  }
  // Transient Core failures are not stable identity/license truth.
  if (context.state === "database_execution_error") {
    return false;
  }
  return (
    isTransientOrganizationContext(context) &&
    (context.has_customer === true || context.has_organization_membership === true)
  );
}

export function resolveProfileOrganizationFallback(
  profile: ProfileOrganizationFallback | null | undefined,
): { workspaceName: string; licensedTo: string } | null {
  if (!profile?.companyName?.trim() || profile.isPlatform) {
    return null;
  }
  const name = profile.companyName.trim();
  return { workspaceName: name, licensedTo: name };
}

export function resolveOrganizationWorkspaceName(
  context: AppOrganizationContext,
  profileFallback: ProfileOrganizationFallback | null | undefined,
): string | null {
  const fromContext = context.workspace_name?.trim() || context.licensed_to?.trim() || null;
  if (fromContext) {
    return fromContext;
  }
  return resolveProfileOrganizationFallback(profileFallback)?.workspaceName ?? null;
}

export function resolveOrganizationLicensedTo(
  context: AppOrganizationContext,
  profileFallback: ProfileOrganizationFallback | null | undefined,
): string | null {
  const fromContext = context.licensed_to?.trim() || context.workspace_name?.trim() || null;
  if (fromContext) {
    return fromContext;
  }
  return resolveProfileOrganizationFallback(profileFallback)?.licensedTo ?? null;
}

const GROWTH_OR_SELLER_ORG_ROLES = new Set([
  "growth_partner",
  "growth",
  "csp",
  "certified_sales_partner",
  "sales_partner",
]);

/**
 * Core `get_app_organization_context` defaults plan_name to "Business" and
 * `resolve_license_service_status` returns "paused" when no subscription row exists.
 * That is not a real billing pause — treat as unconfigured for sidebar display.
 */
export function isPhantomUnsubscribedAppLicense(context: AppOrganizationContext): boolean {
  const plan = (context.plan_name ?? "").trim().toLowerCase();
  const license = (context.license_status ?? "").trim().toLowerCase();
  const role = (context.organization_role ?? "").trim().toLowerCase();
  if (GROWTH_OR_SELLER_ORG_ROLES.has(role)) {
    // Seller/growth workspaces do not require a paid APP Business seat.
    if (license === "active" && context.has_app_access === true) return false;
    return (
      license === "paused" ||
      context.state === "subscription_inactive" ||
      (plan === "business" && context.has_app_access !== true)
    );
  }
  if (context.state !== "subscription_inactive" && license !== "paused") {
    return false;
  }
  // Default SQL plan label with no app access — missing subscription, not a paused Business seat.
  return plan === "business" && context.has_app_access !== true;
}

function resolveSellerRoleLabel(
  context: AppOrganizationContext,
  labels: Pick<
    OrganizationContextSidebarLabels,
    "sellerProgram" | "sellerRoleGrowthPartner" | "sellerRoleCertified"
  >,
): string {
  const role = (context.organization_role ?? "").trim().toLowerCase();
  if (role === "growth_partner" || role === "growth") {
    return labels.sellerRoleGrowthPartner;
  }
  if (role === "csp" || role === "certified_sales_partner") {
    return labels.sellerRoleCertified;
  }
  if (role === "sales_partner") {
    return labels.sellerProgram;
  }
  return labels.sellerProgram;
}

export function isSellerWorkspaceRole(context: AppOrganizationContext): boolean {
  const role = (context.organization_role ?? "").trim().toLowerCase();
  return GROWTH_OR_SELLER_ORG_ROLES.has(role);
}

export function resolveOrganizationStatusLabel(
  context: AppOrganizationContext,
  labels: Pick<
    OrganizationContextSidebarLabels,
    | "organizationMissing"
    | "statusActive"
    | "statusGrace"
    | "statusPaused"
    | "statusUnknown"
    | "notConfigured"
    | "sellerStatusActive"
  >,
): string {
  if (isRealOrganizationMissingState(context.state)) {
    return labels.organizationMissing;
  }

  // Active seller/growth membership — show seller status, never APP subscription pause.
  if (isSellerWorkspaceRole(context) && isPhantomUnsubscribedAppLicense(context)) {
    return labels.sellerStatusActive;
  }

  if (isPhantomUnsubscribedAppLicense(context)) {
    return labels.notConfigured;
  }

  const licenseStatus = context.license_status?.trim();
  if (licenseStatus === "grace_period") {
    return labels.statusGrace;
  }
  if (licenseStatus === "paused") {
    return labels.statusPaused;
  }
  if (licenseStatus === "active") {
    return labels.statusActive;
  }
  if (context.state === "subscription_inactive") {
    return labels.statusPaused;
  }
  if (context.has_customer || context.has_organization_membership) {
    return labels.statusActive;
  }
  return labels.organizationMissing;
}

export function resolveOrganizationPlanLabel(
  context: AppOrganizationContext,
  labels: Pick<
    OrganizationContextSidebarLabels,
    | "notAssigned"
    | "notConfigured"
    | "sellerProgram"
    | "sellerRoleGrowthPartner"
    | "sellerRoleCertified"
  >,
): string {
  if (isSellerWorkspaceRole(context) && isPhantomUnsubscribedAppLicense(context)) {
    return resolveSellerRoleLabel(context, labels);
  }
  if (isPhantomUnsubscribedAppLicense(context)) {
    return labels.notAssigned;
  }
  return context.plan_name?.trim() || labels.notAssigned;
}

export function resolveSidebarOrganizationDisplay(input: {
  phase: SidebarOrganizationDisplayPhase;
  context: AppOrganizationContext | null;
  profileFallback: ProfileOrganizationFallback | null | undefined;
  labels: OrganizationContextSidebarLabels;
  sellerApplicationPending?: boolean;
  personalSellerJourney?: PersonalSellerSidebarJourney | null;
}): SidebarOrganizationDisplay {
  const { phase, context, profileFallback, labels } = input;

  if (phase === "loading") {
    return {
      phase,
      workspaceName: labels.contextLoading,
      licensedTo: labels.contextLoading,
      planName: labels.contextLoading,
      statusLabel: labels.contextLoading,
    };
  }

  if (phase === "transient_error") {
    return {
      phase,
      workspaceName: labels.contextUnavailable,
      licensedTo: labels.contextUnavailable,
      planName: labels.contextUnavailable,
      statusLabel: labels.contextUnavailable,
    };
  }

  if (phase === "organization_missing") {
    return {
      phase: "organization_missing",
      workspaceName: labels.organizationMissing,
      licensedTo: labels.organizationMissing,
      planName: labels.notAssigned,
      statusLabel: labels.organizationMissing,
    };
  }

  if (!context) {
    const profileNames = resolveProfileOrganizationFallback(profileFallback);
    if (profileNames) {
      return {
        phase: "ready",
        workspaceName: profileNames.workspaceName,
        licensedTo: profileNames.licensedTo,
        planName: labels.notAssigned,
        statusLabel: labels.statusActive,
      };
    }
    return {
      phase: "organization_missing",
      workspaceName: labels.organizationMissing,
      licensedTo: labels.organizationMissing,
      planName: labels.notAssigned,
      statusLabel: labels.organizationMissing,
    };
  }

  const workspaceName = resolveOrganizationWorkspaceName(context, profileFallback);
  const licensedTo = resolveOrganizationLicensedTo(context, profileFallback);
  const paidPlan = Boolean(context.plan_name?.trim()) && context.has_app_access === true;
  const journey =
    input.personalSellerJourney ??
    (input.sellerApplicationPending ? { stage: "pending" as const } : null);
  const sellerOnly = Boolean(journey) && !paidPlan;
  const certificationComplete = ["passed", "certified", "verified"].includes(
    (journey?.certificationStatus ?? "").trim().toLowerCase(),
  );

  let planName = resolveOrganizationPlanLabel(context, labels);
  let statusLabel = resolveOrganizationStatusLabel(context, labels);
  let certificationLabel: string | null = null;
  if (sellerOnly && journey) {
    if (journey.stage === "pending") {
      planName = labels.sellerApplicantAccountType;
      statusLabel = labels.sellerApplicationPendingStatus;
    } else {
      planName = labels.sellerAccountType;
      statusLabel =
        journey.stage === "blocked"
          ? labels.sellerStatusBlocked
          : journey.stage === "approved_training" && !certificationComplete
            ? labels.sellerStatusCertificationRequired
            : labels.sellerStatusApproved;
      certificationLabel = certificationComplete
        ? labels.sellerCertificationComplete
        : labels.sellerCertificationRemaining;
    }
  }

  return {
    phase: "ready",
    workspaceName: workspaceName ?? labels.organizationMissing,
    licensedTo: licensedTo ?? labels.organizationMissing,
    planName,
    statusLabel,
    certificationLabel,
    sellerJourneyActive: sellerOnly,
  };
}

export function resolveSidebarPhaseAfterFetch(input: {
  fetchResult: OrganizationContextFetchResult;
  context: AppOrganizationContext | null;
  profileFallback: ProfileOrganizationFallback | null | undefined;
}): SidebarOrganizationDisplayPhase {
  const { fetchResult, context, profileFallback } = input;

  if (!fetchResult.ok || !context) {
    return resolveProfileOrganizationFallback(profileFallback) ? "ready" : "transient_error";
  }

  if (isRealOrganizationMissingState(context.state)) {
    return "organization_missing";
  }

  if (hasStableCustomerOrganizationContext(context)) {
    return "ready";
  }

  return resolveProfileOrganizationFallback(profileFallback) ? "ready" : "transient_error";
}

export function shouldRetryOrganizationContextFetch(input: {
  fetchResult: OrganizationContextFetchResult;
  context: AppOrganizationContext | null;
  attemptIndex: number;
  maxAttempts: number;
}): boolean {
  if (input.attemptIndex >= input.maxAttempts - 1) {
    return false;
  }
  if (!input.fetchResult.ok || !input.context) {
    return true;
  }
  return isTransientOrganizationContext(input.context);
}

export async function fetchOrganizationContextWithRetry(input: {
  fetchImpl?: typeof fetch;
  maxAttempts?: number;
} = {}): Promise<{
  fetchResult: OrganizationContextFetchResult;
  context: AppOrganizationContext | null;
}> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const maxAttempts = input.maxAttempts ?? RETRY_DELAYS_MS.length;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const delay = RETRY_DELAYS_MS[attempt] ?? RETRY_DELAYS_MS.at(-1)!;
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    try {
      const response = await fetchImpl("/api/app/organization-context", { cache: "no-store" });
      if (!response.ok) {
        if (
          shouldRetryOrganizationContextFetch({
            fetchResult: { ok: false, reason: "http" },
            context: null,
            attemptIndex: attempt,
            maxAttempts,
          })
        ) {
          continue;
        }
        return { fetchResult: { ok: false, reason: "http" }, context: null };
      }

      const context = parseAppOrganizationContext(await response.json());
      const fetchResult: OrganizationContextFetchResult = { ok: true, context };
      if (
        shouldRetryOrganizationContextFetch({
          fetchResult,
          context,
          attemptIndex: attempt,
          maxAttempts,
        })
      ) {
        continue;
      }
      return { fetchResult, context };
    } catch {
      if (attempt >= maxAttempts - 1) {
        return { fetchResult: { ok: false, reason: "network" }, context: null };
      }
    }
  }

  return { fetchResult: { ok: false, reason: "network" }, context: null };
}

export function isAdminOrganizationRole(role: string | null | undefined): boolean {
  if (!role) {
    return false;
  }
  return ADMIN_ORG_ROLES.has(role.toLowerCase());
}

export function shouldCacheOrganizationSidebarContext(context: AppOrganizationContext): boolean {
  return (
    context.state === "ready" &&
    Boolean(context.workspace_name?.trim() || context.licensed_to?.trim()) &&
    (context.has_customer === true || context.has_organization_membership === true)
  );
}
