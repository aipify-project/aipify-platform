/**
 * Agent 1 — Platform product administration commercial Core chain.
 * Owns: price, variant, Stripe bind, license, commission contracts.
 * Agent 4 owns visual presentation / media / white-label UI (#590) — do not overwrite.
 *
 * Shopify-level fields map to Core; no SQL/RPC/flag names in UI copy.
 * Live Stripe object creation stays PREPARED_ONLY until owner YES.
 */

import {
  SALES_PARTNER_LEVEL_CAPACITY,
  type SalesPartnerLicenseLevelKey,
} from "./subscription-lifecycle";
import { validateAdminStripeBinding } from "./admin-catalog-contract";

export type CommerceBillingKind = "free" | "one_time" | "month" | "year";

export type CommercePublicationChannel = "app_buy" | "seller_info_share" | "both";

export type PlatformProductDraftInput = {
  productKey: string;
  title: string;
  description?: string | null;
  benefits?: string[];
  categoryId?: string | null;
  locales?: Partial<Record<"en" | "no" | "sv" | "da" | "pl" | "uk" | "es", { title?: string; description?: string }>>;
  variants: Array<{
    variantKey: string;
    billingKind: CommerceBillingKind;
    /** Minor units when priced; null = unpublished / not configured (≠ 0). */
    amountMinor: number | null;
    currency: string | null;
    /** Explicit 0 is valid configured zero; null means missing. */
    commissionAmountMinor: number | null;
    commissionModel: "fixed" | "percent_blocked" | "none";
    maxActiveSellers?: number | null;
    licenseLevelKey?: SalesPartnerLicenseLevelKey | null;
  }>;
  channels: CommercePublicationChannel[];
  status: "draft" | "preview" | "published" | "unpublished";
};

export type PlatformProductValidation =
  | { ok: true; publishable: boolean; blockers: string[] }
  | { ok: false; publishable: false; blockers: string[] };

export type PlatformStripeBindPlan = {
  allowedNow: false;
  reason: "live_stripe_create_requires_owner_yes";
  requiresRetrieveProof: true;
  immutablePriceVersioning: true;
  existingSubscriptionsSilentChangeForbidden: true;
};

/** Fail-closed validation before Core persist / publish. */
export function validatePlatformProductDraft(input: PlatformProductDraftInput): PlatformProductValidation {
  const blockers: string[] = [];
  const key = input.productKey?.trim() ?? "";
  if (!key || !/^[a-z][a-z0-9_]{1,63}$/.test(key)) {
    blockers.push("product_key_invalid");
  }
  if (!input.title?.trim()) blockers.push("title_required");
  if (!Array.isArray(input.variants) || input.variants.length === 0) {
    blockers.push("variant_required");
  }

  for (const v of input.variants ?? []) {
    if (!v.variantKey?.trim()) blockers.push("variant_key_required");
    if (v.billingKind !== "free") {
      if (v.amountMinor === null) {
        // Missing price is OK for draft; blocks publish only.
      } else if (!Number.isInteger(v.amountMinor) || v.amountMinor < 0) {
        blockers.push("amount_minor_invalid");
      }
      if (v.amountMinor != null && (!v.currency || v.currency.trim().length !== 3)) {
        blockers.push("currency_required_with_price");
      }
    }
    if (v.commissionModel === "percent_blocked") {
      // Legacy draft marker — percent settlement is activated; treat as configured percent.
    }
    if (
      v.commissionAmountMinor != null &&
      (!Number.isInteger(v.commissionAmountMinor) || v.commissionAmountMinor < 0)
    ) {
      blockers.push("commission_amount_invalid");
    }
    if (v.licenseLevelKey === "custom" && v.billingKind !== "free" && v.amountMinor != null) {
      blockers.push("custom_level_no_auto_price");
    }
  }

  if (input.status === "published") {
    for (const v of input.variants) {
      if (v.billingKind === "free") continue;
      if (v.amountMinor == null) blockers.push("published_requires_configured_price");
      if (v.licenseLevelKey && v.licenseLevelKey !== "custom") {
        const expected = SALES_PARTNER_LEVEL_CAPACITY[v.licenseLevelKey];
        if (
          expected.monthlyNokExVat != null &&
          v.billingKind === "month" &&
          v.currency?.toUpperCase() === "NOK" &&
          v.amountMinor != null &&
          v.amountMinor !== expected.monthlyNokExVat * 100
        ) {
          blockers.push(`sp_level_amount_mismatch:${v.licenseLevelKey}`);
        }
      }
    }
    if (!input.channels.includes("app_buy") && !input.channels.includes("both")) {
      // Seller-only publish is valid for info/share.
    }
  }

  const hardFail = blockers.some(
    (b) =>
      b === "product_key_invalid" ||
      b === "title_required" ||
      b === "variant_required" ||
      b === "amount_minor_invalid" ||
      b === "custom_level_no_auto_price",
  );

  if (hardFail) return { ok: false, publishable: false, blockers };

  const publishBlockers = blockers.filter(
    (b) =>
      b === "published_requires_configured_price" ||
      b === "currency_required_with_price" ||
      b.startsWith("sp_level_amount_mismatch"),
  );

  if (input.status === "published" && publishBlockers.length > 0) {
    return { ok: false, publishable: false, blockers: publishBlockers };
  }

  return {
    ok: true,
    publishable: input.status === "published" && publishBlockers.length === 0,
    blockers,
  };
}

/** Stripe create/bind plan — never executes live creates in V8. */
export function planPlatformStripeProductBind(_input: {
  productKey: string;
  stripeProductId?: string | null;
  stripePriceId?: string | null;
  expectedEnvironment: "test" | "live";
}): PlatformStripeBindPlan {
  return {
    allowedNow: false,
    reason: "live_stripe_create_requires_owner_yes",
    requiresRetrieveProof: true,
    immutablePriceVersioning: true,
    existingSubscriptionsSilentChangeForbidden: true,
  };
}

export function assertStripeBindBeforeCorePublish(input: {
  levelKey: SalesPartnerLicenseLevelKey;
  stripePriceId: string | null;
  stripeProductId: string | null;
  proven: {
    livemode: boolean;
    currency: string;
    unitAmountMinor: number;
    interval: string;
    productId: string;
  } | null;
  expectedEnvironment: "test" | "live";
}): { ok: true } | { ok: false; error: string } {
  const result = validateAdminStripeBinding({
    levelKey: input.levelKey,
    stripePriceId: input.stripePriceId,
    stripeProductId: input.stripeProductId,
    proven: input.proven,
    expectedEnvironment: input.expectedEnvironment,
  });
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}

/** APP Buy/Upgrade vs seller Info/Share — derived from channels + purchasable. */
export function resolveCatalogSurfaceActions(input: {
  channels: CommercePublicationChannel[];
  purchasable: boolean;
  checkoutGateOpen: boolean;
}): { appAction: "buy" | "upgrade" | "hidden"; sellerAction: "info_share" | "hidden" } {
  const appChannel =
    input.channels.includes("app_buy") || input.channels.includes("both");
  const sellerChannel =
    input.channels.includes("seller_info_share") || input.channels.includes("both");
  return {
    appAction:
      appChannel && input.purchasable && input.checkoutGateOpen ? "buy" : "hidden",
    sellerAction: sellerChannel ? "info_share" : "hidden",
  };
}

export const PLATFORM_PRODUCT_ADMIN_WRITES_ACTIVATED = false as const;
