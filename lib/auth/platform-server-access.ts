import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { sanitizeNextPath } from "@/lib/auth/safe-next-path";
import { getTwoFactorStatusForSession } from "@/lib/auth/two-factor/api";
import {
  buildMfaEnrollPath,
  buildMfaVerifyPath,
} from "@/lib/auth/two-factor/mfa-portal-routing";
import type { TwoFactorStatus } from "@/lib/auth/two-factor";
import {
  classifyPrivilegedPlatformRequest,
  isPlatformPrivilegedPortalValue,
  isPlatformPrivilegedScopeValue,
  isPrivilegedPlatformApiPath,
  listPlatformPrivilegedInventory,
  type ClassifyPrivilegedPlatformRequestInput,
  type PlatformPrivilegedClassification,
} from "@/lib/auth/platform-privileged-request";
import { PLATFORM_ADMIN_ROUTE } from "@/lib/portals/routes";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";
import { createClient } from "@/lib/supabase/server";

export type PlatformAccessDenyReason =
  | "unauthenticated"
  | "forbidden"
  | "needs_enrollment"
  | "needs_verification";

export type PlatformAccessEvaluation =
  | { allowed: true; status: TwoFactorStatus }
  | { allowed: false; reason: PlatformAccessDenyReason };

export class PlatformAuthGuardUnavailableError extends Error {
  constructor(message = "Platform auth guard unavailable") {
    super(message);
    this.name = "PlatformAuthGuardUnavailableError";
  }
}

export {
  classifyPrivilegedPlatformRequest,
  isPlatformPrivilegedPortalValue,
  isPlatformPrivilegedScopeValue,
  isPrivilegedPlatformApiPath,
  listPlatformPrivilegedInventory,
};
export type { ClassifyPrivilegedPlatformRequestInput, PlatformPrivilegedClassification };

export function authGuardUnavailableResponse(): NextResponse {
  return NextResponse.json({ error: "auth_guard_unavailable" }, { status: 503 });
}

export async function evaluatePlatformPrivilegedAccess(
  supabase: SupabaseClient,
): Promise<PlatformAccessEvaluation> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { allowed: false, reason: "unauthenticated" };
  }

  const profile = await getPlatformProfile(supabase);
  if (!profile) {
    return { allowed: false, reason: "forbidden" };
  }

  let status: TwoFactorStatus | null;
  try {
    status = await getTwoFactorStatusForSession(supabase);
  } catch {
    throw new PlatformAuthGuardUnavailableError();
  }

  if (!status) {
    // Authenticated platform actor with a missing 2FA status payload is not
    // "logged out". Treating it as unauthenticated sends /platform →
    // /login?next=/platform while updateSession bounces session holders back
    // to /platform (Safari: "Load cannot follow more than 20 redirections").
    throw new PlatformAuthGuardUnavailableError("two_factor_status_unavailable");
  }

  // Approved policy: Platform/SUPER MFA is mandatory and must match Core
  // user_requires_two_factor / get_two_factor_status. Enrollment and
  // verification routes stay exempt so authorized administrators keep a
  // secure path. Never invent session_verified / AAL2.
  if (status.needs_enrollment) {
    return { allowed: false, reason: "needs_enrollment" };
  }
  if (status.needs_verification && status.required) {
    return { allowed: false, reason: "needs_verification" };
  }
  if (status.required && status.enabled && !status.session_verified) {
    return { allowed: false, reason: "needs_verification" };
  }

  return { allowed: true, status };
}

/**
 * Step-up for critical security / financial Platform operations.
 * When Authenticator is enrolled, require a truthful session_verified mark.
 * Never invents AAL2. When Authenticator is not enrolled, email OTP session is enough.
 */
export async function evaluatePlatformStepUpAccess(
  supabase: SupabaseClient,
): Promise<PlatformAccessEvaluation> {
  const base = await evaluatePlatformPrivilegedAccess(supabase);
  if (!base.allowed) {
    return base;
  }

  if (base.status.enabled && !base.status.session_verified) {
    return { allowed: false, reason: "needs_verification" };
  }

  return base;
}

export async function evaluatePlatformAdminAal2IfApplicable(
  supabase: SupabaseClient,
): Promise<PlatformAccessEvaluation | null> {
  const profile = await getPlatformProfile(supabase);
  if (!profile) {
    return null;
  }
  return evaluatePlatformPrivilegedAccess(supabase);
}

