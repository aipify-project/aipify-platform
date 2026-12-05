/**
 * Shared Platform Finance metric read contract (Finance Center + Platform Dashboard).
 * One economy engine — no duplicate MRR/ARR calculations in panels.
 * Definition version must match Core: finance_metrics_v1_20261205
 */

export const PLATFORM_FINANCE_METRICS_DEFINITION_VERSION = "finance_metrics_v1_20261205" as const;

/** Invoice register read-model definition (Agent 1/2 shared). Requires Core RPC after separate SQL YES. */
export const PLATFORM_FINANCE_INVOICE_REGISTER_DEFINITION_VERSION =
  "finance_invoice_register_v1_20261205" as const;

export const PLATFORM_FINANCE_MRR_DEFINITION =
  "MRR is normalized recurring SaaS subscription value; annual divided by 12; excludes lifetime, one-time, free, internal platform-own, and Sales Partner paid license activations.";

export const PLATFORM_FINANCE_CASH_VS_ACCOUNTING_NOTE =
  "Gross collected cash from confirmed Stripe evt_ payments is not accounting revenue and is not MRR.";

export const PLATFORM_FINANCE_FX_NOTE =
  "Currencies are never mixed. Cross-currency totals require a separate approved FX contract.";

export const PLATFORM_FINANCE_INVOICE_PLACEHOLDER_NOTE =
  "Manual Lifetime placeholder invoices (KID-PLACEHOLDER / null Stripe payment id) are entitlement documents, not verified Stripe cash.";

export const PLATFORM_FINANCE_MRR_SNAPSHOT_NOTE =
  "MRR/ARR trend series use immutable daily snapshots only. Days without a snapshot stay unavailable. Verified zero is an empty captured day, not missing data. Lifetime, SPA one-time, and invoice placeholders are excluded.";

export type PlatformFinanceInvoiceRecordClass =
  | "verified_stripe_cash"
  | "manual_lifetime_placeholder"
  | "entitlement_document"
  | "other_manual";

export type FinanceMetricState = "value" | "unavailable";

export type PlatformFinanceMrrPayload = {
  definitionVersion: string;
  asOf: string | null;
  mrrState: FinanceMetricState;
  mrrReason: string | null;
  mrrByCurrency: Record<string, number>;
  arrByCurrency: Record<string, number>;
  eligibleSubscriptionCount: number | null;
  mrrDefinition: string;
  cashVsAccountingNote: string;
  fxNote: string;
  /** True when Core RPC missing / not yet applied — panels must show Unavailable, not invent. */
  coreContractMissing: boolean;
};

export type PlatformFinanceSeriesRow = {
  currency: string;
  bucketStart: string;
  value: number;
  source: string;
  definitionVersion?: string;
};

export type PlatformFinanceSeriesPayload = {
  definitionVersion: string;
  metric: string;
  grain: string;
  from: string | null;
  to: string | null;
  state: FinanceMetricState;
  reason: string | null;
  rows: PlatformFinanceSeriesRow[];
  note: string | null;
  cashVsAccountingNote: string | null;
  fxNote: string | null;
  coreContractMissing: boolean;
};

export type PlatformFinanceSeriesMetric = "gross_collected_cash" | "mrr" | "arr";
export type PlatformFinanceSeriesGrain = "month" | "day";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asCurrencyMap(value: unknown): Record<string, number> {
  const row = asRecord(value);
  if (!row) return {};
  const out: Record<string, number> = {};
  for (const [key, raw] of Object.entries(row)) {
    const currency = key.trim().toUpperCase();
    const amount = typeof raw === "number" ? raw : Number(raw);
    if (!currency || !Number.isFinite(amount)) continue;
    out[currency] = amount;
  }
  return out;
}

