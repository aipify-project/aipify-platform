/**
 * Platform admin — Sales Partner commercial catalog CRUD contract.
 * Core is source of truth; Stripe IDs bind only after server retrieve proof.
 */

import {
  SALES_PARTNER_LEVEL_CAPACITY,
  type SalesPartnerLicenseLevelKey,
} from "./subscription-lifecycle";

export type AdminCatalogLevelRow = {
  levelKey: SalesPartnerLicenseLevelKey;
  maxActiveSellers: number | null;
  monthlyNokExVat: number | null;
  stripeProductId: string | null;
  stripePriceId: string | null;
  publicationStatus: "draft" | "published" | "unpublished";
  autoCheckout: boolean;
};

export type AdminCatalogUpsertRequest = {
  levelKey: SalesPartnerLicenseLevelKey;
  maxActiveSellers?: number | null;
  monthlyNokExVat?: number | null;
  stripeProductId?: string | null;
  stripePriceId?: string | null;
  publicationStatus?: "draft" | "published" | "unpublished";
};

export type AdminCatalogUpsertResult =
  | { ok: true; row: AdminCatalogLevelRow }
  | {
      ok: false;
      error:
        | "unauthorized"
        | "forbidden"
        | "custom_no_auto_price"
        | "stripe_binding_unproven"
        | "livemode_mismatch"
        | "amount_mismatch"
        | "currency_mismatch"
        | "interval_mismatch"
        | "core_rpc_error";
      message: string;
    };

/** Fail-closed guards before Core upsert of Stripe bindings. */
export function validateAdminStripeBinding(input: {
  levelKey: SalesPartnerLicenseLevelKey;
  stripePriceId: string | null | undefined;
  stripeProductId: string | null | undefined;
  proven?: {
    livemode: boolean;
    currency: string;
    unitAmountMinor: number;
    interval: string;
    productId: string;
  } | null;
  expectedEnvironment: "test" | "live";
}): AdminCatalogUpsertResult | { ok: true; continue: true } {
  if (input.levelKey === "custom") {
    if (input.stripePriceId || input.stripeProductId) {
      return {
        ok: false,
        error: "custom_no_auto_price",
        message: "Custom level has null price and no auto-checkout.",
      };
    }
    return { ok: true, continue: true };
  }

  if (!input.stripePriceId && !input.stripeProductId) {
    return { ok: true, continue: true };
  }

  if (!input.proven) {
    return {
      ok: false,
      error: "stripe_binding_unproven",
      message: "Server must retrieve Stripe price/product before Core bind.",
    };
  }

  const wantLive = input.expectedEnvironment === "live";
  if (input.proven.livemode !== wantLive) {
    return {
      ok: false,
      error: "livemode_mismatch",
      message: wantLive
        ? "Live environment requires livemode=true Stripe objects."
        : "Staging/Sandbox requires livemode=false Stripe objects.",
    };
  }

  if (input.proven.currency.toUpperCase() !== "NOK") {
    return {
      ok: false,
      error: "currency_mismatch",
      message: "Sales Partner catalog is NOK only.",
    };
  }

  if (input.proven.interval !== "month") {
    return {
      ok: false,
      error: "interval_mismatch",
      message: "Sales Partner catalog is monthly only until YES_ANNUAL_BILLING.",
    };
  }

  const expected = SALES_PARTNER_LEVEL_CAPACITY[input.levelKey].monthlyNokExVat;
  if (expected != null && input.proven.unitAmountMinor !== expected * 100) {
    return {
      ok: false,
      error: "amount_mismatch",
      message: `Expected ${expected * 100} minor units for ${input.levelKey}.`,
    };
  }

  if (
    input.stripeProductId &&
    input.proven.productId !== input.stripeProductId
  ) {
    return {
      ok: false,
      error: "stripe_binding_unproven",
      message: "Retrieved price.product does not match supplied product id.",
    };
  }

  return { ok: true, continue: true };
}

export function defaultAdminCatalogRows(): AdminCatalogLevelRow[] {
  return (Object.keys(SALES_PARTNER_LEVEL_CAPACITY) as SalesPartnerLicenseLevelKey[]).map(
    (levelKey) => {
      const cap = SALES_PARTNER_LEVEL_CAPACITY[levelKey];
      return {
        levelKey,
        maxActiveSellers: cap.maxActiveSellers,
        monthlyNokExVat: cap.monthlyNokExVat,
        stripeProductId: null,
        stripePriceId: null,
        publicationStatus: levelKey === "custom" ? "draft" : "published",
        autoCheckout: cap.autoCheckout,
      };
    },
  );
}
