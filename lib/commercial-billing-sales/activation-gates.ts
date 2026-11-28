/**
 * AIPIFY_COMMERCIAL_PAYMENT_REVENUE_ACTIVATION_MASTER_V2 — single activation readiness matrix.
 *
 * Pure, fail-closed, no I/O, no env reads. This module can only ANSWER "is this activation allowed";
 * it never performs one. Every writer (Stripe live, live checkout, payout, percent commission,
 * invoice send, SQL apply, EXECUTE grants, purchase CTA) is locked in code and also needs an
 * explicit owner YES that lives outside this repository's code paths.
 *
 * Facts (staging / production foundation, snapshot RPC) are observations supplied by the parent
 * agent after read-only verification — they are never inferred from environment.
 */

import {
  COMMERCIAL_BILLING_APPLY_EVIDENCE,
  COMMERCIAL_BILLING_SALES_MASTER,
  COMMERCIAL_BILLING_SQL_CANDIDATES,
  COMMERCIAL_OPEN_OWNER_APPROVALS,
} from "./contract";

// ------------------------------------------------------------------ readiness matrix

export type ActivationReadiness = {
  /** Fact: foundation SQL applied on Staging (version 20261128201827). */
  stagingFoundationApplied: boolean;
  /** Fact: foundation SQL applied on Production (version 20261128213429). */
  productionFoundationApplied: boolean;
  /**
   * Fact: get_sales_partner_program_license_snapshot is INSTALLED on Staging (not Production, not
   * executable by anyone yet). Environment-specific: never read this as "Production has the snapshot"
   * — use productionSnapshotRpcAvailable for that, or resolveActivationReadinessForEnvironment().
   */
  snapshotRpcAvailable: boolean;
  /** Fact: snapshot RPC installed on Production. NOT applied (separate owner YES). */
  productionSnapshotRpcAvailable: boolean;
  /** Fact: EXECUTE on the snapshot RPC granted to any role (service-side matrix). NOT granted anywhere. */
  snapshotRpcExecuteGranted: boolean;
  /** Writer: Stripe live objects / secrets. */
  stripeLive: boolean;
  /** Writer: live Checkout Session creation. */
  checkoutLive: boolean;
  /** Writer: payout / settlement automation. */
  payoutLive: boolean;
  /** Writer: percent-based commission. */
  percentCommission: boolean;
  /** Writer: invoice / receipt sending. */
  invoiceSend: boolean;
};

export type ActivationReadinessKey = keyof ActivationReadiness;

export const ACTIVATION_FACT_KEYS = [
  "stagingFoundationApplied",
  "productionFoundationApplied",
  "snapshotRpcAvailable",
  "productionSnapshotRpcAvailable",
  "snapshotRpcExecuteGranted",
] as const satisfies readonly ActivationReadinessKey[];

export const ACTIVATION_WRITER_KEYS = [
  "stripeLive",
  "checkoutLive",
  "payoutLive",
  "percentCommission",
  "invoiceSend",
] as const satisfies readonly ActivationReadinessKey[];

/**
 * Parent-verified baseline (2026-11-28, see COMMERCIAL_BILLING_APPLY_EVIDENCE):
 *  - Staging auedugihkduoaikfusqe: foundation 20261128201827; snapshot 20261128213534;
 *    service_role EXECUTE 20261128224952 (anon/authenticated still 0).
 *  - Production qbcqoixhrvhnuwphefvw: foundation 20261128213429; snapshot RPC NOT installed;
 *    no end-user EXECUTE; no Production execute-grants apply in V5.
 * Every writer is closed.
 */
export const ACTIVATION_READINESS: Readonly<ActivationReadiness> = Object.freeze({
  stagingFoundationApplied: true,
  productionFoundationApplied: true,
  snapshotRpcAvailable: true,
  productionSnapshotRpcAvailable: false,
  /** Staging service_role EXECUTE only. Production remains false via resolveActivationReadinessForEnvironment. */
  snapshotRpcExecuteGranted: true,
  stripeLive: false,
  checkoutLive: false,
  payoutLive: false,
  percentCommission: false,
  invoiceSend: false,
});

/** Hard code lock. Flipping this is a separate owner task AND a code change reviewed on its own. */
export const ACTIVATION_CODE_LOCKS = {
  writersEnabledInCode: false as const,
} as const;