export function unavailableMrrPayload(reason: string): PlatformFinanceMrrPayload {
  return {
    definitionVersion: PLATFORM_FINANCE_METRICS_DEFINITION_VERSION,
    asOf: null,
    mrrState: "unavailable",
    mrrReason: reason,
    mrrByCurrency: {},
    arrByCurrency: {},
    eligibleSubscriptionCount: null,
    mrrDefinition: PLATFORM_FINANCE_MRR_DEFINITION,
    cashVsAccountingNote: PLATFORM_FINANCE_CASH_VS_ACCOUNTING_NOTE,
    fxNote: PLATFORM_FINANCE_FX_NOTE,
    coreContractMissing: reason === "recurring_subscription_mrr_feed_not_wired",
  };
}

export function parsePlatformFinanceMrrPayload(raw: unknown): PlatformFinanceMrrPayload {
  const row = asRecord(raw);
  if (!row) return unavailableMrrPayload("recurring_subscription_mrr_feed_not_wired");

  const mrrStateRaw = typeof row.mrr_state === "string" ? row.mrr_state : "";
  const mrrState: FinanceMetricState = mrrStateRaw === "value" ? "value" : "unavailable";
  const mrrByCurrency = asCurrencyMap(row.mrr_by_currency);
  const arrByCurrency = asCurrencyMap(row.arr_by_currency);
  const countRaw = row.eligible_subscription_count;
  const eligibleSubscriptionCount =
    typeof countRaw === "number" && Number.isFinite(countRaw)
      ? countRaw
      : countRaw == null
        ? null
        : Number(countRaw);

  return {
    definitionVersion:
      typeof row.definition_version === "string" && row.definition_version
        ? row.definition_version
        : PLATFORM_FINANCE_METRICS_DEFINITION_VERSION,
    asOf: typeof row.as_of === "string" ? row.as_of : null,
    mrrState,
    mrrReason: typeof row.mrr_reason === "string" ? row.mrr_reason : null,
    mrrByCurrency,
    arrByCurrency:
      Object.keys(arrByCurrency).length > 0
        ? arrByCurrency
        : Object.fromEntries(
            Object.entries(mrrByCurrency).map(([currency, amount]) => [
              currency,
              Math.round(amount * 12 * 100) / 100,
            ]),
          ),
    eligibleSubscriptionCount:
      eligibleSubscriptionCount != null && Number.isFinite(eligibleSubscriptionCount)
        ? eligibleSubscriptionCount
        : null,
    mrrDefinition:
      typeof row.mrr_definition === "string" && row.mrr_definition
        ? row.mrr_definition
        : PLATFORM_FINANCE_MRR_DEFINITION,
    cashVsAccountingNote:
      typeof row.cash_vs_accounting_note === "string" && row.cash_vs_accounting_note
        ? row.cash_vs_accounting_note
        : PLATFORM_FINANCE_CASH_VS_ACCOUNTING_NOTE,
    fxNote:
      typeof row.fx_note === "string" && row.fx_note ? row.fx_note : PLATFORM_FINANCE_FX_NOTE,
    coreContractMissing: false,
  };
}

export function unavailableSeriesPayload(
  metric: string,
  reason: string,
): PlatformFinanceSeriesPayload {
  return {
    definitionVersion: PLATFORM_FINANCE_METRICS_DEFINITION_VERSION,
    metric,
    grain: "month",
    from: null,
    to: null,
    state: "unavailable",
    reason,
    rows: [],
    note: null,
    cashVsAccountingNote: PLATFORM_FINANCE_CASH_VS_ACCOUNTING_NOTE,
    fxNote: PLATFORM_FINANCE_FX_NOTE,
    coreContractMissing: reason === "metric_series_feed_not_wired",
  };
}

