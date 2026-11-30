/**
 * Shared authenticated merchant conversion event contract (V27).
 * Extends order-level ingest with line items, subscription period identity,
 * and explicit separation of raw event vs ledger credit.
 * Production local_fixture credit remains OFF.
 */

import type { MerchantConversionProvider } from "./merchant-conversion";

export type ConversionEventKindV27 =
  | "order_paid"
  | "order_refunded"
  | "order_cancelled"
  | "order_partial_refund"
  | "subscription_invoice_paid"
  | "chargeback";

export type ConversionLineDraft = {
  providerProductId: string | null;
  providerVariantId: string | null;
  quantity: number;
  /** Actual paid net for the line after discounts; excludes VAT/shipping. Minor units. */
  eligibleNetMinor: number;
  currency: string;
};

export type MerchantConversionEventDraftV27 = {
  provider: MerchantConversionProvider;
  providerStoreId: string;
  providerEventId: string;
  /** Stable economic order / payment identity. */
  economicOrderId: string;
  /** Distinct paid billing period identity when subscription. */
  billingPeriodId: string | null;
  eventKind: ConversionEventKindV27;
  paidCaptured: boolean;
  currency: string;
  occurredAtIso: string;
  salesLinkToken: string | null;
  lines: ConversionLineDraft[];
  /** Optional refund/chargeback reference to original economic commission key. */
  originalEconomicCommissionKey: string | null;
};

export type ConversionValidationV27 =
  | {
      ok: true;
      value: MerchantConversionEventDraftV27;
      eventIdempotencyKey: string;
      economicCommissionKeys: string[];
    }
  | { ok: false; issues: string[] };

/** Production must never credit local_fixture. Staging contract tests may use it in isolation. */
export const PRODUCTION_LOCAL_FIXTURE_CREDIT_ALLOWED = false as const;

export const MERCHANT_CONVERSION_INGEST_V27_ACTIVATED = false;

const PROVIDERS: MerchantConversionProvider[] = [
  "shopify",
  "woocommerce",
  "generic_webhook",
  "local_fixture",
];

const KINDS: ConversionEventKindV27[] = [
  "order_paid",
  "order_refunded",
  "order_cancelled",
  "order_partial_refund",
  "subscription_invoice_paid",
  "chargeback",
];