export const ACTIVATION_ENVIRONMENTS = {
  staging: {
    projectRef: "auedugihkduoaikfusqe",
    foundationMigrationVersion: "20261128201827",
    snapshotMigrationVersion: "20261128213534",
    executeGrantsMigrationVersion: "20261128224952",
  },
  production: {
    projectRef: "qbcqoixhrvhnuwphefvw",
    foundationMigrationVersion: "20261128213429",
    snapshotMigrationVersion: null,
    executeGrantsMigrationVersion: null,
  },
} as const;

export type ActivationEnvironmentName = keyof typeof ACTIVATION_ENVIRONMENTS;

/**
 * Environment-scoped readiness: facts for ONE database. `snapshotRpcAvailable` here means "installed
 * in THIS environment", so Production correctly reports false while Staging reports true.
 * Writers stay closed exactly as in ACTIVATION_READINESS.
 */
export function resolveActivationReadinessForEnvironment(env: ActivationEnvironmentName): ActivationReadiness {
  const e = COMMERCIAL_BILLING_APPLY_EVIDENCE;
  const own = env === "production" ? e.production : e.staging;
  return {
    ...ACTIVATION_READINESS,
    stagingFoundationApplied: e.staging.foundationApplied,
    productionFoundationApplied: e.production.foundationApplied,
    snapshotRpcAvailable: own.snapshotRpcInstalled,
    productionSnapshotRpcAvailable: e.production.snapshotRpcInstalled,
    snapshotRpcExecuteGranted: own.snapshotRpcExecuteGranted,
  };
}

/**
 * Merge observed FACTS onto the closed baseline. Writer keys are ignored on purpose: callers cannot
 * open a writer through this function. Non-boolean / missing facts keep the baseline value
 * (and a fact can only be set to a strict `true` by a strict `true`).
 */
export function resolveActivationReadiness(observed?: Partial<ActivationReadiness> | null): ActivationReadiness {
  const base = { ...ACTIVATION_READINESS };
  if (!observed || typeof observed !== "object") return base;
  for (const key of ACTIVATION_FACT_KEYS) {
    const v = observed[key];
    if (typeof v === "boolean") base[key] = v;
  }
  return base;
}

// ------------------------------------------------------------------ actions

export type ActivationAction =
  | "apply_production_foundation_sql"
  | "apply_staging_snapshot_read_sql"
  | "apply_production_snapshot_read_sql"
  | "grant_snapshot_rpc_execute"
  | "read_license_snapshot_rpc"
  | "create_stripe_live_objects"
  | "create_live_checkout_session"
  | "enable_purchase_cta"
  | "activate_payout"
  | "activate_percent_commission"
  | "send_invoice";

type ActionSpec = {
  /** True when performing the action changes state somewhere (DB, Stripe, money, mail, UI exposure). */
  writer: boolean;
  /** Gates that must ALL be true in the effective readiness. */
  requires: readonly ActivationReadinessKey[];
  /** Owner decision key (see listOpenOwnerApprovals); null for pure reads. */
  ownerApproval: string | null;
};

const ACTION_SPECS: Readonly<Record<ActivationAction, ActionSpec>> = {
  apply_production_foundation_sql: {
    writer: true,
    requires: ["stagingFoundationApplied"],
    // Already APPLIED on Production (20261128213429). Kept so a re-apply stays writer-locked + owner-gated.
    ownerApproval: "production_sql_apply_license_foundation",
  },
  apply_staging_snapshot_read_sql: {
    writer: true,
    requires: ["stagingFoundationApplied"],
    ownerApproval: "staging_apply_snapshot_read_rpc_only",
  },
  apply_production_snapshot_read_sql: {
    writer: true,
    requires: ["productionFoundationApplied", "snapshotRpcAvailable"],
    ownerApproval: "production_apply_snapshot_read_rpc_only",
  },
  grant_snapshot_rpc_execute: {
    writer: true,
    requires: ["snapshotRpcAvailable"],
    ownerApproval: "execute_grant_role_matrix",
  },
  read_license_snapshot_rpc: {
    writer: false,
    // Installed AND executable. Installed-without-grants (today's Staging) must stay denied.
    requires: ["snapshotRpcAvailable", "snapshotRpcExecuteGranted"],
    ownerApproval: null,
  },
  create_stripe_live_objects: {
    writer: true,
    requires: ["stripeLive"],
    ownerApproval: "stripe_live_activation_and_secrets",
  },
  create_live_checkout_session: {
    writer: true,
    requires: ["stripeLive", "checkoutLive", "productionFoundationApplied"],
    ownerApproval: "live_checkout_session_creation",
  },
  enable_purchase_cta: {
    writer: true,
    requires: ["checkoutLive", "productionFoundationApplied", "productionSnapshotRpcAvailable", "snapshotRpcExecuteGranted"],
    ownerApproval: "live_checkout_session_creation",
  },
  activate_payout: {
    writer: true,
    requires: ["payoutLive"],
    ownerApproval: "payout_activation_and_settlement_automation",
  },
  activate_percent_commission: {
    writer: true,
    requires: ["percentCommission"],
    ownerApproval: "percent_commission_basis_and_core_contract",
  },
  send_invoice: {
    writer: true,
    requires: ["invoiceSend"],
    ownerApproval: "stripe_invoice_vs_accounting_system_of_record",
  },
};