export function parsePlatformFinanceSeriesPayload(raw: unknown): PlatformFinanceSeriesPayload {
  const row = asRecord(raw);
  if (!row) return unavailableSeriesPayload("unknown", "metric_series_feed_not_wired");

  const stateRaw = typeof row.state === "string" ? row.state : "";
  const state: FinanceMetricState = stateRaw === "value" ? "value" : "unavailable";
  const rowsRaw = Array.isArray(row.rows) ? row.rows : [];
  const rows: PlatformFinanceSeriesRow[] = [];
  for (const entry of rowsRaw) {
    const item = asRecord(entry);
    if (!item) continue;
    const currency = typeof item.currency === "string" ? item.currency.trim().toUpperCase() : "";
    const bucketStart =
      typeof item.bucket_start === "string"
        ? item.bucket_start
        : item.bucket_start != null
          ? String(item.bucket_start)
          : "";
    const value = typeof item.value === "number" ? item.value : Number(item.value);
    if (!currency || !bucketStart || !Number.isFinite(value)) continue;
    rows.push({
      currency,
      bucketStart,
      value,
      source: typeof item.source === "string" ? item.source : "payment_events",
      definitionVersion:
        typeof item.definition_version === "string" ? item.definition_version : undefined,
    });
  }

  return {
    definitionVersion:
      typeof row.definition_version === "string" && row.definition_version
        ? row.definition_version
        : PLATFORM_FINANCE_METRICS_DEFINITION_VERSION,
    metric: typeof row.metric === "string" ? row.metric : "unknown",
    grain: typeof row.grain === "string" ? row.grain : "month",
    from: typeof row.from === "string" ? row.from : row.from != null ? String(row.from) : null,
    to: typeof row.to === "string" ? row.to : row.to != null ? String(row.to) : null,
    state,
    reason: typeof row.reason === "string" ? row.reason : null,
    rows,
    note: typeof row.note === "string" ? row.note : null,
    cashVsAccountingNote:
      typeof row.cash_vs_accounting_note === "string" ? row.cash_vs_accounting_note : null,
    fxNote: typeof row.fx_note === "string" ? row.fx_note : null,
    coreContractMissing: false,
  };
}

/** Display helper — never mix currencies; show Unavailable when state unavailable. */
export function formatCurrencyMapDisplay(
  map: Record<string, number>,
  state: FinanceMetricState,
  unavailable: string,
  formatMoney: (amount: number, currency: string) => string | null,
): string {
  if (state !== "value") return unavailable;
  const entries = Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) {
    // Verified empty recurring set — numeric zero without inventing a currency.
    return "0";
  }
  const parts = entries
    .map(([currency, amount]) => formatMoney(amount, currency))
    .filter(Boolean) as string[];
  return parts.length > 0 ? parts.join(" · ") : unavailable;
}

export type PlatformFinanceInvoiceRegisterRow = {
  rowId: string;
  source: string;
  documentNumber: string | null;
  status: string | null;
  currency: string | null;
  amountMajor: number | null;
  organizationId: string | null;
  subscriptionId: string | null;
  providerPaymentId: string | null;
  kidNumber: string | null;
  issuedAt: string | null;
  paidAt: string | null;
  createdAt: string | null;
  recordClass: PlatformFinanceInvoiceRecordClass | string;
  providerEventId: string | null;
  stripeInvoiceId: string | null;
  stripeSubscriptionId: string | null;
  definitionVersion: string;
};

export type PlatformFinanceInvoiceRegisterPayload = {
  definitionVersion: string;
  verifiedCashOnly: boolean;
  state: FinanceMetricState;
  rows: PlatformFinanceInvoiceRegisterRow[];
  coreContractMissing: boolean;
  placeholderNote: string;
  cashVsAccountingNote: string;
  fxNote: string;
};

/** Heuristic for stored invoice rows when classification RPC is not in the list payload. */
export function inferStoredInvoiceEconomicClass(input: {
  kidNumber?: string | null;
  providerPaymentId?: string | null;
}): PlatformFinanceInvoiceRecordClass {
  const kid = typeof input.kidNumber === "string" ? input.kidNumber : "";
  const provider = typeof input.providerPaymentId === "string" ? input.providerPaymentId : "";
  if (kid.startsWith("KID-PLACEHOLDER") && !provider) {
    return "manual_lifetime_placeholder";
  }
  if (provider.startsWith("in_")) return "verified_stripe_cash";
  return "other_manual";
}

