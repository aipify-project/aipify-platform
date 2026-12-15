import type { SupabaseClient } from "@supabase/supabase-js";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { getRequestAppOrganizationContext } from "@/lib/tenant/request-organization-context";
import {
  collectActiveBillableProductKeys,
  isBillableCommerceSubscription,
} from "./product-subscription-gate";

export type CommerceTenantContext = {
  userId: string;
  email: string | null;
  organizationId: string;
  customerId: string | null;
  /**
   * True when any billable (non-internal) active/trialing subscription exists.
   * Informational only — must not globally block cross-product checkout.
   */
  hasActivePaidSubscription: boolean;
  /** Catalog product keys with active billable entitlement on this customer. */
  activeBillableProductKeys: string[];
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
  let activeBillableProductKeys: string[] = [];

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
    const { data: subscriptions } = await supabase
      .from("subscriptions")
      .select("status, provider, price_amount, product_package_key, plan_key")
      .eq("customer_id", customerId);

    const rows = Array.isArray(subscriptions) ? subscriptions : [];
    activeBillableProductKeys = collectActiveBillableProductKeys(rows);
    hasActivePaidSubscription = rows.some((row) =>
      isBillableCommerceSubscription({
        status: typeof row.status === "string" ? row.status : null,
        provider: typeof row.provider === "string" ? row.provider : null,
        price_amount: typeof row.price_amount === "number" ? row.price_amount : null,
        product_package_key:
          typeof row.product_package_key === "string" ? row.product_package_key : null,
      }),
    );
  }

  return {
    userId: user.id,
    email: user.email ?? null,
    organizationId,
    customerId,
    hasActivePaidSubscription,
    activeBillableProductKeys,
  };
}
