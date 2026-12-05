/**
 * Commission rule snapshots — sync cannot silently publish or overwrite approved commission.
 */

export type CicCommissionSnapshot = {
  snapshotId: string;
  canonicalProductId: string;
  mode: "fixed" | "percent";
  fixedAmountMajor: number | null;
  percentRate: number | null;
  currency: string;
  approvedAt: string;
  approvedByActorId: string;
};

export type CicSyncCommissionDecision =
  | { action: "preserve_approved"; reason: "approved_snapshot_locked" }
  | { action: "allow_draft_update"; reason: "not_published" }
  | {
      action: "conflict";
      reason: "incoming_differs_from_approved";
      approved: CicCommissionSnapshot;
    };

export function decideCommissionSyncOverwrite(opts: {
  publicationStatus: "draft" | "published" | "archived" | "excluded";
  approvedSnapshot: CicCommissionSnapshot | null;
  incoming: {
    mode: "fixed" | "percent";
    fixedAmountMajor: number | null;
    percentRate: number | null;
    currency: string;
  };
}): CicSyncCommissionDecision {
  if (opts.publicationStatus !== "published" || !opts.approvedSnapshot) {
    return { action: "allow_draft_update", reason: "not_published" };
  }

  const snap = opts.approvedSnapshot;
  const same =
    snap.mode === opts.incoming.mode &&
    snap.currency === opts.incoming.currency &&
    snap.fixedAmountMajor === opts.incoming.fixedAmountMajor &&
    snap.percentRate === opts.incoming.percentRate;

  if (same) {
    return { action: "preserve_approved", reason: "approved_snapshot_locked" };
  }

  return {
    action: "conflict",
    reason: "incoming_differs_from_approved",
    approved: snap,
  };
}
