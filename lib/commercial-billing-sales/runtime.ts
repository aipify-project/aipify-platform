/**
 * AIPIFY_COMMERCIAL_REVENUE_RUNTIME_MASTER_V4 — isolated payment-flow runtime.
 *
 * One coherent driver over existing contracts (mapping → checkout → signed webhook →
 * entitlement → receipt → commission → analytics). Offline / fixture mode only.
 *
 * Guarantees:
 *  - No Stripe SDK, no network, no env secret reads, no Supabase I/O.
 *  - Production / live targets always fail closed.
 *  - purchaseCtaAllowed stays false; live checkout stays disabled.
 *  - Redirect / success URL is never payment proof.
 */

import type { ProductVariantDefinition } from "@/lib/product-catalog/variants";
import {
  buildAgent2CheckoutIntentDto,
  buildAgent2EntitlementStateDto,
  buildAgent2ProductDetailActivationContract,
  buildAgent2ReceiptReadDto,
  buildAgent3SupportNotificationEnvelope,
  buildVerifiedPurchaseAnalyticsEvent,
  type Agent2CheckoutIntentDto,
  type Agent2EntitlementStateDto,
  type Agent2ProductDetailActivationContract,
  type Agent2ReceiptReadDto,
  type Agent3SupportNotificationEnvelope,
  type VerifiedPurchaseAnalyticsResult,
} from "./activation-contracts";
import { evaluateActivation } from "./activation-gates";
import {
  createTestCheckoutAdapter,
  interpretCheckoutReturn,
  LIVE_CHECKOUT_ADAPTER_DISABLED,
  prepareCheckoutIntent,
  type CheckoutContext,
  type CheckoutIntent,
  type CheckoutRequest,
  type CheckoutSessionAdapter,
} from "./checkout";
import { COMMERCIAL_BILLING_SALES_MASTER } from "./contract";
import { buildCommercialNotifications, buildCustomerPaymentHistory } from "./invoices";
import {
  buildPriceMappingIndex,
  createTestPriceAdapter,
  planProductCenterStripeMapping,
  type PriceVersionMapping,
} from "./stripe-mapping";
import {
  buildWebhookSignatureHeader,
  createEmptyBillingState,
  processVerifiedProviderEvent,
  registerCheckoutIntentInState,
  verifyWebhookSignature,
  type BillingContext,
  type BillingEffect,
  type BillingState,
  type BillingStepResult,
  type RawProviderEvent,
} from "./webhook";

export const COMMERCIAL_RUNTIME_MASTER = {
  version: "V4",
  id: "AIPIFY_COMMERCIAL_REVENUE_RUNTIME_MASTER_V4",
  mode: "isolated_fixture_only",
  liveStripeWrites: false as const,
  liveCheckout: false as const,
  purchaseCtaAllowed: false as const,
} as const;

export type CommercialRuntimeTarget = "isolated_fixture" | "stripe_test_mode" | "production";

export type CommercialRuntimeBlocker =
  | "production_target_forbidden"
  | "stripe_test_mode_not_authorized"
  | "live_checkout_closed"
  | "writer_locked_in_code"
  | "mapping_failed"
  | "checkout_prepare_failed"
  | "fixture_session_failed"
  | "webhook_signature_failed"
  | "webhook_not_applied";

export type CommercialRuntimeStep =
  | "map_product"
  | "prepare_checkout"
  | "create_fixture_session"
  | "ingest_signed_webhook"
  | "project_receipt"
  | "project_commission"
  | "project_analytics";

export type CommercialRuntimeResult =
  | {
      ok: true;
      mode: "isolated_fixture";
      purchaseCtaAllowed: false;
      checkoutLive: false;
      stripeLive: false;
      intent: CheckoutIntent;
      sessionId: string;
      state: BillingState;
      checkoutDto: Agent2CheckoutIntentDto;
      entitlement: Agent2EntitlementStateDto;
      receipt: Agent2ReceiptReadDto;
      productDetail: Agent2ProductDetailActivationContract;
      notifications: Agent3SupportNotificationEnvelope[];
      analytics: VerifiedPurchaseAnalyticsResult;
      steps: CommercialRuntimeStep[];
      mappings: PriceVersionMapping[];
    }
  | {
      ok: false;
      blocker: CommercialRuntimeBlocker;
      detail?: string;
      purchaseCtaAllowed: false;
      checkoutLive: false;
      stripeLive: false;
    };

export type IsolatedRuntimeInput = {
  /** Must be isolated_fixture for this driver. Other targets fail closed. */
  target: CommercialRuntimeTarget;
  variants: ProductVariantDefinition[];
  request: CheckoutRequest;
  checkoutContext: CheckoutContext;
  billingContext?: BillingContext;
  /** Verified provider events to apply after the fixture session (signed locally). */
  providerEvents: RawProviderEvent[];
  webhookSecret: string;
  nowSeconds: number;
  analyticsConsentGranted?: boolean | null;
  /** Optional payment id for receipt projection (defaults to first captured payment). */
  receiptPaymentId?: string | null;
  checkoutAdapter?: CheckoutSessionAdapter;
};

