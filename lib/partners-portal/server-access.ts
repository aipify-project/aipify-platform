import { cache } from "react";
import { NextResponse } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import {
  fetchCspPartnerStatusForAuthUser,
  isCspPartnerPanelStatusAllowed,
  isCspPartnerPortalStatusAllowed,
  isGrowthPortalAccessGranted,
  userHasCspPartnerAccess,
} from "@/lib/certified-sales-partner/partner-access";
import { resolvePartnersAvatarPointer } from "@/lib/partners-portal/avatar";
import {
  publicSellerApplicantPanelAccess,
  publicSellerApprovedPortalAccess,
} from "@/lib/platform/public-seller-canonical-csp";

export type PartnersPortalServerAccess =
  | { kind: "unauthorized" }
  | { kind: "denied" }
  /** Transient Core/service failure — never treat as missing seller application. */
  | { kind: "unavailable"; reason: string }
  | {
      kind: "allowed";
      source: "growth" | "csp";
      userId: string;
      supabase: SupabaseClient;
      /** Same-origin avatar pointer only — never a remote URL. */
      avatarUrl: string | null;
    };

/** Per-dependency budgets — growth must never block CSP status completion. */
const GROWTH_RPC_BUDGET_MS = 2_500;
const CSP_STATUS_BUDGET_MS = 3_000;
const CSP_OVERVIEW_FALLBACK_BUDGET_MS = 3_000;

function withBudget<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => {
      setTimeout(() => resolve(fallback), ms);
    }),
  ]);
}

type GrowthLookup =
  | { status: "granted" }
  | { status: "denied" }
  | { status: "timeout" }
  | { status: "error" };

/**
 * Server-side seller-portal gate used by the partners layout and APIs.
 * Must match `/api/partners-portal/access` — never trust the browser alone.
 *
 * Growth RPC and CSP status lookup start together, each with its own budget.
 * A hanging `get_growth_portal_access` must not mark an active CSP seller unavailable.
 *
 * Wrapped in React `cache()` so layout + page in the same RSC request share one gate.
 */
export const resolvePartnersPortalServerAccess = cache(async (): Promise<PartnersPortalServerAccess> => {
  try {
    const supabase = await createClient();
    // Cookie session only — proxy owns refresh; avoid Auth network getUser on every gate.
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) return { kind: "unauthorized" };

    const avatarUrl = resolvePartnersAvatarPointer(user.user_metadata?.avatar_url);

    const growthPromise: Promise<GrowthLookup> = Promise.resolve(supabase.rpc("get_growth_portal_access"))
      .then((result) => {
        if (result.error) return { status: "error" as const };
        if (isGrowthPortalAccessGranted(result.data)) return { status: "granted" as const };
        return { status: "denied" as const };
      })
      .catch((): GrowthLookup => ({ status: "error" }));

    const cspStatusPromise = fetchCspPartnerStatusForAuthUser(user.id);

    const [growth, cspStatus] = await Promise.all([
      withBudget(growthPromise, GROWTH_RPC_BUDGET_MS, { status: "timeout" as const }),
      withBudget(cspStatusPromise, CSP_STATUS_BUDGET_MS, null),
    ]);

    if (growth.status === "granted") {
      return { kind: "allowed", source: "growth", userId: user.id, supabase, avatarUrl };
    }

    let approvedPublicSeller = false;
    try {
      approvedPublicSeller = await publicSellerApprovedPortalAccess(user.id);
    } catch {
      // Transient canonical-profile failure must not hide a decisive CSP status.
      approvedPublicSeller = false;
    }
    if (approvedPublicSeller) {
      return { kind: "allowed", source: "growth", userId: user.id, supabase, avatarUrl };
    }

    if (isCspPartnerPortalStatusAllowed(cspStatus)) {
      return { kind: "allowed", source: "csp", userId: user.id, supabase, avatarUrl };
    }

    // Pending applicants may open status, Academy, and payout setup. Sales stay closed.
    if (isCspPartnerPanelStatusAllowed(cspStatus)) {
      return { kind: "allowed", source: "csp", userId: user.id, supabase, avatarUrl };
    }
    let applicantPanelAccess = false;
    try {
      applicantPanelAccess = await publicSellerApplicantPanelAccess(user.id);
    } catch {
      applicantPanelAccess = false;
    }
    if (applicantPanelAccess) {
      return { kind: "allowed", source: "growth", userId: user.id, supabase, avatarUrl };
    }

    // Known closed status (suspended / rejected / terminated) — deny without overview RPC.
    if (cspStatus !== null) {
      return { kind: "denied" };
    }

    // No profile row yet — fall back to overview RPC (rare path), still bounded.
    const overviewAllowed = await withBudget(
      userHasCspPartnerAccess(supabase, user.id),
      CSP_OVERVIEW_FALLBACK_BUDGET_MS,
      false,
    );
    if (overviewAllowed) {
      return { kind: "allowed", source: "csp", userId: user.id, supabase, avatarUrl };
    }

    // Both growth and CSP status timed out / errored with no decisive row — retryable.
    if (growth.status === "timeout" || growth.status === "error") {
      return { kind: "unavailable", reason: "partners_portal_gate_timeout" };
    }

    return { kind: "denied" };
  } catch {
    return { kind: "unavailable", reason: "partners_portal_gate_error" };
  }
});

/** API helper — returns 401/403 responses when seller-portal access is not granted. */
export async function requirePartnersPortalApiAccess(): Promise<
  | { ok: true; access: Extract<PartnersPortalServerAccess, { kind: "allowed" }> }
  | { ok: false; response: NextResponse }
> {
  const access = await resolvePartnersPortalServerAccess();
  if (access.kind === "unauthorized") {
    return { ok: false, response: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  }
  if (access.kind === "unavailable") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "temporarily_unavailable", reason: access.reason },
        { status: 503 },
      ),
    };
  }
  if (access.kind === "denied") {
    return { ok: false, response: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  }
  return { ok: true, access };
}

/** @deprecated Prefer `access.avatarUrl` from `resolvePartnersPortalServerAccess`. */
export async function loadPartnerAvatarFromUser(user: User | null): Promise<string | null> {
  return resolvePartnersAvatarPointer(user?.user_metadata?.avatar_url);
}
