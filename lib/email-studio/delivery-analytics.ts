/**
 * Delivery analytics contract for Email Studio.
 * Never fabricates zeros — unavailable until Agent 5 / Core delivery metrics exist.
 */

import { listSalesPartnerOutboxHandoffs } from "@/lib/sales-partner-commercial-product/email-outbox-contract";
import { salesPartnerEmailSendGates } from "@/lib/sales-partner-commercial-product/email-engine";

export type EmailStudioMetricAvailability = "verified_zero" | "unavailable" | "live";

export type EmailStudioDeliveryMetric = {
  id: "sent" | "delivered" | "bounced" | "suppressed" | "failed" | "link_clicks";
  availability: EmailStudioMetricAvailability;
  /** Present only when availability is verified_zero or live. */
  value: number | null;
  source: "core_delivery_events" | "none";
};

export type EmailStudioDeliveryAnalytics = {
  transportOpen: boolean;
  metrics: EmailStudioDeliveryMetric[];
  outboxHandoffs: number;
  mappedAgent3Events: number;
  note: "metrics_unavailable_until_delivery_source";
};

export function getEmailStudioDeliveryAnalytics(): EmailStudioDeliveryAnalytics {
  const gates = salesPartnerEmailSendGates();
  const handoffs = listSalesPartnerOutboxHandoffs();
  const metricIds: EmailStudioDeliveryMetric["id"][] = [
    "sent",
    "delivered",
    "bounced",
    "suppressed",
    "failed",
    "link_clicks",
  ];

  return {
    transportOpen: Boolean(gates.productionSend || gates.stagingSend),
    metrics: metricIds.map((id) => ({
      id,
      availability: "unavailable",
      value: null,
      source: "none",
    })),
    outboxHandoffs: handoffs.length,
    mappedAgent3Events: handoffs.filter((h) => h.agent3Event).length,
    note: "metrics_unavailable_until_delivery_source",
  };
}