export const ACTIVATION_ACTIONS = Object.keys(ACTION_SPECS) as ActivationAction[];

export type ActivationDenyReason =
  | "unknown_action"
  | "gate_closed"
  | "writer_locked_in_code"
  | "owner_approval_required";

export type ActivationDecision =
  | { allowed: true; action: ActivationAction; writer: false; ownerApproval: null }
  | {
      allowed: false;
      action: string;
      writer: boolean;
      ownerApproval: string | null;
      missingGates: ActivationReadinessKey[];
      reasons: ActivationDenyReason[];
    };

export class ActivationBlockedError extends Error {
  readonly decision: Extract<ActivationDecision, { allowed: false }>;
  constructor(decision: Extract<ActivationDecision, { allowed: false }>) {
    super(`activation_blocked:${decision.action}:${decision.reasons.join(",")}`);
    this.name = "ActivationBlockedError";
    this.decision = decision;
  }
}

/** Non-throwing evaluation. Fail-closed on unknown action, missing gate, or any writer. */
export function evaluateActivation(
  action: unknown,
  observed?: Partial<ActivationReadiness> | null,
): ActivationDecision {
  if (typeof action !== "string" || !Object.prototype.hasOwnProperty.call(ACTION_SPECS, action)) {
    return {
      allowed: false,
      action: typeof action === "string" ? action : String(action),
      writer: true,
      ownerApproval: null,
      missingGates: [],
      reasons: ["unknown_action"],
    };
  }
  const known = action as ActivationAction;
  const spec = ACTION_SPECS[known];
  const readiness = resolveActivationReadiness(observed);
  const missingGates = spec.requires.filter((k) => readiness[k] !== true);
  const reasons: ActivationDenyReason[] = [];
  if (missingGates.length > 0) reasons.push("gate_closed");
  if (spec.writer) {
    if (!ACTIVATION_CODE_LOCKS.writersEnabledInCode) reasons.push("writer_locked_in_code");
    reasons.push("owner_approval_required");
  }
  if (reasons.length === 0) {
    return { allowed: true, action: known, writer: false, ownerApproval: null };
  }
  return {
    allowed: false,
    action: known,
    writer: spec.writer,
    ownerApproval: spec.ownerApproval,
    missingGates,
    reasons,
  };
}

/** Throws ActivationBlockedError unless the action is allowed. Today only reads can ever pass. */
export function assertActivationAllowed(
  action: unknown,
  observed?: Partial<ActivationReadiness> | null,
): Extract<ActivationDecision, { allowed: true }> {
  const decision = evaluateActivation(action, observed);
  if (!decision.allowed) throw new ActivationBlockedError(decision);
  return decision;
}

/** Spec accessor for docs/tests (frozen copy). */
export function describeActivationAction(action: ActivationAction): Readonly<ActionSpec> {
  const s = ACTION_SPECS[action];
  return Object.freeze({ writer: s.writer, requires: [...s.requires], ownerApproval: s.ownerApproval });
}

// ------------------------------------------------------------------ owner approvals

export type OpenOwnerApproval = {
  key: string;
  status: "open";
  /** Blocks the first paying Kompis customer path. */
  blocksFirstKompisPayment: boolean;
  /** Exact YES package document, when one exists. */
  yesPackage: string | null;
  /** V2 split of a combined V1 approval. */
  v2Addition: boolean;
  /** V3 addition after the Production foundation / Staging snapshot applies. */
  v3Addition: boolean;
};

