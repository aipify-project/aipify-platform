/**
 * Seller-facing commission qualification display.
 * Aipify catalog may use encoded Core notes or Aipify program interval rules.
 * Merchant catalogs must never inherit Aipify second-period defaults.
 */

import {
  commissionAdminTermsNotesAreEncoded,
  decodeCommissionAdminTermsNotes,
} from "@/lib/product-catalog/commission-admin-terms";
import type { ProductBillingInterval } from "@/lib/product-catalog/variants";
import type { ProductEarningTrigger } from "./product-commission-register";

export type SellerEarningTriggerResolution = {
  trigger: ProductEarningTrigger;
  authoritative: boolean;
};

function triggerFromAdminTerms(notes: string, interval: ProductBillingInterval): ProductEarningTrigger {
  const terms = decodeCommissionAdminTermsNotes(notes, interval);
  if (terms.frequency === "recurring") return "every_qualifying_payment";
  if (terms.qualification === "second_confirmed_paid_period") {
    return "second_distinct_paid_period";
  }
  return "first_confirmed_payment";
}

/** Aipify program qualification from Core commission-rules: month waits for period 2. */
export function aipifyProgramEarningTrigger(
  interval: ProductBillingInterval,
): ProductEarningTrigger {
  return interval === "month" ? "second_distinct_paid_period" : "first_confirmed_payment";
}

export function resolveAipifySellerEarningTrigger(input: {
  notes: string | null | undefined;
  interval: ProductBillingInterval;
}): SellerEarningTriggerResolution {
  if (commissionAdminTermsNotesAreEncoded(input.notes)) {
    return {
      trigger: triggerFromAdminTerms(input.notes as string, input.interval),
      authoritative: true,
    };
  }
  return {
    trigger: aipifyProgramEarningTrigger(input.interval),
    authoritative: true,
  };
}

const MERCHANT_TRIGGERS = new Set<ProductEarningTrigger>([
  "first_confirmed_payment",
  "second_distinct_paid_period",
  "every_qualifying_payment",
]);

export function resolveMerchantSellerEarningTrigger(
  value: unknown,
): SellerEarningTriggerResolution {
  if (typeof value === "string" && MERCHANT_TRIGGERS.has(value as ProductEarningTrigger)) {
    return { trigger: value as ProductEarningTrigger, authoritative: true };
  }
  return { trigger: "first_confirmed_payment", authoritative: false };
}
