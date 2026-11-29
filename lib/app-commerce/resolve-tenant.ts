import type { SupabaseClient } from "@supabase/supabase-js";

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
 * Resolve tenant + customer from authenticated session only.
 * Never accept organization/customer IDs from the client body.
 * Uses the same Core RPC as the rest of APP (`get_app_organization_context`).
 */
export async function resolveCommerceTenantContext(
  supabase: SupabaseClient
): Promise<CommerceTenantContext | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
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
    organizationId = null;
    customerId = null;
  }

  // Fallback when Core org context omits organization_id (e.g. platform company).
  if (!organizationId) {
    const { data: appUser } = await supabase
      .from("users")
      .select("id")
      .eq("auth_user_id", user.id)
      .limit(1)
      .maybeSingle();
    const appUserId = appUser && typeof appUser.id === "string" ? appUser.id : null;
    if (appUserId) {
      const { data: membership } = await supabase
        .from("organization_users")
        .select("organization_id")
        .eq("user_id", appUserId)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();
      if (membership && typeof membership.organization_id === "string") {
        organizationId = membership.organization_id;
      }
    }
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