function mapEvaluationToApiResponse(
  evaluation: Extract<PlatformAccessEvaluation, { allowed: false }>,
): NextResponse {
  switch (evaluation.reason) {
    case "unauthenticated":
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    case "forbidden":
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    case "needs_enrollment":
    case "needs_verification":
      return NextResponse.json({ error: "mfa_required" }, { status: 403 });
  }
}

export async function guardPrivilegedPlatformApi(
  supabase: SupabaseClient,
): Promise<NextResponse | null> {
  let evaluation: PlatformAccessEvaluation;
  try {
    evaluation = await evaluatePlatformPrivilegedAccess(supabase);
  } catch (error) {
    if (error instanceof PlatformAuthGuardUnavailableError) {
      return authGuardUnavailableResponse();
    }
    throw error;
  }

  if (evaluation.allowed) {
    return null;
  }

  return mapEvaluationToApiResponse(evaluation);
}

export async function guardPlatformAdminAal2IfApplicable(
  supabase: SupabaseClient,
): Promise<NextResponse | null> {
  let evaluation: PlatformAccessEvaluation | null;
  try {
    evaluation = await evaluatePlatformAdminAal2IfApplicable(supabase);
  } catch (error) {
    if (error instanceof PlatformAuthGuardUnavailableError) {
      return authGuardUnavailableResponse();
    }
    throw error;
  }

  if (!evaluation) {
    return null;
  }

  if (evaluation.allowed) {
    return null;
  }

  return mapEvaluationToApiResponse(evaluation);
}

export async function guardPlatformStepUpApi(
  supabase: SupabaseClient,
): Promise<NextResponse | null> {
  let evaluation: PlatformAccessEvaluation;
  try {
    evaluation = await evaluatePlatformStepUpAccess(supabase);
  } catch (error) {
    if (error instanceof PlatformAuthGuardUnavailableError) {
      return authGuardUnavailableResponse();
    }
    throw error;
  }

  if (evaluation.allowed) {
    return null;
  }

  return mapEvaluationToApiResponse(evaluation);
}

export async function guardPrivilegedPlatformApiByClassification(
  supabase: SupabaseClient,
  classification: PlatformPrivilegedClassification,
): Promise<NextResponse | null> {
  if (!classification.privileged) {
    return null;
  }

  if (classification.kind === "platform_admin_if") {
    return guardPlatformAdminAal2IfApplicable(supabase);
  }

  if (classification.kind === "platform_step_up") {
    return guardPlatformStepUpApi(supabase);
  }

  return guardPrivilegedPlatformApi(supabase);
}

export async function guardPrivilegedPlatformApiRequest(
  input: ClassifyPrivilegedPlatformRequestInput,
  supabase: SupabaseClient,
): Promise<NextResponse | null> {
  const classification = classifyPrivilegedPlatformRequest(input);
  return guardPrivilegedPlatformApiByClassification(supabase, classification);
}

export async function guardPrivilegedPlatformPortalSession(
  supabase: SupabaseClient,
  portal: string,
): Promise<NextResponse | null> {
  if (!isPlatformPrivilegedPortalValue(portal)) {
    return null;
  }
  return guardPrivilegedPlatformApi(supabase);
}

export async function guardPrivilegedPlatformScopeSession(
  supabase: SupabaseClient,
  scope: string,
): Promise<NextResponse | null> {
  if (!isPlatformPrivilegedScopeValue(scope)) {
    return null;
  }
  return guardPrivilegedPlatformApi(supabase);
}

export async function requirePlatformServerAccess(
  nextPath: string = PLATFORM_ADMIN_ROUTE,
): Promise<TwoFactorStatus> {
  const supabase = await createClient();
  const safeNext = sanitizeNextPath(nextPath) ?? PLATFORM_ADMIN_ROUTE;

  let evaluation: PlatformAccessEvaluation;
  try {
    evaluation = await evaluatePlatformPrivilegedAccess(supabase);
  } catch (error) {
    if (error instanceof PlatformAuthGuardUnavailableError) {
      // Fail closed without bouncing to /login (session may already exist).
      redirect("/app/command-center");
    }
    throw error;
  }

  if (evaluation.allowed) {
    return evaluation.status;
  }

  switch (evaluation.reason) {
    case "unauthenticated":
      redirect(`/login?next=${encodeURIComponent(safeNext)}`);
    case "forbidden":
      redirect("/app/command-center");
    case "needs_enrollment":
      redirect(buildMfaEnrollPath(safeNext, "platform"));
    case "needs_verification":
      redirect(buildMfaVerifyPath(safeNext, "platform"));
  }
}
