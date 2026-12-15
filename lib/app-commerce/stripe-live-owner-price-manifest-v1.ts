/**
 * Owner price manifest V1 (2026-12-08) — Stripe LIVE Price IDs only.
 * Read-only authority for verification + future Core CSP bind. Not checkout activation.
 */

import type { StripePriceProof, StripeProductProof } from "./stripe-retrieve";

export type StripeLiveManifestInterval = "month" | "year" | "one_time";

export type StripeLiveOwnerManifestRow = {
  manifestKey: string;
  displayProduct: string;
  capacityLabel: string;
  interval: StripeLiveManifestInterval;
  currency: "NOK";
  unitAmountMinor: number;
  /** null = retrieve existing LIVE default via read-only inventory before bind */
  stripePriceId: string | null;
  notes?: string;
};

export const STRIPE_LIVE_OWNER_MANIFEST_V1_DATE = "2026-12-08";
export const STRIPE_LIVE_OWNER_MANIFEST_V1_EXPECTED_COUNT = 27;

export const STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1: readonly StripeLiveOwnerManifestRow[] = [
  {
    manifestKey: "sales_partner_starter_month",
    displayProduct: "Sales Partner Starter",
    capacityLabel: "10 sellers",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 49900,
    stripePriceId: "price_1Uh7ejJYPkrdM68VJQBydK4H",
    notes:
      "Owner-confirmed 2026-12-15 · LIVE RO verified prod_ViYmbLiCW9Ziyi · 49900 NOK month · active · exclusive.",
  },
  {
    manifestKey: "sales_partner_starter_year",
    displayProduct: "Sales Partner Starter",
    capacityLabel: "10 sellers",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 538900,
    stripePriceId: "price_1UkRVZJYPkrdM68VKtoetdPL",
  },
  {
    manifestKey: "sales_partner_business_month",
    displayProduct: "Sales Partner Business",
    capacityLabel: "50 sellers",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 149900,
    stripePriceId: "price_1UkRQzJYPkrdM68VBq58xn0d",
  },
  {
    manifestKey: "sales_partner_business_year",
    displayProduct: "Sales Partner Business",
    capacityLabel: "50 sellers",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 1618900,
    stripePriceId: "price_1UkRT9JYPkrdM68VqpMgtKho",
  },
  {
    manifestKey: "sales_partner_professional_month",
    displayProduct: "Sales Partner Professional",
    capacityLabel: "100 sellers",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 249900,
    stripePriceId: "price_1UkRAPJYPkrdM68VXX9MGReo",
  },
  {
    manifestKey: "sales_partner_professional_year",
    displayProduct: "Sales Partner Professional",
    capacityLabel: "100 sellers",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 2698900,
    stripePriceId: "price_1UkROgJYPkrdM68VjqUIFPMQ",
  },
  {
    manifestKey: "sales_partner_enterprise_month",
    displayProduct: "Sales Partner Enterprise",
    capacityLabel: "250 sellers",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 499900,
    stripePriceId: "price_1UkRXfJYPkrdM68VpkS5fyuA",
  },
  {
    manifestKey: "sales_partner_enterprise_year",
    displayProduct: "Sales Partner Enterprise",
    capacityLabel: "250 sellers",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 5398900,
    stripePriceId: "price_1UkRZdJYPkrdM68Vbmd2zs7y",
  },
  {
    manifestKey: "buddy_web_standard_month",
    displayProduct: "Buddy Web Standard",
    capacityLabel: "1 website",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 59900,
    stripePriceId: "price_1UkRdTJYPkrdM68Vbo2GsD5n",
  },
  {
    manifestKey: "buddy_web_standard_year",
    displayProduct: "Buddy Web Standard",
    capacityLabel: "1 website",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 599000,
    stripePriceId: "price_1UkRekJYPkrdM68VS9TtBCsH",
  },
  {
    manifestKey: "buddy_web_pro_month",
    displayProduct: "Buddy Web Pro",
    capacityLabel: "1 website",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 119900,
    stripePriceId: "price_1UkRhjJYPkrdM68VEAHGdI9j",
    notes: "Reconcile historical Buddy Web Pro price conflict with owner before publish.",
  },
  {
    manifestKey: "buddy_web_pro_year",
    displayProduct: "Buddy Web Pro",
    capacityLabel: "1 website",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 1199000,
    stripePriceId: "price_1UkRj4JYPkrdM68V9bQqVOAU",
  },
  {
    manifestKey: "buddy_web_extra_standard_month",
    displayProduct: "Buddy Web - Extra Domain (Standard)",
    capacityLabel: "+1 website",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 35940,
    stripePriceId: "price_1UkRpJJYPkrdM68V8OF35Sli",
  },
  {
    manifestKey: "buddy_web_extra_standard_year",
    displayProduct: "Buddy Web - Extra Domain (Standard)",
    capacityLabel: "+1 website",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 359400,
    stripePriceId: "price_1UkRpzJYPkrdM68VKG0yqUjR",
  },
  {
    manifestKey: "buddy_web_extra_pro_month",
    displayProduct: "Buddy Web Pro - Extra Domain",
    capacityLabel: "+1 website",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 71940,
    stripePriceId: "price_1UkRrWJYPkrdM68VhJtgAMWQ",
  },
  {
    manifestKey: "buddy_web_extra_pro_year",
    displayProduct: "Buddy Web Pro - Extra Domain",
    capacityLabel: "+1 website",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 719400,
    stripePriceId: "price_1UkRsNJYPkrdM68VA2guh8KM",
  },
  {
    manifestKey: "buddy_business_starter_month",
    displayProduct: "Buddy Business Starter",
    capacityLabel: "5 employees",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 79900,
    stripePriceId: "price_1UkS1cJYPkrdM68VXfw31KjA",
  },
  {
    manifestKey: "buddy_business_starter_year",
    displayProduct: "Buddy Business Starter",
    capacityLabel: "5 employees",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 799000,
    stripePriceId: "price_1UkS2LJYPkrdM68VRdZbE7j1",
  },
  {
    manifestKey: "buddy_business_professional_month",
    displayProduct: "Buddy Business Professional",
    capacityLabel: "15 employees",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 199900,
    stripePriceId: "price_1UkS4iJYPkrdM68Vc9LOwArM",
  },
  {
    manifestKey: "buddy_business_professional_year",
    displayProduct: "Buddy Business Professional",
    capacityLabel: "15 employees",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 1999000,
    stripePriceId: "price_1UkS63JYPkrdM68VaPI8iMXO",
  },
  {
    manifestKey: "buddy_business_business_month",
    displayProduct: "Buddy Business Business",
    capacityLabel: "50 employees",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 599900,
    stripePriceId: "price_1UkS7cJYPkrdM68ViMZtRqtM",
  },
  {
    manifestKey: "buddy_business_business_year",
    displayProduct: "Buddy Business Business",
    capacityLabel: "50 employees",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 5999000,
    stripePriceId: "price_1UkS8MJYPkrdM68VAxWx0VNx",
  },
  {
    manifestKey: "buddy_business_enterprise_month",
    displayProduct: "Buddy Business Enterprise",
    capacityLabel: "100 employees",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 1099900,
    stripePriceId: "price_1UkS9tJYPkrdM68VfzpdyXir",
  },
  {
    manifestKey: "buddy_business_enterprise_year",
    displayProduct: "Buddy Business Enterprise",
    capacityLabel: "100 employees",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 10999000,
    stripePriceId: "price_1UkSAaJYPkrdM68VrubJgKiB",
  },
  {
    manifestKey: "buddy_business_extra_employee_month",
    displayProduct: "Buddy Business - Extra Employee",
    capacityLabel: "+1 employee",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 19900,
    stripePriceId: "price_1UkSDwJYPkrdM68VrGXYFZfK",
  },
  {
    manifestKey: "buddy_business_extra_employee_year",
    displayProduct: "Buddy Business - Extra Employee",
    capacityLabel: "+1 employee",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 199000,
    stripePriceId: "price_1UkSEaJYPkrdM68V37MQDwLw",
  },
  {
    manifestKey: "design_pack_one_time",
    displayProduct: "Aipify Design Pack",
    capacityLabel: "1 website lifetime",
    interval: "one_time",
    currency: "NOK",
    unitAmountMinor: 49900,
    stripePriceId: "price_1UkRu5JYPkrdM68VKnLrnxNj",
    notes: "Verify API type=one_time and recurring=null before enable.",
  },
] as const;

