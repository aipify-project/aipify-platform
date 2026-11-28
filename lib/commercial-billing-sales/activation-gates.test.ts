import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  ACTIVATION_ACTIONS,
  ACTIVATION_CODE_LOCKS,
  ACTIVATION_READINESS,
  activationFactsAgreeWithApplyEvidence,
  resolveActivationReadinessForEnvironment,
  COMMERCIAL_ACTIVATION_YES_PACKAGES,
  ActivationBlockedError,
  activationMatrixAgreesWithMasterSwitches,
  assertActivationAllowed,
  evaluateActivation,
  listOpenOwnerApprovals,
  resolveActivationReadiness,
} from "./activation-gates";
import {
  COMMERCIAL_BILLING_APPLY_EVIDENCE,
  COMMERCIAL_BILLING_SQL_CANDIDATES,
  COMMERCIAL_RESOLVED_OWNER_APPROVALS,
} from "./contract";
import { AGENT_CONTRACT_RULES } from "./agent-contracts";

const root = process.cwd();

test("activation matrix: writers always false; Staging+Production foundation and Staging snapshot+EXECUTE evidence true", () => {
  const m = ACTIVATION_READINESS;
  assert.equal(m.stagingFoundationApplied, true);
  assert.equal(m.productionFoundationApplied, true);
  // Staging has snapshot RPC + service_role EXECUTE; Production snapshot absent.
  assert.equal(m.snapshotRpcAvailable, true);
  assert.equal(m.productionSnapshotRpcAvailable, false);
  assert.equal(m.snapshotRpcExecuteGranted, true);
  assert.equal(m.stripeLive, false);
  assert.equal(m.checkoutLive, false);
  assert.equal(m.payoutLive, false);
  assert.equal(m.percentCommission, false);
  assert.equal(m.invoiceSend, false);
  assert.equal(ACTIVATION_CODE_LOCKS.writersEnabledInCode, false);
  assert.equal(activationMatrixAgreesWithMasterSwitches(), true);
  assert.equal(activationFactsAgreeWithApplyEvidence(), true);
});

test("snapshot evidence is environment-specific: Staging EXECUTE service_role; Production absent", () => {
  const st = resolveActivationReadinessForEnvironment("staging");
  const pr = resolveActivationReadinessForEnvironment("production");
  assert.equal(st.snapshotRpcAvailable, true);
  assert.equal(pr.snapshotRpcAvailable, false);
  assert.equal(st.productionSnapshotRpcAvailable, false);
  assert.equal(pr.productionSnapshotRpcAvailable, false);
  assert.equal(st.snapshotRpcExecuteGranted, true);
  assert.equal(pr.snapshotRpcExecuteGranted, false);
  for (const r of [st, pr]) {
    for (const k of ["stripeLive", "checkoutLive", "payoutLive", "percentCommission", "invoiceSend"] as const) {
      assert.equal(r[k], false, k);
    }
  }
  assert.equal(COMMERCIAL_BILLING_APPLY_EVIDENCE.production.foundationLedgerVersion, "20261128213429");
  assert.equal(COMMERCIAL_BILLING_APPLY_EVIDENCE.production.foundationSeeds, 0);
  assert.equal(COMMERCIAL_BILLING_APPLY_EVIDENCE.production.cspPartnersUnchanged, 2);
  assert.equal(COMMERCIAL_BILLING_APPLY_EVIDENCE.production.anonOrAuthenticatedGrants, false);
  assert.equal(COMMERCIAL_BILLING_APPLY_EVIDENCE.staging.executeGrantsLedgerVersion, "20261128224952");
  assert.equal(COMMERCIAL_BILLING_APPLY_EVIDENCE.staging.executeGrantsAnonAuthenticated, false);
  assert.equal(COMMERCIAL_BILLING_SQL_CANDIDATES.foundation.productionApplied, true);
  assert.equal(COMMERCIAL_BILLING_SQL_CANDIDATES.snapshotRead.stagingApplied, true);
  assert.equal(COMMERCIAL_BILLING_SQL_CANDIDATES.snapshotRead.productionApplied, false);
  assert.equal(COMMERCIAL_BILLING_SQL_CANDIDATES.executeGrants.stagingApplied, true);
  assert.equal(COMMERCIAL_BILLING_SQL_CANDIDATES.executeGrants.productionApplied, false);
});

