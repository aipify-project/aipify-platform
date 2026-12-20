import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { resolvePartnersPortalServerAccess } from "@/lib/partners-portal/server-access";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";
import { getRequestAppOrganizationContext } from "@/lib/tenant/request-organization-context";
import type { UserRole } from "@/lib/tenant/types";
import { resolveAppKompisAskDecision } from "./resolve-ask-access-policy";
import type { PlatformKompisWorkspace } from "./scope";

export type PlatformKompisAskAccess =
  | {
      ok: true;
      workspace: PlatformKompisWorkspace;
      organizationId: string | null;
      programScopeId: string | null;
      userRole: UserRole;
      isPlatformOperator: boolean;
    }
  | {
      ok: false;
      status: 401 | 403 | 503;
      error: "unauthorized" | "forbidden" | "workspace_mismatch" | "temporarily_unavailable";
    };

/**
 * Server-derived workspace access. Client workspace hint is advisory only —
 * never grant a higher-privilege workspace from the browser body alone.
 */
export async function resolvePlatformKompisAskAccess(input: {
  supabase: SupabaseClient;
  requestedWorkspace: PlatformKompisWorkspace;
}): Promise<PlatformKompisAskAccess> {
  const requested = input.requestedWorkspace;

  // Public website (aipify.ai marketing) — anonymous Platform Kompis Core with
  // public_aipify audience only. Never escalate to authenticated workspaces.
  if (requested === "public") {
    return {
      ok: true,
      workspace: "public",
      organizationId: null,
      programScopeId: null,
      userRole: "read_only",
      isPlatformOperator: false,
    };
  }

  const {
    data: { user },
  } = await input.supabase.auth.getUser();
  if (!user) {
    return { ok: false, status: 401, error: "unauthorized" };
  }

  if (requested === "platform" || requested === "support") {
    const profile = await getPlatformProfile(input.supabase);
    if (!profile) {
      return { ok: false, status: 403, error: "forbidden" };
    }
    const workspace: PlatformKompisWorkspace =
      profile.role === "platform_support" ? "support" : "platform";
    // Client may not escalate support → platform aggregates beyond role.
    if (requested === "platform" && profile.role === "platform_support") {
      return {
        ok: true,
        workspace: "support",
        organizationId: null,
        programScopeId: null,
        userRole: "support",
        isPlatformOperator: true,
      };
    }
    return {
      ok: true,
      workspace,
      organizationId: null,
      programScopeId: null,
      userRole: profile.role === "platform_support" ? "support" : "admin",
      isPlatformOperator: true,
    };
  }

  if (requested === "growth_partner" || requested === "merchant_sales_partner") {
    const access = await resolvePartnersPortalServerAccess();
    if (access.kind === "unauthorized") {
      return { ok: false, status: 401, error: "unauthorized" };
    }
    if (access.kind === "unavailable") {
      return { ok: false, status: 503, error: "temporarily_unavailable" };
    }
    if (access.kind === "denied") {
      return { ok: false, status: 403, error: "forbidden" };
    }
    const workspace: PlatformKompisWorkspace =
      access.source === "growth" ? "growth_partner" : "merchant_sales_partner";
    // Bound to actual partner source — never cross growth ↔ merchant scopes.
    return {
      ok: true,
      workspace,
      organizationId: null,
      programScopeId: access.userId,
      userRole: "staff",
      isPlatformOperator: false,
    };
  }

  if (requested === "app") {
    const { context } = await getRequestAppOrganizationContext();
    // Personal APP accounts without a company, paused license, and unresolved
    // workspace selection must still reach Kompis. Tenant knowledge stays
    // fail-closed unless Core resolved a real organization id.
    const decision = resolveAppKompisAskDecision({
      authenticated: context.authenticated,
      state: context.state,
      organizationId: context.organization_id,
    });
    if (!decision.ok) {
      return decision;
    }
    const rawRole = context.organization_role ?? context.user_role ?? "staff";
    const role: UserRole =
      rawRole === "owner" ||
      rawRole === "admin" ||
      rawRole === "support" ||
      rawRole === "staff" ||
      rawRole === "read_only"
        ? rawRole
        : "staff";
    return {
      ok: true,
      workspace: "app",
      organizationId: decision.organizationId,
      programScopeId: null,
      userRole: decision.organizationId ? role : "read_only",
      isPlatformOperator: false,
    };
  }

  return { ok: false, status: 403, error: "forbidden" };
}
