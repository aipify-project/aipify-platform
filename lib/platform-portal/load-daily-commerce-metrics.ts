import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  buildDailyCommerceMetrics,
  europeOsloDayBounds,
  extractCheckoutAmountMajor,
  extractCommerceIdentityFromPayload,
  rollingElapsedWindowBounds,
  type DailyCommerceMetrics,
  type DailyCommerceOrgRow,
  type DailyCommerceSaleRow,
} from "./daily-commerce-metrics";

/**
 * Read-only aggregate for Platform dashboard cards.
 * Fail-closed to empty inputs → metrics show zero/unavailable honestly.
 * Loads enough history to cover calendar "today" (Europe/Oslo), rolling 24h,
 * and a short recent-sales list. Uses provider paid timestamps when present.
 */
export async function loadDailyCommerceMetricsForDashboard(
  now: Date = new Date()
): Promise<DailyCommerceMetrics> {
  const day = europeOsloDayBounds(now);
  const rolling = rollingElapsedWindowBounds(now, 24);
  // Look-back covers today start, rolling 24h start, and recent sales history.
  const lookbackStartMs = Math.min(
    day.start.getTime(),
    rolling.start.getTime(),
    now.getTime() - 31 * 24 * 60 * 60 * 1000
  );
  const lookbackStartIso = new Date(lookbackStartMs).toISOString();
  const sales: DailyCommerceSaleRow[] = [];
  const newOrgs: DailyCommerceOrgRow[] = [];

  try {
    const admin = createServiceRoleClient();
    const { data: events } = await admin
      .from("payment_events")
      .select("provider, event_type, provider_event_id, status, created_at, raw_payload, customer_id")
      .eq("provider", "stripe")
      .gte("created_at", lookbackStartIso)
      .lte("created_at", now.toISOString())
      .order("created_at", { ascending: false })
      .limit(1000);

    for (const row of events ?? []) {
      const ingestedAtIso = typeof row.created_at === "string" ? row.created_at : "";
      if (!ingestedAtIso) continue;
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
      const identity = extractCommerceIdentityFromPayload(row.raw_payload);
      const organizationId =
        extracted.organizationId ||
        (typeof row.customer_id === "string" ? row.customer_id : null);
      sales.push({
        organizationId,
        amountMajor: extracted.amountMajor,
        currency: extracted.currency,
        createdAtIso: extracted.paidAtIso || ingestedAtIso,
        providerEventId,
        productKey: extracted.productKey,
        paymentStatus: "paid",
        provider: typeof row.provider === "string" ? row.provider : "stripe",
        invoiceRef: identity.invoiceRef,
        checkoutSessionId: identity.checkoutSessionId,
        paymentIntentId: identity.paymentIntentId,
        subscriptionId: identity.subscriptionId,
      });
    }

    const { data: orgs } = await admin
      .from("organizations")
      .select("id, created_at")
      .gte("created_at", lookbackStartIso)
      .lte("created_at", now.toISOString())
      .limit(1000);

    for (const row of orgs ?? []) {
      if (typeof row.id !== "string" || typeof row.created_at !== "string") continue;
      newOrgs.push({ organizationId: row.id, createdAtIso: row.created_at });
    }
  } catch {
    // leave empty → buildDailyCommerceMetrics returns honest zeros/unavailable
  }

  return buildDailyCommerceMetrics({ now, sales, newOrgs });
}
