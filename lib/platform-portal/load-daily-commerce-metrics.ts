import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  buildDailyCommerceMetrics,
  europeOsloDayBounds,
  extractCheckoutAmountMajor,
  type DailyCommerceMetrics,
  type DailyCommerceOrgRow,
  type DailyCommerceSaleRow,
} from "./daily-commerce-metrics";

/**
 * Read-only aggregate for Platform dashboard cards.
 * Fail-closed to empty inputs → metrics show zero/unavailable honestly.
 */
export async function loadDailyCommerceMetricsForDashboard(
  now: Date = new Date()
): Promise<DailyCommerceMetrics> {
  const bounds = europeOsloDayBounds(now);
  const sales: DailyCommerceSaleRow[] = [];
  const newOrgs: DailyCommerceOrgRow[] = [];

  try {
    const admin = createServiceRoleClient();
    const { data: events } = await admin
      .from("payment_events")
      .select("provider, event_type, provider_event_id, status, created_at, raw_payload, customer_id")
      .eq("provider", "stripe")
      .gte("created_at", bounds.startIso)
      .lt("created_at", bounds.endIso)
      .limit(500);

    for (const row of events ?? []) {
      const createdAtIso = typeof row.created_at === "string" ? row.created_at : "";
      if (!createdAtIso) continue;
      const status = typeof row.status === "string" ? row.status.trim() : "";
      // Soft-superseded synthetic rows and non-settled statuses are never sales.
      if (status === "superseded_by_canonical_evt") continue;
      const providerEventId =
        typeof row.provider_event_id === "string" ? row.provider_event_id.trim() : "";
      // Canonical Stripe receipts only — exclude synthetic UUID provider_event_id rows.
      if (!providerEventId.startsWith("evt_")) continue;
      const eventType = typeof row.event_type === "string" ? row.event_type.trim() : "";
      if (eventType && eventType !== "payment_succeeded") continue;
      const extracted = extractCheckoutAmountMajor(row.raw_payload);
      const organizationId =
        extracted.organizationId ||
        (typeof row.customer_id === "string" ? row.customer_id : null);
      sales.push({
        organizationId,
        amountMajor: extracted.amountMajor,
        currency: extracted.currency,
        createdAtIso,
        providerEventId,
      });
    }

    const { data: orgs } = await admin
      .from("organizations")
      .select("id, created_at")
      .gte("created_at", bounds.startIso)
      .lt("created_at", bounds.endIso)
      .limit(500);

    for (const row of orgs ?? []) {
      if (typeof row.id !== "string" || typeof row.created_at !== "string") continue;
      newOrgs.push({ organizationId: row.id, createdAtIso: row.created_at });
    }
  } catch {
    // leave empty → buildDailyCommerceMetrics returns honest zeros/unavailable
  }

  return buildDailyCommerceMetrics({ now, sales, newOrgs });
}