test("snapshot read allowed on Staging facts; CTA and checkout stay closed; Production snapshot apply locked", () => {
  const read = evaluateActivation("read_license_snapshot_rpc");
  assert.equal(read.allowed, true);
  // A caller-supplied fact cannot open writers, and the CTA stays closed even with facts all true.
  const cta = evaluateActivation("enable_purchase_cta", {
    productionFoundationApplied: true,
    snapshotRpcAvailable: true,
    productionSnapshotRpcAvailable: true,
    snapshotRpcExecuteGranted: true,
  });
  assert.equal(cta.allowed, false);
  if (!cta.allowed) {
    assert.ok(cta.missingGates.includes("checkoutLive"));
    assert.ok(cta.reasons.includes("writer_locked_in_code"));
  }
  const prodCta = evaluateActivation("enable_purchase_cta");
  assert.equal(prodCta.allowed, false);
  if (!prodCta.allowed) assert.ok(prodCta.missingGates.includes("productionSnapshotRpcAvailable"));
  const prodSnap = evaluateActivation("apply_production_snapshot_read_sql");
  assert.equal(prodSnap.allowed, false);
  if (!prodSnap.allowed) {
    assert.equal(prodSnap.ownerApproval, "production_apply_snapshot_read_rpc_only");
    assert.ok(prodSnap.reasons.includes("writer_locked_in_code"));
  }
  const prodRead = evaluateActivation("read_license_snapshot_rpc", resolveActivationReadinessForEnvironment("production"));
  assert.equal(prodRead.allowed, false);
});

test("evaluateActivation fail-closed for every writer action", () => {
  for (const action of ACTIVATION_ACTIONS) {
    const d = evaluateActivation(action);
    if (action === "read_license_snapshot_rpc") {
      assert.equal(d.allowed, true, action);
      continue;
    }
    assert.equal(d.allowed, false, action);
    assert.ok(d.reasons.includes("writer_locked_in_code") || d.reasons.includes("owner_approval_required"));
  }
});

test("assertActivationAllowed throws ActivationBlockedError for writers", () => {
  assert.throws(
    () => assertActivationAllowed("create_live_checkout_session"),
    (err: unknown) => err instanceof ActivationBlockedError,
  );
});

test("resolveActivationReadiness ignores writer flips from callers", () => {
  const r = resolveActivationReadiness({
    stripeLive: true,
    checkoutLive: true,
    stagingFoundationApplied: true,
  } as never);
  assert.equal(r.stripeLive, false);
  assert.equal(r.checkoutLive, false);
  assert.equal(r.stagingFoundationApplied, true);
});

test("open owner approvals: Staging grants resolved; Production snapshot + Production EXECUTE + Stripe remain open", () => {
  const open = listOpenOwnerApprovals();
  const keys = open.map((o) => o.key);
  assert.ok(!keys.includes("production_sql_apply_license_foundation"));
  assert.ok(!keys.includes("staging_apply_snapshot_read_rpc_only"));
  assert.ok(!keys.includes("staging_apply_execute_grants_service_role_only"));
  assert.ok("production_sql_apply_license_foundation" in COMMERCIAL_RESOLVED_OWNER_APPROVALS);
  assert.ok("staging_apply_snapshot_read_rpc_only" in COMMERCIAL_RESOLVED_OWNER_APPROVALS);
  assert.ok("staging_apply_execute_grants_service_role_only" in COMMERCIAL_RESOLVED_OWNER_APPROVALS);
  assert.ok(keys.includes("production_apply_snapshot_read_rpc_only"));
  assert.ok(keys.includes("production_execute_grants_service_role_only"));
  assert.ok(keys.includes("vat_rate_source_and_stripe_tax_vs_manual"));
  assert.ok(keys.includes("live_checkout_session_creation"));
  assert.ok(keys.includes("stripe_live_activation_and_secrets"));
});

