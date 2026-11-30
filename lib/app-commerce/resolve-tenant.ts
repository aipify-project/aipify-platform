import type { SupabaseClient } from "@supabase/supabase-js";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { getRequestAppOrganizationContext } from "@/lib/tenant/request-organization-context";

export type CommerceTenantContext = {
  userId: string;
  email: string | null;
  organizationId: string;
  customerId: string | null;
  hasActivePaidSubscription: boolean;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asUuid(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * Fast org id for entitlement gates — request-scoped org context (#707), no Auth getUser().
 * Never accept organization IDs from the client body.
 */
export async function resolveCommerceOrganizationId(
  supabase: SupabaseClient,
): Promise<{ userId: string; organizationId: string } | null> {
  const user = await getAuthenticatedUserFromSession(supabase);
  if (!user) return null;
  try {
    const { context } = await getRequestAppOrganizationContext();
    const organizationId =
      typeof context.organization_id === "string" && context.organization_id.length > 0
        ? context.organization_id
        : null;
    if (!organizationId) return null;
    return { userId: user.id, organizationId };
  } catch {
    return null;
  }
}

/**
 * Resolve tenant + customer from authenticated session only.
 * Never accept organization/customer IDs from the client body.
 * Uses the same Core RPC as the rest of APP (`get_app_organization_context`).
 * No platform/membership fallback that bypasses Core tenant eligibility.
 */
export async function resolveCommerceTenantContext(
  supabase: SupabaseClient
): Promise<CommerceTenantContext | null> {
  const user = await getAuthenticatedUserFromSession(supabase);
  if (!user) return null;

  let organizationId: string | null = null;
  let customerId: string | null = null;

  try {
    const { data } = await supabase.rpc("get_app_organization_context");
    const root = asRecord(data);
    organizationId =
      asUuid(root?.organization_id) || asUuid(root?.organizationId) || null;
    customerId = asUuid(root?.customer_id) || asUuid(root?.customerId) || null;
  } catch {
    return null;
  }

  if (!organizationId) return null;

  let hasActivePaidSubscription = false;

  if (!customerId) {
    const { data: customer } = await supabase
      .from("customers")
      .select("id")
      .eq("id", organizationId)
      .limit(1)
      .maybeSingle();
    if (customer && typeof customer.id === "string") {
      customerId = customer.id;
    }
  }

  if (!customerId) {
    const { data: customerByCompany } = await supabase
      .from("customers")
      .select("id")
      .eq("company_id", organizationId)
      .limit(1)
      .maybeSingle();
    if (customerByCompany && typeof customerByCompany.id === "string") {
      customerId = customerByCompany.id;
    }
  }

  if (customerId) {
    const { data: subscription } = await supabase
      .from("subscriptions")
      .select("status")
      .eq("customer_id", customerId)
      .limit(1)
      .maybeSingle();
    const status =
      subscription && typeof subscription.status === "string" ? subscription.status : "";
    hasActivePaidSubscription = status === "active" || status === "trialing";
  }

  return {
    userId: user.id,
    email: user.email ?? null,
    organizationId,
    customerId,
    hasActivePaidSubscription,
  };
}
