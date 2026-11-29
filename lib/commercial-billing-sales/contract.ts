/**
 * AIPIFY_COMMERCIAL_BILLING_SALES_COMPLETE_MASTER_V1 — master contract constants.
 * Feature owner: PLATFORM (control plane, mapping, commission policy) + APP (read-only surfaces).
 * Everything here is fail-closed: no live Stripe, no real payments, no payout activation.
 */

export const COMMERCIAL_BILLING_SALES_MASTER = {
  version: "V1",
  id: "AIPIFY_COMMERCIAL_BILLING_SALES_COMPLETE_MASTER_V1",
  flow: [
    "product_center",
    "price_version_mapping",
    "checkout_intent",
    "verified_webhook",
    "payment_ledger",
    "entitlement_license",
    "invoice_receipt_read",
    "commission_ledger",
    "manual_settlement",
  ] as const,
  /** Compile-time switches. Changing any requires a separate owner task. */
  switches: {
    stripeLiveEnabled: false as const,
    liveCheckoutSessionCreationEnabled: false as const,
    realPaymentsEnabled: false as const,
    payoutActivationEnabled: false as const,
    percentCommissionActivatable: false as const,
    invoiceSendingEnabled: false as const,
    purchaseUiOwnedByThisModule: false as const,
  },
  paymentProof: {
    redirectOrSuccessUrlIsProof: false as const,
    checkoutSessionCompletedIsProof: false as const,
    onlyVerifiedCapturedPaymentActivates: true as const,
  },
  catalog: {
    browseRequiresLicense: false as const,
    operateRequiresActiveEntitlement: true as const,
  },
  freeAipifyPartner: {
    purchaseRequired: false as const,
    accessPolicy: "partner_identity" as const,
  },
  commission: {
    model: "fixed_one_time_or_percent_blocked" as const,
    monthlyEarnAfterPaidPeriods: 2,
    yearlyEarnAfterPaidPeriods: 1,
    oneTimeEarnAfterPaidPeriods: 1,
    recurringRenewalCommission: false as const,
    settlement: "manual_only" as const,
    legacyRatesAutoIntroduced: false as const,
  },
  future: {
    nordicFounderExchangeHooks: "documented_only_no_data_link_no_product_start" as const,
  },
} as const;

export const COMMERCIAL_BILLING_SQL_CANDIDATES = {
  /**
   * Applied by parent: Staging (ledger 20261128201827) and Production (ledger 20261128213429,
   * 2026-11-28; tables + RPCs present, 0 seeds, no anon/authenticated grants). Bytes must never change.
   */
  foundation: {
    path: "docs/platform/sql-candidates/sales_partner_commercial_license_foundation_v1.sql",
    sha256: "2ee4239b4566c04a0c136e9fc3a311ba7c6e7664c392ccd18916d6fb9b2dd30d",
    stagingApplied: true,
    productionApplied: true,
  },
  /**
   * Snapshot read RPC (security definer, `revoke all`, NO EXECUTE grants anywhere).
   * Applied on STAGING only (parent-verified 2026-11-28). Production snapshot is NOT applied.
   * The SQL file itself keeps its original `-- PREPARED_ONLY` header (bytes are SHA-pinned).
   */
  snapshotRead: {
    path: "docs/platform/sql-candidates/sales_partner_license_snapshot_read_v1.sql",
    sha256: "57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d",
    applyStatus: "STAGING_APPLIED_PRODUCTION_NOT_APPLIED",
    stagingApplied: true,
    productionApplied: false,
    grants: "none",
  },
  /**
   * EXECUTE grants for commercial RPCs (service_role only). PREPARED_ONLY — not applied anywhere.
   * Separate YES per environment. Does not open anon/authenticated.
   */
  executeGrants: {
    path: "docs/platform/sql-candidates/sales_partner_commercial_rpc_execute_grants_v1.sql",
    sha256: "d3e26f7e922b63967a2517355ad96fce0d66b12ddd195b2ea179e7a26972e25e",
    applyStatus: "STAGING_APPLIED_PRODUCTION_NOT_APPLIED",
    stagingApplied: true,
    stagingLedgerVersion: "20261128224952",
    productionApplied: false,
    grants: "service_role_only",
  },
} as const;

/**
 * Parent-verified, read-only observations per environment (2026-11-28). Facts, never switches:
 * nothing in code can change what is applied in a database; this only records what was verified.
 */
export const COMMERCIAL_BILLING_APPLY_EVIDENCE = {
  verifiedOn: "2026-11-28",
  staging: {
    projectRef: "auedugihkduoaikfusqe",
    foundationLedgerVersion: "20261128201827",
    foundationApplied: true,
    snapshotRpcInstalled: true,
    snapshotLedgerVersion: "20261128213534",
    snapshotRpcSha256: "57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d",
    /** service_role EXECUTE applied V5 (ledger 20261128224952). anon/authenticated remain 0. */
    snapshotRpcExecuteGranted: true,
    executeGrantsLedgerVersion: "20261128224952",
    executeGrantsAnonAuthenticated: false,
  },
  production: {
    projectRef: "qbcqoixhrvhnuwphefvw",
    foundationLedgerVersion: "20261128213429",
    foundationApplied: true,
    foundationSeeds: 0,
    cspPartnersUnchanged: 2,
    anonOrAuthenticatedGrants: false,
    snapshotRpcInstalled: false,
    snapshotRpcExecuteGranted: false,
  },
} as const;

export const SALES_PARTNER_LICENSE_SNAPSHOT_RPC = "get_sales_partner_program_license_snapshot" as const;

/**
 * Owner decisions already CONSUMED by a parent-executed apply (2026-11-28). Kept for traceability;
 * they are no longer open and must never be re-requested.
 */
export const COMMERCIAL_RESOLVED_OWNER_APPROVALS = {
  production_sql_apply_license_foundation: {
    resolvedBy: "parent_apply_production_foundation",
    ledgerVersion: "20261128213429",
    projectRef: "qbcqoixhrvhnuwphefvw",
  },
  staging_apply_snapshot_read_rpc_only: {
    resolvedBy: "parent_apply_staging_snapshot_read",
    ledgerVersion: "20261128213534",
    projectRef: "auedugihkduoaikfusqe",
    executeGrants: "APPLIED_SERVICE_ROLE_20261128224952",
  },
  staging_apply_execute_grants_service_role_only: {
    resolvedBy: "parent_apply_staging_execute_grants_v5",
    ledgerVersion: "20261128224952",
    projectRef: "auedugihkduoaikfusqe",
    grants: "service_role_only",
  },
} as const;

/** Still-open owner decisions from the V1 list (consumed apply decisions removed, see above). */
export const COMMERCIAL_OPEN_OWNER_APPROVALS = [
  "stripe_live_activation_and_secrets",
  "live_checkout_session_creation",
  "percent_commission_basis_and_core_contract",
  "vat_rate_source_and_stripe_tax_vs_manual",
  "stripe_invoice_vs_accounting_system_of_record",
  "payout_activation_and_settlement_automation",
  "commission_rate_values_per_variant_interval",
  "license_levels_and_seat_caps_catalog",
] as const;

/** Mirrors lib/license PAYMENT_GRACE_PERIOD_DAYS without importing server modules. */
export const COMMERCIAL_PAYMENT_GRACE_DAYS = 5 as const;