export function summarizeStripeLiveOwnerManifestV1(): {
  expected: number;
  rowCount: number;
  explicitPriceIds: number;
  missingPriceIds: number;
  missingKeys: string[];
} {
  const rows = STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1;
  const missing = rows.filter((r) => !r.stripePriceId).map((r) => r.manifestKey);
  const explicit = rows.filter((r) => r.stripePriceId);
  return {
    expected: STRIPE_LIVE_OWNER_MANIFEST_V1_EXPECTED_COUNT,
    rowCount: rows.length,
    explicitPriceIds: explicit.length,
    missingPriceIds: missing.length,
    missingKeys: missing,
  };
}

/** Display-safe listing of all configured commercial price variants (no secrets). */
export type StripeLiveOwnerManifestDisplayRow = {
  manifestKey: string;
  displayProduct: string;
  capacityLabel: string;
  interval: StripeLiveManifestInterval;
  currency: "NOK";
  unitAmountMinor: number;
  hasExplicitPriceId: boolean;
  /** Masked hint only — never the full secret key. */
  priceIdHint: string | null;
  notes: string | null;
};

export function listConfiguredCommercialPriceVariantsV1(): readonly StripeLiveOwnerManifestDisplayRow[] {
  return STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.map((row) => {
    const id = row.stripePriceId;
    return {
      manifestKey: row.manifestKey,
      displayProduct: row.displayProduct,
      capacityLabel: row.capacityLabel,
      interval: row.interval,
      currency: row.currency,
      unitAmountMinor: row.unitAmountMinor,
      hasExplicitPriceId: Boolean(id),
      priceIdHint: id ? `${id.slice(0, 10)}…${id.slice(-4)}` : null,
      notes: row.notes ?? null,
    };
  });
}

export function evaluateStripeLiveManifestPriceProof(input: {
  row: StripeLiveOwnerManifestRow;
  price: StripePriceProof;
  product?: StripeProductProof;
}): { ok: true } | { ok: false; failures: string[] } {
  const failures: string[] = [];
  const { row, price } = input;
  if (!price.livemode) failures.push("price_livemode_false");
  if (!price.active) failures.push("price_inactive");
  if (row.stripePriceId && price.id !== row.stripePriceId) failures.push("price_id_mismatch");
  if (price.currency.toUpperCase() !== row.currency) failures.push("currency_mismatch");
  if (price.unitAmount !== row.unitAmountMinor) failures.push("unit_amount_mismatch");
  if (row.interval === "one_time") {
    if (price.type !== "one_time") failures.push("type_not_one_time");
    if (price.recurringInterval != null) failures.push("recurring_present_on_one_time");
  } else {
    if (price.recurringInterval !== row.interval) failures.push("interval_mismatch");
    if (price.recurringIntervalCount !== 1) failures.push("interval_count_mismatch");
  }
  if (price.taxBehavior && price.taxBehavior !== "exclusive") {
    failures.push("tax_behavior_not_exclusive");
  }
  return failures.length === 0 ? { ok: true } : { ok: false, failures };
}