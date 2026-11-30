/**
 * Provider-neutral merchant conversion ingestion foundation.
 * Distinct from Aipify SaaS Stripe subscription charges.
 * Live merchant connections stay fail-closed until separate YES.
 */

export type MerchantConversionProvider = "shopify" | "woocommerce" | "generic_webhook" | "local_fixture";

export type MerchantConversionEventKind =
  | "order_paid"
  | "order_refunded"
  | "order_cancelled"
  | "order_partial_refund";

export type MerchantConversionIngestDraft = {
  provider: MerchantConversionProvider;
  providerEventId: string;
  providerOrderId: string;
  eventKind: MerchantConversionEventKind;
  currency: string;
  /** Net eligible merchandise after discounts; excludes VAT/shipping. */
  netEligibleMajor: number;
  salesLinkToken: string | null;
  occurredAtIso: string;
};

export type MerchantConversionValidation =
  | { ok: true; value: MerchantConversionIngestDraft; idempotencyKey: string }
  | { ok: false; issues: string[] };

/**
 * Legacy order-level gate. V27 Production must keep local_fixture credit OFF
 * (see conversion-contract-v27 PRODUCTION_LOCAL_FIXTURE_CREDIT_ALLOWED).
 */
export const MERCHANT_CONVERSION_INGEST_ACTIVATED = false;

export function validateMerchantConversionIngest(
  input: Partial<MerchantConversionIngestDraft>,
): MerchantConversionValidation {
  const issues: string[] = [];
  const providers: MerchantConversionProvider[] = [
    "shopify",
    "woocommerce",
    "generic_webhook",
    "local_fixture",
  ];
  const kinds: MerchantConversionEventKind[] = [
    "order_paid",
    "order_refunded",
    "order_cancelled",
    "order_partial_refund",
  ];

  const provider = providers.includes(input.provider as MerchantConversionProvider)
    ? (input.provider as MerchantConversionProvider)
    : null;
  const eventKind = kinds.includes(input.eventKind as MerchantConversionEventKind)
    ? (input.eventKind as MerchantConversionEventKind)
    : null;
  const providerEventId = (input.providerEventId ?? "").trim();
  const providerOrderId = (input.providerOrderId ?? "").trim();
  const currency = (input.currency ?? "").trim().toUpperCase();
  const net =
    typeof input.netEligibleMajor === "number" && Number.isFinite(input.netEligibleMajor)
      ? Math.round(input.netEligibleMajor * 100) / 100
      : null;
  const occurredAtIso = (input.occurredAtIso ?? "").trim();

  if (!provider) issues.push("provider_required");
  if (!eventKind) issues.push("event_kind_required");
  if (!providerEventId) issues.push("provider_event_id_required");
  if (!providerOrderId) issues.push("provider_order_id_required");
  if (!/^[A-Z]{3}$/.test(currency)) issues.push("currency_invalid");
  if (net == null || net < 0) issues.push("net_eligible_invalid");
  if (!occurredAtIso || Number.isNaN(Date.parse(occurredAtIso))) {
    issues.push("occurred_at_invalid");
  }

  if (issues.length || !provider || !eventKind || net == null) {
    return { ok: false, issues };
  }

  const value: MerchantConversionIngestDraft = {
    provider,
    providerEventId,
    providerOrderId,
    eventKind,
    currency,
    netEligibleMajor: net,
    salesLinkToken:
      typeof input.salesLinkToken === "string" && input.salesLinkToken.trim()
        ? input.salesLinkToken.trim()
        : null,
    occurredAtIso,
  };

  return {
    ok: true,
    value,
    idempotencyKey: `${provider}:${providerEventId}`,
  };
}

export type MerchantIntegrationReadiness = {
  provider: MerchantConversionProvider;
  operational: boolean;
  prepared: boolean;
  noteKey: string;
};

/** Honest readiness — nothing live without authorized connection. */
export function listMerchantIntegrationReadiness(): MerchantIntegrationReadiness[] {
  return [
    {
      provider: "local_fixture",
      // Staging/test fixture only — never operational for customer Production commissions.
      operational: false,
      prepared: true,
      noteKey: "local_fixture_only",
    },
    {
      provider: "shopify",
      operational: false,
      prepared: true,
      noteKey: "shopify_prepared_not_live",
    },
    {
      provider: "woocommerce",
      operational: false,
      prepared: true,
      noteKey: "woocommerce_prepared_not_live",
    },
    {
      provider: "generic_webhook",
      operational: false,
      prepared: true,
      noteKey: "generic_prepared_not_live",
    },
  ];
}

export type CustomerFacingMerchantIntegration = {
  provider: Exclude<MerchantConversionProvider, "local_fixture">;
  operational: boolean;
  prepared: boolean;
  noteKey: string;
};

/**
 * Customer Settings → Tracking — hide local_fixture; show real connection state only.
 */
export function listCustomerFacingMerchantIntegrations(): CustomerFacingMerchantIntegration[] {
  return listMerchantIntegrationReadiness()
    .filter((row): row is MerchantIntegrationReadiness & {
      provider: Exclude<MerchantConversionProvider, "local_fixture">;
    } => row.provider !== "local_fixture")
    .map((row) => ({
      provider: row.provider,
      operational: row.operational,
      prepared: row.prepared,
      noteKey: row.noteKey,
    }));
}