const KOMPIS_BLOCKING = new Set<string>([
  "stripe_live_activation_and_secrets",
  "live_checkout_session_creation",
  "production_apply_snapshot_read_rpc_only",
  "execute_grant_role_matrix",
  "vat_rate_source_and_stripe_tax_vs_manual",
  "stripe_invoice_vs_accounting_system_of_record",
  "commission_rate_values_per_variant_interval",
  "license_levels_and_seat_caps_catalog",
]);

export const COMMERCIAL_ACTIVATION_YES_PACKAGES = {
  foundationProduction: {
    doc: "docs/platform/AIPIFY_COMMERCIAL_LICENSE_FOUNDATION_PRODUCTION_YES_PACKAGE_V2.md",
    sqlPath: COMMERCIAL_BILLING_SQL_CANDIDATES.foundation.path,
    sqlSha256: COMMERCIAL_BILLING_SQL_CANDIDATES.foundation.sha256,
    projectRef: ACTIVATION_ENVIRONMENTS.production.projectRef,
    stagingLedgerVersion: ACTIVATION_ENVIRONMENTS.staging.foundationMigrationVersion,
    /** APPLIED on Production by parent 2026-11-28 (ledger 20261128213429). Do NOT re-apply. */
    status: "APPLIED_PRODUCTION_20261128213429",
    productionLedgerVersion: ACTIVATION_ENVIRONMENTS.production.foundationMigrationVersion,
  },
  snapshotReadStaging: {
    doc: "docs/platform/AIPIFY_COMMERCIAL_SNAPSHOT_READ_STAGING_YES_PACKAGE_V2.md",
    sqlPath: COMMERCIAL_BILLING_SQL_CANDIDATES.snapshotRead.path,
    sqlSha256: COMMERCIAL_BILLING_SQL_CANDIDATES.snapshotRead.sha256,
    projectRef: ACTIVATION_ENVIRONMENTS.staging.projectRef,
    /** APPLIED on Staging by parent 2026-11-28. Production snapshot is NOT applied (separate YES). */
    status: "APPLIED_STAGING_EXECUTE_SERVICE_ROLE_20261128224952",
    stagingLedgerVersion: ACTIVATION_ENVIRONMENTS.staging.snapshotMigrationVersion,
    productionSnapshot: "NOT_APPLIED_SEPARATE_YES",
    executeGrants: "STAGING_SERVICE_ROLE_APPLIED_PRODUCTION_SEPARATE_YES",
  },
  snapshotReadProduction: {
    doc: "docs/platform/AIPIFY_COMMERCIAL_SNAPSHOT_READ_PRODUCTION_YES_PACKAGE_V3.md",
    sqlPath: COMMERCIAL_BILLING_SQL_CANDIDATES.snapshotRead.path,
    sqlSha256: COMMERCIAL_BILLING_SQL_CANDIDATES.snapshotRead.sha256,
    projectRef: ACTIVATION_ENVIRONMENTS.production.projectRef,
    status: "APPLY_BLOCKED_UNTIL_OWNER_YES",
    productionFoundationLedgerVersion: ACTIVATION_ENVIRONMENTS.production.foundationMigrationVersion,
    executeGrants: "after_snapshot_separate_yes",
  },
  executeGrants: {
    doc: "docs/platform/AIPIFY_COMMERCIAL_RPC_EXECUTE_GRANTS_YES_PACKAGE_V4.md",
    sqlPath: COMMERCIAL_BILLING_SQL_CANDIDATES.executeGrants.path,
    sqlSha256: COMMERCIAL_BILLING_SQL_CANDIDATES.executeGrants.sha256,
    status: "STAGING_APPLIED_PRODUCTION_NOT_APPLIED",
    stagingLedgerVersion: ACTIVATION_ENVIRONMENTS.staging.executeGrantsMigrationVersion,
    grants: "service_role_only",
  },
  stripeTestModeFirstPayment: {
    doc: "docs/platform/AIPIFY_COMMERCIAL_STRIPE_TEST_MODE_FIRST_PAYMENT_YES_PACKAGE_V4.md",
    status: "BLOCKED_PREVIEW_STRIPE_TEST_CREDENTIALS_MISSING",
    productionLive: false,
    purchaseCta: false,
  },
} as const;

