import assert from "node:assert/strict";
import { buildSystemHealthSnapshot } from "./system-health-contract";
import type { PlatformMetrics } from "./types";

const metrics: PlatformMetrics = {
  revenue: {
    mrr: 0,
    arr: 0,
    trial_to_paid_conversion_rate: 0,
    outstanding_invoice_amount: 0,
    average_revenue_per_customer: 0,
  },
  customers: { total: 1, active: 1, trial: 0, paused: 0, cancelled: 0, overdue: 0 },
  installations: { total: 1, active: 1, failed: 0, average_per_customer: 1 },
  ai_activity: {
    support_requests_handled: 0,
    automated_tasks_completed: 0,
    ai_recommendations_generated: 0,
    average_assistant_response_time_seconds: 0,
  },
  growth: {
    new_customers_30d: 0,
    new_installations_30d: 0,
    most_used_modules: [],
    customer_retention_rate: 0,
  },
};

{
  const snap = buildSystemHealthSnapshot({
    metrics,
    providers: [
      { provider: "stripe", customer_count: 1, active_count: 1, trialing_count: 0, failed_count: 0 },
    ],
  });
  const stripe = snap.services.find((s) => s.id === "stripe");
  assert.ok(stripe);
  assert.equal(stripe!.status, "pending");
  assert.equal(stripe!.phase, "configured");
  assert.equal(snap.summaryKey, "attentionRequired");
  assert.ok(snap.services.some((s) => s.id === "stripeWebhooks"));
  assert.ok(snap.services.some((s) => s.id === "installWebhooks"));
  assert.notEqual(snap.summaryKey, "allClear");
}

{
  const snap = buildSystemHealthSnapshot({ metrics: null, providers: [] });
  assert.equal(snap.summaryKey, "attentionRequired");
  const supabase = snap.services.find((s) => s.id === "supabase");
  assert.equal(supabase?.phase, "unknown");
}

console.log("system-health-contract.test.ts: ok");
