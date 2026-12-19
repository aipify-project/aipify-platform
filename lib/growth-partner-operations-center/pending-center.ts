import { growthPartnerSalesRightsGranted } from "./certification-gate";

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function trainingFromDashboard(raw: JsonRecord): unknown[] {
  if (!Array.isArray(raw.training_modules)) return [];
  return raw.training_modules.map((item) => {
    const row = asRecord(item);
    return {
      module_key: asString(row.module_key),
      module_title: asString(row.module_title),
      status: asString(row.status) || "not_started",
      sort_order: asNumber(row.sort_order),
      item_type: "training_module",
    };
  });
}

/** Honest pending seller workspace when the operations-center RPC is unavailable. */
export function buildPendingGrowthPartnerOperationsCenter(input: {
  partnerStatus?: string | null;
  certificationStatus?: string | null;
  dashboard?: unknown;
}): JsonRecord {
  const dashboard = asRecord(input.dashboard);
  const partnerStatus =
    asString(dashboard.partner_status) || input.partnerStatus || "certification_required";
  const certificationStatus =
    asString(dashboard.certification_status) || input.certificationStatus || "pending";
  const certified = growthPartnerSalesRightsGranted(partnerStatus, certificationStatus);
  const training = trainingFromDashboard(dashboard);
  const completed = training.filter((item) => asRecord(item).status === "completed").length;

  return {
    found: true,
    partner_status: partnerStatus,
    certification_status: certificationStatus,
    certification_status_key: certified ? "verified" : "waiting",
    certification_status_label: certified
      ? "Verified — Certified Growth Partner"
      : "Waiting — Certification Required",
    can_manage: false,
    training_progress_pct: asNumber(dashboard.training_progress_pct),
    training_completed_count: completed,
    training_total_count: training.length,
    training_center: training,
    dashboard_metrics: [],
    lead_management: [],
    opportunity_pipeline: [],
    customer_portfolio: [],
    commission_center: [],
    payout_center: [],
    marketing_resources: [],
    performance_center: [],
    growth_recommendations: [],
    recent_activity: [],
    statistics: { lead_count: 0, opportunity_count: 0, customer_count: 0, resource_count: 0 },
  };
}

export function stripUncertifiedSalesLinks(payload: unknown): unknown {
  const row = asRecord(payload);
  if (row.found !== true) return payload;
  if (growthPartnerSalesRightsGranted(asString(row.partner_status), asString(row.certification_status))) {
    return payload;
  }
  const next = { ...row };
  delete next.partner_link;
  return next;
}