const YES_PACKAGE_BY_APPROVAL: Readonly<Record<string, string>> = {
  production_sql_apply_license_foundation: COMMERCIAL_ACTIVATION_YES_PACKAGES.foundationProduction.doc,
  staging_apply_snapshot_read_rpc_only: COMMERCIAL_ACTIVATION_YES_PACKAGES.snapshotReadStaging.doc,
  execute_grant_role_matrix: COMMERCIAL_ACTIVATION_YES_PACKAGES.executeGrants.doc,
  staging_apply_snapshot_read_rpc_and_execute_grants: COMMERCIAL_ACTIVATION_YES_PACKAGES.executeGrants.doc,
  production_execute_grants_service_role_only: COMMERCIAL_ACTIVATION_YES_PACKAGES.executeGrants.doc,
  production_apply_snapshot_read_rpc_only: COMMERCIAL_ACTIVATION_YES_PACKAGES.snapshotReadProduction.doc,
  stripe_live_activation_and_secrets: COMMERCIAL_ACTIVATION_YES_PACKAGES.stripeTestModeFirstPayment.doc,
};

/** V2 additions: Staging EXECUTE applied V5; Production EXECUTE of the same candidate remains open. */
const V2_ADDITIONS = ["production_execute_grants_service_role_only"] as const;

/** V3: Production snapshot read RPC is its own YES (Staging snapshot is applied; Production is not). */
const V3_ADDITIONS = ["production_apply_snapshot_read_rpc_only"] as const;

/** Every open owner decision (V1 list unchanged, plus V2 splits). Always status "open" in code. */
export function listOpenOwnerApprovals(): readonly OpenOwnerApproval[] {
  const v1: OpenOwnerApproval[] = COMMERCIAL_OPEN_OWNER_APPROVALS.map((key) => ({
    key,
    status: "open",
    blocksFirstKompisPayment: KOMPIS_BLOCKING.has(key),
    yesPackage: YES_PACKAGE_BY_APPROVAL[key] ?? null,
    v2Addition: false,
    v3Addition: false,
  }));
  const v2: OpenOwnerApproval[] = V2_ADDITIONS.map((key) => ({
    key,
    status: "open",
    blocksFirstKompisPayment: true,
    yesPackage: YES_PACKAGE_BY_APPROVAL[key] ?? null,
    v2Addition: true,
    v3Addition: false,
  }));
  const v3: OpenOwnerApproval[] = V3_ADDITIONS.map((key) => ({
    key,
    status: "open",
    blocksFirstKompisPayment: true,
    yesPackage: YES_PACKAGE_BY_APPROVAL[key] ?? null,
    v2Addition: false,
    v3Addition: true,
  }));
  return Object.freeze([...v1, ...v2, ...v3]);
}

/** Cross-check helper: the matrix writers must agree with the V1 compile-time master switches. */
export function activationMatrixAgreesWithMasterSwitches(): boolean {
  const s = COMMERCIAL_BILLING_SALES_MASTER.switches;
  const r = ACTIVATION_READINESS;
  return (
    r.stripeLive === s.stripeLiveEnabled &&
    r.checkoutLive === s.liveCheckoutSessionCreationEnabled &&
    r.payoutLive === s.payoutActivationEnabled &&
    r.percentCommission === s.percentCommissionActivatable &&
    r.invoiceSend === s.invoiceSendingEnabled
  );
}

/** Cross-check helper: the fact baseline must agree with the parent-verified apply evidence. */
export function activationFactsAgreeWithApplyEvidence(): boolean {
  const e = COMMERCIAL_BILLING_APPLY_EVIDENCE;
  const r = ACTIVATION_READINESS;
  return (
    r.stagingFoundationApplied === e.staging.foundationApplied &&
    r.productionFoundationApplied === e.production.foundationApplied &&
    r.snapshotRpcAvailable === e.staging.snapshotRpcInstalled &&
    r.productionSnapshotRpcAvailable === e.production.snapshotRpcInstalled &&
    r.snapshotRpcExecuteGranted === (e.staging.snapshotRpcExecuteGranted || e.production.snapshotRpcExecuteGranted) &&
    ACTIVATION_ENVIRONMENTS.production.foundationMigrationVersion === e.production.foundationLedgerVersion &&
    ACTIVATION_ENVIRONMENTS.staging.foundationMigrationVersion === e.staging.foundationLedgerVersion
  );
}
