"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AipifyEmptyState } from "@/components/branding";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { createClient } from "@/lib/supabase/client";
import { buildSystemHealthSnapshot } from "@/lib/platform/system-health-contract";
import {
  extractStripeHealthCard,
  mapStripeCardToFulfillmentSignal,
  resolveStripeWebhookUrlFromHealth,
} from "@/lib/platform/payment-health-to-system-status";
import { parsePaymentProviderHealthCenter } from "@/lib/payment-provider-health";
import type { PaymentProviderSummary, PlatformMetrics, PlatformServiceStatus } from "@/lib/platform/types";
import type { StripeFulfillmentHealthSignal } from "@/lib/platform/stripe-webhook-health";

type PlatformSystemStatusPanelProps = {
  labels: {
    title: string;
    subtitle: string;
    loading: string;
    empty: string;
    operational: string;
    degraded: string;
    outage: string;
    pending: string;
    aiSummaryTitle: string;
    pulseLabel: string;
    lastChecked: string;
    summaries: {
      attentionRequired: string;
      unknown: string;
      allClear: string;
    };
    nextActions: {
      confirmStripeFulfillment: string;
      reviewPaymentProviders: string;
      reviewInstallations: string;
      emailTransportOff: string;
      retryHealth: string;
    };
    services: {
      supabase: string;
      resend: string;
      klarna: string;
      stripe: string;
      aipifyApi: string;
      installWebhooks: string;
      stripeWebhooks: string;
    };
    details: {
      supabase: string;
      resend: string;
      klarna: string;
      stripe: string;
      aipifyApi: string;
      installWebhooks: string;
      stripeWebhooks: string;
    };
    stripeWebhookDetails: {
      legacyEndpoint: string;
      canonicalPendingFulfillment: string;
      configuredNoSignedEvidence: string;
      fulfillmentVerified: string;
      fulfillmentStale: string;
      fulfillmentUnknown: string;
      emailTransportSeparate: string;
    };
  };
};

function statusLabel(status: PlatformServiceStatus, labels: PlatformSystemStatusPanelProps["labels"]) {
  switch (status) {
    case "operational":
      return labels.operational;
    case "degraded":
      return labels.degraded;
    case "outage":
      return labels.outage;
    case "pending":
      return labels.pending;
  }
}

function statusKind(
  status: PlatformServiceStatus,
): "completed" | "needs_attention" | "waiting" | "restricted" {
  if (status === "operational") return "completed";
  if (status === "degraded" || status === "outage") return "needs_attention";
  if (status === "pending") return "waiting";
  return "restricted";
}

function serviceName(
  id: string,
  labels: PlatformSystemStatusPanelProps["labels"],
): string {
  const map = labels.services as Record<string, string>;
  return map[id] ?? id;
}

function serviceDetail(
  id: string,
  labels: PlatformSystemStatusPanelProps["labels"],
  detailKey?: string | null,
): string {
  if (id === "stripeWebhooks" && detailKey) {
    const stripeDetails = labels.stripeWebhookDetails as Record<string, string>;
    if (stripeDetails[detailKey]) return stripeDetails[detailKey];
  }
  const map = labels.details as Record<string, string>;
  return map[id] ?? "";
}

export default function PlatformSystemStatusPanel({ labels }: PlatformSystemStatusPanelProps) {
  const [metrics, setMetrics] = useState<PlatformMetrics | null>(null);
  const [providers, setProviders] = useState<PaymentProviderSummary[]>([]);
  const [stripeWebhookUrl, setStripeWebhookUrl] = useState(
    "https://app.aipify.ai/api/webhooks/stripe",
  );
  const [stripeFulfillment, setStripeFulfillment] =
    useState<StripeFulfillmentHealthSignal | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const supabase = createClient();
      const [metricsResult, providersResult, healthRes] = await Promise.all([
        supabase.rpc("get_platform_metrics"),
        supabase.rpc("list_platform_payment_providers"),
        fetch("/api/payment-provider-health/overview", { credentials: "same-origin" }).catch(
          () => null,
        ),
      ]);

      let nextWebhookUrl = "https://app.aipify.ai/api/webhooks/stripe";
      let nextFulfillment: StripeFulfillmentHealthSignal | null = null;
      if (healthRes?.ok) {
        try {
          const center = parsePaymentProviderHealthCenter(await healthRes.json());
          const card = extractStripeHealthCard(center);
          nextWebhookUrl = resolveStripeWebhookUrlFromHealth(card);
          nextFulfillment = mapStripeCardToFulfillmentSignal(card);
        } catch {
          // Keep canonical URL + unknown fulfillment — never invent healthy.
        }
      }

      if (!cancelled) {
        setMetrics(
          metricsResult.error || !metricsResult.data
            ? null
            : (metricsResult.data as PlatformMetrics),
        );
        setProviders(
          providersResult.error || !providersResult.data
            ? []
            : (providersResult.data as PaymentProviderSummary[]),
        );
        setStripeWebhookUrl(nextWebhookUrl);
        setStripeFulfillment(nextFulfillment);
        setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  const snapshot = useMemo(
    () =>
      buildSystemHealthSnapshot({
        metrics,
        providers,
        stripeWebhookUrl,
        stripeFulfillment,
      }),
    [metrics, providers, stripeWebhookUrl, stripeFulfillment],
  );

  if (loading) {
    return <p className="text-sm text-gray-500">{labels.loading}</p>;
  }

  if (!metrics && snapshot.services.every((s) => s.phase === "unknown")) {
    return <AipifyEmptyState message={labels.empty} pulseLabel={labels.pulseLabel} />;
  }

  const summaryText = labels.summaries[snapshot.summaryKey];

  return (
    <div className="w-full">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
          {labels.title}
        </h1>
        <p className="mt-2 text-base text-gray-500">{labels.subtitle}</p>
        <p className="mt-2 text-xs text-gray-500">
          {labels.lastChecked}: {new Date(snapshot.checkedAt).toLocaleString()}
        </p>
      </div>

      <section className="mb-6 rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/60 via-white to-indigo-50/30 p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">{labels.aiSummaryTitle}</h2>
        <p className="mt-3 text-sm leading-relaxed text-gray-700">{summaryText}</p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {snapshot.services.map((service) => {
          const actionLabel =
            service.nextActionKey &&
            (labels.nextActions as Record<string, string>)[service.nextActionKey];
          return (
            <article
              key={service.id}
              className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">
                    {serviceName(service.id, labels)}
                  </h2>
                  <div className="mt-2">
                    <AipifyStatusBadge
                      kind={statusKind(service.status)}
                      label={statusLabel(service.status, labels)}
                    />
                  </div>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-gray-500">
                {serviceDetail(service.id, labels, service.detailKey)}
              </p>
              {service.nextActionHref && actionLabel ? (
                <p className="mt-3">
                  <Link
                    href={service.nextActionHref}
                    className="text-sm font-medium text-indigo-700 underline hover:text-indigo-900"
                  >
                    {actionLabel}
                  </Link>
                </p>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