export function validateMerchantConversionEventV27(
  input: Partial<MerchantConversionEventDraftV27>,
  opts?: { allowLocalFixtureCredit?: boolean; environment?: "production" | "staging" | "test" },
): ConversionValidationV27 {
  const issues: string[] = [];
  const env = opts?.environment ?? "test";

  const provider = PROVIDERS.includes(input.provider as MerchantConversionProvider)
    ? (input.provider as MerchantConversionProvider)
    : null;
  const eventKind = KINDS.includes(input.eventKind as ConversionEventKindV27)
    ? (input.eventKind as ConversionEventKindV27)
    : null;

  if (!provider) issues.push("provider_required");
  if (provider === "local_fixture") {
    void PRODUCTION_LOCAL_FIXTURE_CREDIT_ALLOWED; // always false — Production credit forbidden
    if (env === "production") issues.push("local_fixture_forbidden_in_production");
    else if (env === "staging" && opts?.allowLocalFixtureCredit !== true) {
      issues.push("local_fixture_not_authorized");
    }
  }
  if (!eventKind) issues.push("event_kind_required");

  const providerStoreId = (input.providerStoreId ?? "").trim();
  const providerEventId = (input.providerEventId ?? "").trim();
  const economicOrderId = (input.economicOrderId ?? "").trim();
  const currency = (input.currency ?? "").trim().toUpperCase();
  const occurredAtIso = (input.occurredAtIso ?? "").trim();
  const paidCaptured = input.paidCaptured === true;

  if (!providerStoreId) issues.push("provider_store_id_required");
  if (!providerEventId) issues.push("provider_event_id_required");
  if (!economicOrderId) issues.push("economic_order_id_required");
  if (!/^[A-Z]{3}$/.test(currency)) issues.push("currency_invalid");
  if (!occurredAtIso || Number.isNaN(Date.parse(occurredAtIso))) issues.push("occurred_at_invalid");

  if (
    (eventKind === "order_paid" || eventKind === "subscription_invoice_paid") &&
    !paidCaptured
  ) {
    issues.push("paid_capture_required");
  }

  const linesIn = Array.isArray(input.lines) ? input.lines : [];
  if (linesIn.length === 0) issues.push("lines_required");

  const lines: ConversionLineDraft[] = [];
  for (const [idx, line] of linesIn.entries()) {
    const qty =
      typeof line.quantity === "number" && Number.isInteger(line.quantity) && line.quantity > 0
        ? line.quantity
        : null;
    const eligible =
      typeof line.eligibleNetMinor === "number" &&
      Number.isInteger(line.eligibleNetMinor) &&
      line.eligibleNetMinor >= 0
        ? line.eligibleNetMinor
        : null;
    const lineCurrency = (line.currency ?? currency).trim().toUpperCase();
    if (qty == null) issues.push(`line_${idx}_quantity_invalid`);
    if (eligible == null) issues.push(`line_${idx}_eligible_net_invalid`);
    if (lineCurrency !== currency) issues.push(`line_${idx}_currency_mismatch`);
    if (!line.providerProductId && !line.providerVariantId) {
      issues.push(`line_${idx}_product_or_variant_required`);
    }
    if (qty != null && eligible != null) {
      lines.push({
        providerProductId: line.providerProductId?.trim() || null,
        providerVariantId: line.providerVariantId?.trim() || null,
        quantity: qty,
        eligibleNetMinor: eligible,
        currency: lineCurrency,
      });
    }
  }

  if (issues.length || !provider || !eventKind) return { ok: false, issues };

  const billingPeriodId =
    typeof input.billingPeriodId === "string" && input.billingPeriodId.trim()
      ? input.billingPeriodId.trim()
      : null;

  const value: MerchantConversionEventDraftV27 = {
    provider,
    providerStoreId,
    providerEventId,
    economicOrderId,
    billingPeriodId,
    eventKind,
    paidCaptured,
    currency,
    occurredAtIso,
    salesLinkToken:
      typeof input.salesLinkToken === "string" && input.salesLinkToken.trim()
        ? input.salesLinkToken.trim()
        : null,
    lines,
    originalEconomicCommissionKey:
      typeof input.originalEconomicCommissionKey === "string" &&
      input.originalEconomicCommissionKey.trim()
        ? input.originalEconomicCommissionKey.trim()
        : null,
  };

  const eventIdempotencyKey = `${provider}:${providerStoreId}:${providerEventId}`;
  const economicCommissionKeys = lines.map((line, i) => {
    const sku = line.providerVariantId ?? line.providerProductId ?? "unknown";
    const period = billingPeriodId ?? "one_time";
    return `${provider}:${providerStoreId}:${economicOrderId}:${period}:${sku}:line${i}`;
  });

  return { ok: true, value, eventIdempotencyKey, economicCommissionKeys };
}

export type ProviderReadinessV27 = {
  provider: MerchantConversionProvider | "stripe_merchant";
  adapterPrepared: boolean;
  operational: boolean;
  note: string;
};

export function listProviderReadinessMatrixV27(): ProviderReadinessV27[] {
  return [
    {
      provider: "shopify",
      adapterPrepared: true,
      operational: false,
      note: "order_payment_refund_adapter_contract_ready_credentials_gated",
    },
    {
      provider: "woocommerce",
      adapterPrepared: true,
      operational: false,
      note: "equivalent_contract_ready_credentials_gated",
    },
    {
      provider: "generic_webhook",
      adapterPrepared: true,
      operational: false,
      note: "custom_merchant_conversion_api_contract_ready",
    },
    {
      provider: "stripe_merchant",
      adapterPrepared: false,
      operational: false,
      note: "only_when_line_and_attribution_verifiable_not_aipify_saas_webhook",
    },
    {
      provider: "local_fixture",
      adapterPrepared: true,
      operational: false,
      note: "test_staging_only_production_credit_forbidden",
    },
  ];
}