function closed(blocker: CommercialRuntimeBlocker, detail?: string): Extract<CommercialRuntimeResult, { ok: false }> {
  return {
    ok: false,
    blocker,
    detail,
    purchaseCtaAllowed: false,
    checkoutLive: false,
    stripeLive: false,
  };
}

/**
 * Gate before any runtime work. Production and unauthorized Stripe test mode never proceed.
 * Even when every activation fact is true, writers stay locked in code.
 */
export function assertCommercialRuntimeAllowed(target: CommercialRuntimeTarget): Extract<CommercialRuntimeResult, { ok: false }> | null {
  if (target === "production") return closed("production_target_forbidden");
  if (target === "stripe_test_mode") {
    const live = evaluateActivation("create_live_checkout_session");
    if (!live.allowed) return closed("stripe_test_mode_not_authorized", live.reasons.join(","));
    return closed("stripe_test_mode_not_authorized", "no_authorized_test_account");
  }
  if (COMMERCIAL_BILLING_SALES_MASTER.switches.liveCheckoutSessionCreationEnabled) {
    return closed("live_checkout_closed");
  }
  if (COMMERCIAL_BILLING_SALES_MASTER.switches.stripeLiveEnabled) {
    return closed("writer_locked_in_code", "stripe_live_unexpectedly_enabled");
  }
  return null;
}

/** Map Product Center variants through the offline price adapter (no provider writes). */
export async function mapVariantsOffline(variants: ProductVariantDefinition[]): Promise<{
  mappings: PriceVersionMapping[];
  providerWritesPerformed: false;
  paidCount: number;
}> {
  const plan = planProductCenterStripeMapping({ variants });
  const adapter = createTestPriceAdapter();
  const mappings: PriceVersionMapping[] = [];
  for (const e of plan.entries) {
    if (e.kind !== "paid") continue;
    const r = await adapter.ensurePrice(e);
    if (!r.ok) continue;
    mappings.push({
      priceVersionId: e.priceVersionId,
      productKey: e.productKey,
      variantKey: e.variantKey,
      interval: e.interval,
      currency: e.currency,
      amountMinor: e.amountMinor,
      vatLabel: e.vatLabel,
      providerPriceId: r.providerPriceId,
      status: "active",
      supersedesPriceVersionId: null,
    });
  }
  return { mappings, providerWritesPerformed: false, paidCount: plan.paidCount };
}

function ingestSigned(
  state: BillingState,
  raw: RawProviderEvent,
  secret: string,
  nowSeconds: number,
  ctx: BillingContext,
): { verified: boolean; reason: string | null; state: BillingState; step: (BillingStepResult & { normalized: unknown }) | null } {
  const payload = JSON.stringify(raw);
  const header = buildWebhookSignatureHeader(payload, secret, nowSeconds);
  const v = verifyWebhookSignature({ payload, header, secret, nowSeconds });
  if (!v.verified) return { verified: false, reason: v.reason, state, step: null };
  const step = processVerifiedProviderEvent(state, raw, ctx);
  return { verified: true, reason: null, state: step.state, step };
}

/**
 * Run the isolated fixture payment flow end-to-end.
 * Never mutates Stripe, Core, or Production. Never opens purchase CTA.
 */
