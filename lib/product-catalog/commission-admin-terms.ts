/**
 * Extended commission administration terms (frequency / qualification).
 * Persisted via Core `notes` JSON on variant commission rate versions — no parallel engine.
 */

import {
  previewVariantCommissionExVat,
  type VariantIntervalCommissionRule,
} from "./variant-commission";
import type { ProductBillingInterval } from "./variants";

export type CommissionFrequency = "one_time" | "recurring";

export type CommissionQualificationTrigger =
  | "first_confirmed_payment"
  | "second_confirmed_paid_period";

export type CommissionAdminTerms = {
  frequency: CommissionFrequency;
  qualification: CommissionQualificationTrigger;
  /** Null / "ongoing" = for the active subscription; finite = period count. */
  recurringDuration: "ongoing" | number | null;
};

export type CommissionAdminTermsNotesV1 = {
  v: 1;
  frequency: CommissionFrequency;
  qualification: CommissionQualificationTrigger;
  recurringDuration: "ongoing" | number | null;
};

export const COMMISSION_ADMIN_NOTES_PREFIX = "aipify.commission_terms.v1:";

/** True only when Core notes actually encode v1 commission terms. */
export function commissionAdminTermsNotesAreEncoded(
  notes: string | null | undefined,
): boolean {
  if (!notes || !notes.startsWith(COMMISSION_ADMIN_NOTES_PREFIX)) return false;
  try {
    const raw = JSON.parse(
      notes.slice(COMMISSION_ADMIN_NOTES_PREFIX.length),
    ) as Partial<CommissionAdminTermsNotesV1>;
    return raw.v === 1;
  } catch {
    return false;
  }
}

/** Sensible defaults by interval — companies may override in the editor. */
export function defaultCommissionAdminTerms(
  interval: ProductBillingInterval,
): CommissionAdminTerms {
  if (interval === "month") {
    return {
      frequency: "one_time",
      qualification: "second_confirmed_paid_period",
      recurringDuration: null,
    };
  }
  if (interval === "year") {
    return {
      frequency: "one_time",
      qualification: "first_confirmed_payment",
      recurringDuration: null,
    };
  }
  return {
    frequency: "one_time",
    qualification: "first_confirmed_payment",
    recurringDuration: null,
  };
}

export function encodeCommissionAdminTermsNotes(
  terms: CommissionAdminTerms,
): string {
  const payload: CommissionAdminTermsNotesV1 = {
    v: 1,
    frequency: terms.frequency,
    qualification: terms.qualification,
    recurringDuration: terms.recurringDuration,
  };
  return `${COMMISSION_ADMIN_NOTES_PREFIX}${JSON.stringify(payload)}`;
}

export function decodeCommissionAdminTermsNotes(
  notes: string | null | undefined,
  interval: ProductBillingInterval,
): CommissionAdminTerms {
  const fallback = defaultCommissionAdminTerms(interval);
  if (!notes || !notes.startsWith(COMMISSION_ADMIN_NOTES_PREFIX)) return fallback;
  try {
    const raw = JSON.parse(notes.slice(COMMISSION_ADMIN_NOTES_PREFIX.length)) as Partial<CommissionAdminTermsNotesV1>;
    if (raw.v !== 1) return fallback;
    const frequency: CommissionFrequency =
      raw.frequency === "recurring" ? "recurring" : "one_time";
    const qualification: CommissionQualificationTrigger =
      raw.qualification === "second_confirmed_paid_period"
        ? "second_confirmed_paid_period"
        : "first_confirmed_payment";
    let recurringDuration: CommissionAdminTerms["recurringDuration"] = null;
    if (frequency === "recurring") {
      if (raw.recurringDuration === "ongoing" || raw.recurringDuration == null) {
        recurringDuration = "ongoing";
      } else if (typeof raw.recurringDuration === "number" && Number.isFinite(raw.recurringDuration)) {
        recurringDuration = Math.max(1, Math.floor(raw.recurringDuration));
      } else {
        recurringDuration = "ongoing";
      }
    }
    return { frequency, qualification, recurringDuration };
  } catch {
    return fallback;
  }
}

export type CommissionAdminEditorRule = VariantIntervalCommissionRule & {
  terms: CommissionAdminTerms;
};

export function attachDefaultTerms(
  rule: VariantIntervalCommissionRule | null,
  interval: ProductBillingInterval,
  notes?: string | null,
): CommissionAdminEditorRule | null {
  if (!rule) return null;
  return {
    ...rule,
    terms: decodeCommissionAdminTermsNotes(notes, interval),
  };
}

export type SellerCommissionTermsLabels = {
  oneTime: string;
  recurring: string;
  afterFirstPayment: string;
  afterSecondPayment: string;
  noCommission: string;
  notConfigured: string;
  ongoing: string;
};

/** Human-readable seller-facing summary — never invent amounts. */
export function formatSellerCommissionTermsSummary(input: {
  rule: VariantIntervalCommissionRule | null | undefined;
  terms?: CommissionAdminTerms | null;
  priceAmountMajor?: number | null;
  labels: SellerCommissionTermsLabels;
  locale?: string;
}): string {
  const { rule, labels } = input;
  if (rule == null) return labels.notConfigured;
  if (!rule.active) return labels.noCommission;

  const terms = input.terms ?? defaultCommissionAdminTerms("one_time");
  const freq =
    terms.frequency === "recurring" ? labels.recurring : labels.oneTime;
  const qualify =
    terms.qualification === "second_confirmed_paid_period"
      ? labels.afterSecondPayment
      : labels.afterFirstPayment;

  if (rule.model === "fixed") {
    const amount = rule.amountMajor ?? 0;
    if (amount === 0) return `${labels.noCommission} · ${freq}`;
    const money = formatMoney(amount, rule.currency, input.locale ?? "en");
    return `${money} — ${freq}, ${qualify}`;
  }

  const rate = rule.ratePct ?? 0;
  if (rate === 0) return `${labels.noCommission} · ${freq}`;
  const preview = previewVariantCommissionExVat({
    rule,
    priceAmountMajor: input.priceAmountMajor ?? null,
  });
  if (preview.amountMajor != null) {
    const money = formatMoney(preview.amountMajor, rule.currency, input.locale ?? "en");
    return `${rate}% (${money}) — ${freq}, ${qualify}`;
  }
  return `${rate}% — ${freq}, ${qualify}`;
}

function formatMoney(amount: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

export type CommissionRatesOverviewStats = {
  totalProducts: number;
  configuredProducts: number;
  needsSetupProducts: number;
};

/** Counts from Core presentation sections — never fabricate. */
export function buildCommissionRatesOverviewStats(
  sections: Array<{
    productKey: string;
    currentRows: Array<{ status: string }>;
  }>,
  /** Product keys known from catalog (registry ∪ Core) for total. */
  knownProductKeys: readonly string[],
): CommissionRatesOverviewStats {
  const uniqueKnown = [...new Set(knownProductKeys.filter(Boolean))];
  const configured = new Set(
    sections
      .filter((s) => s.currentRows.length > 0)
      .map((s) => s.productKey),
  );
  const total = uniqueKnown.length > 0 ? uniqueKnown.length : sections.length;
  const configuredProducts = configured.size;
  return {
    totalProducts: total,
    configuredProducts,
    needsSetupProducts: Math.max(0, total - configuredProducts),
  };
}