test("YES packages pin full SHAs matching SQL candidates on disk", () => {
  assert.equal(
    COMMERCIAL_ACTIVATION_YES_PACKAGES.foundationProduction.sqlSha256,
    COMMERCIAL_BILLING_SQL_CANDIDATES.foundation.sha256,
  );
  assert.equal(
    COMMERCIAL_ACTIVATION_YES_PACKAGES.snapshotReadStaging.sqlSha256,
    COMMERCIAL_BILLING_SQL_CANDIDATES.snapshotRead.sha256,
  );

  for (const pkg of [
    COMMERCIAL_ACTIVATION_YES_PACKAGES.foundationProduction,
    COMMERCIAL_ACTIVATION_YES_PACKAGES.snapshotReadStaging,
    COMMERCIAL_ACTIVATION_YES_PACKAGES.snapshotReadProduction,
    COMMERCIAL_ACTIVATION_YES_PACKAGES.executeGrants,
  ]) {
    const sql = join(root, pkg.sqlPath);
    assert.equal(existsSync(sql), true, pkg.sqlPath);
    const hash = createHash("sha256").update(readFileSync(sql)).digest("hex");
    assert.equal(hash, pkg.sqlSha256, pkg.sqlPath);
    assert.equal(existsSync(join(root, pkg.doc)), true, pkg.doc);
  }
  assert.equal(existsSync(join(root, COMMERCIAL_ACTIVATION_YES_PACKAGES.stripeTestModeFirstPayment.doc)), true);
  assert.equal(
    COMMERCIAL_ACTIVATION_YES_PACKAGES.snapshotReadProduction.sqlSha256,
    COMMERCIAL_BILLING_SQL_CANDIDATES.snapshotRead.sha256,
  );
  assert.equal(
    COMMERCIAL_ACTIVATION_YES_PACKAGES.executeGrants.sqlSha256,
    COMMERCIAL_BILLING_SQL_CANDIDATES.executeGrants.sha256,
  );
  const open = listOpenOwnerApprovals();
  const prodSnap = open.find((o) => o.key === "production_apply_snapshot_read_rpc_only");
  assert.equal(prodSnap?.v3Addition, true);
  assert.equal(prodSnap?.yesPackage, COMMERCIAL_ACTIVATION_YES_PACKAGES.snapshotReadProduction.doc);
  const exec = open.find((o) => o.key === "production_execute_grants_service_role_only");
  assert.equal(exec?.yesPackage, COMMERCIAL_ACTIVATION_YES_PACKAGES.executeGrants.doc);
  assert.equal(COMMERCIAL_ACTIVATION_YES_PACKAGES.executeGrants.status, "STAGING_APPLIED_PRODUCTION_NOT_APPLIED");
});

test("Agent 2/3/4 contract rules: no purchase CTA; analytics verified-only; no statusbar mutate", () => {
  assert.equal(AGENT_CONTRACT_RULES.agent2.purchaseCtaFromThisModule, false);
  assert.equal(AGENT_CONTRACT_RULES.agent3.analyticsPurchaseRequiresVerifiedPayment, true);
  assert.equal(AGENT_CONTRACT_RULES.agent4.mutatesGlobalStatusbar, false);
});

test("YES package statuses: Production foundation + Staging snapshot/EXECUTE APPLIED; Production still blocked", () => {
  const p = COMMERCIAL_ACTIVATION_YES_PACKAGES;
  assert.equal(p.foundationProduction.status, "APPLIED_PRODUCTION_20261128213429");
  assert.equal(p.snapshotReadStaging.status, "APPLIED_STAGING_EXECUTE_SERVICE_ROLE_20261128224952");
  assert.equal(p.snapshotReadStaging.productionSnapshot, "NOT_APPLIED_SEPARATE_YES");
  assert.equal(p.snapshotReadProduction.status, "APPLY_BLOCKED_UNTIL_OWNER_YES");
  assert.equal(p.snapshotReadProduction.projectRef, "qbcqoixhrvhnuwphefvw");
  assert.equal(p.executeGrants.status, "STAGING_APPLIED_PRODUCTION_NOT_APPLIED");
  // Docs on disk state the same facts.
  const read = (rel: string) => readFileSync(join(root, rel), "utf8");
  assert.match(read(p.foundationProduction.doc), /APPLIED_PRODUCTION/);
  assert.match(read(p.foundationProduction.doc), /20261128213429/);
  assert.match(read(p.snapshotReadStaging.doc), /APPLIED_STAGING/);
  assert.match(read(p.snapshotReadStaging.doc), new RegExp(COMMERCIAL_BILLING_APPLY_EVIDENCE.staging.snapshotLedgerVersion));
  assert.match(read(p.snapshotReadProduction.doc), /APPLY_BLOCKED_UNTIL_OWNER_YES/);
  assert.match(read(p.executeGrants.doc), /STAGING_APPLIED/);
  assert.match(read(p.executeGrants.doc), /20261128224952/);
});