export async function runIsolatedPaymentRuntime(input: IsolatedRuntimeInput): Promise<CommercialRuntimeResult> {
  const blocked = assertCommercialRuntimeAllowed(input.target);
  if (blocked) return blocked;

  if (LIVE_CHECKOUT_ADAPTER_DISABLED.isLive) {
    return closed("live_checkout_closed", "live_adapter_flag_unexpected");
  }

  const mapped = await mapVariantsOffline(input.variants);
  if (mapped.mappings.length === 0) return closed("mapping_failed", "no_paid_mappings");

  const index = buildPriceMappingIndex(mapped.mappings);
  const prepared = prepareCheckoutIntent(input.request, {
    ...input.checkoutContext,
    mapping: index,
  });
  if (!prepared.ok) return closed("checkout_prepare_failed", prepared.reason);

  const intent = prepared.intent;
  const adapter = input.checkoutAdapter ?? createTestCheckoutAdapter();
  if (adapter.isLive) return closed("live_checkout_closed", "adapter_is_live");
  const session = await adapter.createSession(intent);
  if (!session.ok || !("fixture" in session) || !session.fixture) {
    return closed("fixture_session_failed", !session.ok ? session.reason : "non_fixture_session");
  }

  // Redirect is never proof.
  const ret = interpretCheckoutReturn({ sessionId: session.sessionId, status: "complete" });
  if (ret.paymentConfirmed !== false || ret.activation !== "webhook_required") {
    return closed("writer_locked_in_code", "redirect_treated_as_proof");
  }

  let state = registerCheckoutIntentInState(createEmptyBillingState(), intent);
  const billingCtx: BillingContext = input.billingContext ?? {
    now: new Date(input.nowSeconds * 1000),
    resolveCommissionRule: () => null,
  };
  const effects: BillingEffect[] = [];

  for (const raw of input.providerEvents) {
    const r = ingestSigned(state, raw, input.webhookSecret, input.nowSeconds, billingCtx);
    if (!r.verified) return closed("webhook_signature_failed", r.reason ?? "unverified");
    if (!r.step) return closed("webhook_not_applied", "no_step");
    if (r.step.outcome.kind === "quarantined") {
      return closed("webhook_not_applied", r.step.outcome.reason);
    }
    state = r.state;
    effects.push(...r.step.effects);
  }

  const checkoutDto = buildAgent2CheckoutIntentDto({
    callerTenantId: intent.tenantId,
    productKey: intent.productKey,
    variantKey: intent.variantKey,
    interval: intent.interval,
    result: prepared,
  });

  const entitlement = buildAgent2EntitlementStateDto({
    callerTenantId: intent.tenantId,
    productKey: intent.productKey,
    record: state.entitlements[`${intent.tenantId}::${intent.productKey}`],
    now: billingCtx.now,
  });

  const history = buildCustomerPaymentHistory({
    callerTenantId: intent.tenantId,
    payments: Object.values(state.payments),
  });
  const paymentId =
    input.receiptPaymentId ??
    history.items.find((p) => p.status === "captured")?.paymentId ??
    history.items[0]?.paymentId ??
    null;
  const receipt = buildAgent2ReceiptReadDto({ history, paymentId });

  const productDetail = buildAgent2ProductDetailActivationContract({
    checkout: checkoutDto,
    entitlement,
    receipt,
  });

  const notifications = buildCommercialNotifications(effects).map(buildAgent3SupportNotificationEnvelope);

  const firstCaptured = Object.values(state.payments).find((p) => p.status === "captured") ?? null;
  const analytics = firstCaptured
    ? buildVerifiedPurchaseAnalyticsEvent({
        payment: firstCaptured,
        callerTenantId: intent.tenantId,
        consent: { analyticsConsentGranted: input.analyticsConsentGranted ?? true },
      })
    : ({ ok: false, reason: "payment_not_verified_captured" } as VerifiedPurchaseAnalyticsResult);

  return {
    ok: true,
    mode: "isolated_fixture",
    purchaseCtaAllowed: false,
    checkoutLive: false,
    stripeLive: false,
    intent,
    sessionId: session.sessionId,
    state,
    checkoutDto,
    entitlement,
    receipt,
    productDetail,
    notifications,
    analytics,
    steps: [
      "map_product",
      "prepare_checkout",
      "create_fixture_session",
      "ingest_signed_webhook",
      "project_receipt",
      "project_commission",
      "project_analytics",
    ],
    mappings: mapped.mappings,
  };
}

/** Readiness card for Platform Admin — facts only, no fictional numbers. */
export function buildCommercialRuntimeReadiness(input?: {
  stagingFoundationApplied?: boolean;
  productionFoundationApplied?: boolean;
  stagingSnapshotInstalled?: boolean;
  productionSnapshotInstalled?: boolean;
  snapshotExecuteGranted?: boolean;
  stripeTestCredentialsConfigured?: boolean | null;
}): {
  isolatedFixtureRunnable: true;
  stripeTestModeRunnable: false;
  productionRunnable: false;
  purchaseCtaAllowed: false;
  blockers: string[];
  facts: {
    stagingFoundationApplied: boolean | null;
    productionFoundationApplied: boolean | null;
    stagingSnapshotInstalled: boolean | null;
    productionSnapshotInstalled: boolean | null;
    snapshotExecuteGranted: boolean | null;
    stripeTestCredentialsConfigured: boolean | null;
  };
} {
  const blockers = [
    "execute_grants_missing",
    "production_snapshot_not_applied",
    "stripe_test_credentials_unconfigured_or_unauthorized",
    "live_checkout_closed",
    "purchase_cta_closed",
  ];
  return {
    isolatedFixtureRunnable: true,
    stripeTestModeRunnable: false,
    productionRunnable: false,
    purchaseCtaAllowed: false,
    blockers,
    facts: {
      stagingFoundationApplied: input?.stagingFoundationApplied ?? null,
      productionFoundationApplied: input?.productionFoundationApplied ?? null,
      stagingSnapshotInstalled: input?.stagingSnapshotInstalled ?? null,
      productionSnapshotInstalled: input?.productionSnapshotInstalled ?? null,
      snapshotExecuteGranted: input?.snapshotExecuteGranted ?? null,
      stripeTestCredentialsConfigured: input?.stripeTestCredentialsConfigured ?? null,
    },
  };
}
