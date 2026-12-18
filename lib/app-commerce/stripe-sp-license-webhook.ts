/**
 * After Stripe signature verification: activate tenant_commercial Sales Partner license
 * when the verified object is a sales_partner_commercial purchase.
 * Fail-closed / best-effort — never throws; never invents prices or manual grants.
 */
import { createServiceRoleClient } from "@/lib/supabase/service-role";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const OFFER_LEVEL_RE =
  /^sales_partner_commercial_(starter|business|professional|enterprise)_month_nok$/i;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function metaString(meta: Record<string, unknown> | null | undefined, keys: string[]): string {
  if (!meta) return "";
  for (const key of keys) {
    const value = meta[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function resolveLicenseLevelKey(meta: Record<string, unknown> | null): string | null {
  const offer = metaString(meta, ["commerce_offer_id", "offer_id"]);
  const m = offer.match(OFFER_LEVEL_RE);
  if (m) return m[1].toLowerCase();
  const explicit = metaString(meta, ["license_level_key", "variant_key"]).toLowerCase();
  if (["starter", "business", "professional", "enterprise", "custom"].includes(explicit)) {
    return explicit;
  }
  return null;
}

/**
 * Best-effort SP commercial license activation after signature gate.
 * Requires product_key=sales_partner_commercial and configured Core level (not custom).
 */
export async function maybeActivateSalesPartnerCommercialLicenseFromAuthorizedStripe(input: {
  eventId: string;
  eventType: string;
  object: Record<string, unknown>;
}): Promise<{ attempted: boolean; applied: boolean; reason?: string; licenseId?: string }> {
  if (input.eventType !== "checkout.session.completed") {
    return { attempted: false, applied: false, reason: "event_not_checkout_completed" };
  }

  const paymentStatus = typeof input.object.payment_status === "string"
    ? input.object.payment_status
    : "";
  if (paymentStatus && paymentStatus !== "paid" && paymentStatus !== "no_payment_required") {
    return { attempted: false, applied: false, reason: "payment_not_paid" };
  }

  const meta = asRecord(input.object.metadata);
  const productKey = metaString(meta, ["product_key", "plan_key", "csp_product_key"]).toLowerCase();
  if (productKey !== "sales_partner_commercial") {
    return { attempted: false, applied: false, reason: "not_sales_partner_commercial" };
  }

  const levelKey = resolveLicenseLevelKey(meta);
  if (!levelKey) {
    return { attempted: true, applied: false, reason: "license_level_unresolved" };
  }
  if (levelKey === "custom") {
    return { attempted: true, applied: false, reason: "custom_no_auto_checkout" };
  }

  const ownerTenantId = metaString(meta, [
    "aipify_org_id",
    "csp_customer_org_id",
    "organization_id",
  ]);
  if (!ownerTenantId || !UUID_RE.test(ownerTenantId)) {
    return { attempted: true, applied: false, reason: "owner_tenant_required" };
  }

  // Membership identity is the paying Auth user. Customer/organization IDs are tenant keys.
  const ownerUserIdRaw = metaString(meta, ["aipify_auth_user_id", "auth_user_id"]);
  const ownerUserId = ownerUserIdRaw && UUID_RE.test(ownerUserIdRaw) ? ownerUserIdRaw : null;

  const sessionId = typeof input.object.id === "string" ? input.object.id : "";
  const paymentRef = input.eventId || sessionId;
  if (!paymentRef) {
    return { attempted: true, applied: false, reason: "payment_ref_required" };
  }

  const stripePriceIdRaw = metaString(meta, ["stripe_price_id", "stripePriceId"]);
  const stripePriceId =
    stripePriceIdRaw.startsWith("price_") &&
    stripePriceIdRaw !== "price_1Uh2xcJYPkrdM68VKKc4Y2hJ"
      ? stripePriceIdRaw
      : null;

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc(
      "activate_sales_partner_commercial_license_from_payment",
      {
        p_owner_tenant_id: ownerTenantId,
        p_license_level_key: levelKey,
        p_payment_ref: paymentRef,
        p_stripe_price_id: stripePriceId,
        p_owner_user_id: ownerUserId,
      }
    );
    if (error) {
      return { attempted: true, applied: false, reason: error.message || "activate_rpc_error" };
    }
    const row = asRecord(data);
    const ok = row?.ok === true;
    return {
      attempted: true,
      applied: ok,
      reason: ok ? undefined : "activate_rpc_not_ok",
      licenseId: typeof row?.license_id === "string" ? row.license_id : undefined,
    };
  } catch {
    return { attempted: true, applied: false, reason: "activate_failed" };
  }
}
