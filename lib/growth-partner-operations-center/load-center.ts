import type { SupabaseClient } from "@supabase/supabase-js";
import { isMissingGrowthPartnerRuntime } from "./certification-gate";
import {
  buildPendingGrowthPartnerOperationsCenter,
  stripUncertifiedSalesLinks,
} from "./pending-center";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/**
 * Load the seller workspace from the canonical operations-center RPC.
 * If that runtime is missing, fall back to the existing dashboard or access helper
 * and never invent sales rights, metrics, or links.
 */
export async function loadGrowthPartnerOperationsCenter(
  supabase: SupabaseClient,
): Promise<{ ok: true; data: unknown } | { ok: false; status: number; error: string }> {
  const ops = await supabase.rpc("get_growth_partner_operations_center");
  if (!ops.error && ops.data) {
    return { ok: true, data: stripUncertifiedSalesLinks(ops.data) };
  }

  if (ops.error && !isMissingGrowthPartnerRuntime(ops.error.message)) {
    return { ok: false, status: 400, error: "unavailable" };
  }

  const dashboard = await supabase.rpc("get_growth_partner_dashboard");
  if (!dashboard.error && asRecord(dashboard.data).found === true) {
    return {
      ok: true,
      data: buildPendingGrowthPartnerOperationsCenter({ dashboard: dashboard.data }),
    };
  }

  const access = await supabase.rpc("_gp456_access");
  const accessRow = asRecord(access.data);
  if (!access.error && accessRow.found === true) {
    return {
      ok: true,
      data: buildPendingGrowthPartnerOperationsCenter({
        partnerStatus: typeof accessRow.partner_status === "string" ? accessRow.partner_status : null,
        certificationStatus:
          typeof accessRow.certification_status === "string" ? accessRow.certification_status : null,
      }),
    };
  }

  if (accessRow.found === false) {
    return { ok: true, data: { found: false, error: "Growth Partner profile not found" } };
  }

  return { ok: false, status: 503, error: "unavailable" };
}