export function unavailableInvoiceRegisterPayload(
  reason: string,
  verifiedCashOnly = true,
): PlatformFinanceInvoiceRegisterPayload {
  return {
    definitionVersion: PLATFORM_FINANCE_INVOICE_REGISTER_DEFINITION_VERSION,
    verifiedCashOnly,
    state: "unavailable",
    rows: [],
    coreContractMissing: reason === "invoice_register_feed_not_wired",
    placeholderNote: PLATFORM_FINANCE_INVOICE_PLACEHOLDER_NOTE,
    cashVsAccountingNote: PLATFORM_FINANCE_CASH_VS_ACCOUNTING_NOTE,
    fxNote: PLATFORM_FINANCE_FX_NOTE,
  };
}

export function parsePlatformFinanceInvoiceRegisterPayload(
  raw: unknown,
): PlatformFinanceInvoiceRegisterPayload {
  const row = asRecord(raw);
  if (!row) return unavailableInvoiceRegisterPayload("invoice_register_feed_not_wired");

  const rowsRaw = Array.isArray(row.rows) ? row.rows : [];
  const rows: PlatformFinanceInvoiceRegisterRow[] = [];
  for (const entry of rowsRaw) {
    const item = asRecord(entry);
    if (!item) continue;
    const amountRaw = item.amount_major;
    const amountMajor =
      typeof amountRaw === "number"
        ? amountRaw
        : amountRaw == null
          ? null
          : Number(amountRaw);
    rows.push({
      rowId: typeof item.row_id === "string" ? item.row_id : String(item.row_id ?? ""),
      source: typeof item.source === "string" ? item.source : "unknown",
      documentNumber:
        typeof item.document_number === "string" ? item.document_number : null,
      status: typeof item.status === "string" ? item.status : null,
      currency:
        typeof item.currency === "string" ? item.currency.trim().toUpperCase() : null,
      amountMajor: amountMajor != null && Number.isFinite(amountMajor) ? amountMajor : null,
      organizationId:
        typeof item.organization_id === "string" ? item.organization_id : null,
      subscriptionId:
        typeof item.subscription_id === "string" ? item.subscription_id : null,
      providerPaymentId:
        typeof item.provider_payment_id === "string" ? item.provider_payment_id : null,
      kidNumber: typeof item.kid_number === "string" ? item.kid_number : null,
      issuedAt: typeof item.issued_at === "string" ? item.issued_at : null,
      paidAt: typeof item.paid_at === "string" ? item.paid_at : null,
      createdAt: typeof item.created_at === "string" ? item.created_at : null,
      recordClass:
        typeof item.record_class === "string" ? item.record_class : "other_manual",
      providerEventId:
        typeof item.provider_event_id === "string" ? item.provider_event_id : null,
      stripeInvoiceId:
        typeof item.stripe_invoice_id === "string" ? item.stripe_invoice_id : null,
      stripeSubscriptionId:
        typeof item.stripe_subscription_id === "string"
          ? item.stripe_subscription_id
          : null,
      definitionVersion:
        typeof item.definition_version === "string"
          ? item.definition_version
          : PLATFORM_FINANCE_INVOICE_REGISTER_DEFINITION_VERSION,
    });
  }

  const stateRaw = typeof row.state === "string" ? row.state : "";
  return {
    definitionVersion:
      typeof row.definition_version === "string" && row.definition_version
        ? row.definition_version
        : PLATFORM_FINANCE_INVOICE_REGISTER_DEFINITION_VERSION,
    verifiedCashOnly: row.verified_cash_only !== false,
    state: stateRaw === "value" ? "value" : "unavailable",
    rows,
    coreContractMissing: false,
    placeholderNote: PLATFORM_FINANCE_INVOICE_PLACEHOLDER_NOTE,
    cashVsAccountingNote: PLATFORM_FINANCE_CASH_VS_ACCOUNTING_NOTE,
    fxNote: PLATFORM_FINANCE_FX_NOTE,
  };
}
