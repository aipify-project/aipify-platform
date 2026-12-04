"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, History, Wallet } from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import type { Agent2ActivityFeedItem } from "@/lib/sales-partner-commercial-product/merchant-ledger-contracts";
import {
  formatLedgerMoneyMinor,
  ledgerNumericText,
} from "@/lib/sales-partner-commercial-product/ledger-numeric-display";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";

type Props = { labels: SalesPartnerCommercialLabels };

function displayLocale(): string {
  if (typeof navigator !== "undefined" && navigator.language) return navigator.language;
  return "en";
}

function titleForItem(item: Agent2ActivityFeedItem, labels: SalesPartnerCommercialLabels): string {
  const key = item.titleKey || "";
  if (key.startsWith("merchant.conversion.")) {
    const kind = key.slice("merchant.conversion.".length);
    switch (kind) {
      case "order_paid":
        return labels.activityKindConversionOrderPaid;
      case "subscription_invoice_paid":
        return labels.activityKindConversionSubscriptionPaid;
      case "order_refunded":
        return labels.activityKindConversionRefunded;
      case "order_partial_refund":
        return labels.activityKindConversionPartialRefund;
      case "order_cancelled":
        return labels.activityKindConversionCancelled;
      case "chargeback":
        return labels.activityKindConversionChargeback;
      default:
        return labels.activityKindConversionGeneric;
    }
  }
  if (key.startsWith("merchant.settlement.")) {
    const status = key.slice("merchant.settlement.".length);
    switch (status) {
      case "ready":
      case "recorded":
        return labels.activityKindSettlementReady;
      case "in_progress":
        return labels.activityKindSettlementInProgress;
      case "approved_for_payout":
        return labels.activityKindSettlementApproved;
      case "paid":
      case "confirmed":
        return labels.activityKindSettlementPaid;
      case "on_hold":
        return labels.activityKindSettlementOnHold;
      case "void":
        return labels.activityKindSettlementVoid;
      default:
        return labels.activityKindSettlementGeneric;
    }
  }
  return labels.activityTitle;
}

export function SalesPartnerDashboardActivityPanel({ labels }: Props) {
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [coreReady, setCoreReady] = useState(true);
  const [events, setEvents] = useState<Agent2ActivityFeedItem[]>([]);

  const load = useCallback(() => {
    setLoading(true);
    void (async () => {
      try {
        const res = await fetch(`/api/app/sales-partner/ledger?surface=sales`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          coreReady?: boolean;
          agent2?: { activity?: Agent2ActivityFeedItem[] };
        } | null;
        if (!res.ok || !data?.ok) {
          setUnavailable(true);
          setEvents([]);
          return;
        }
        setUnavailable(false);
        setCoreReady(data.coreReady !== false);
        setEvents(Array.isArray(data.agent2?.activity) ? data.agent2.activity : []);
      } catch {
        setUnavailable(true);
        setEvents([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const unverified = labels.salesHubKpiUnverifiedValue;

  return (
    <section className="rounded-xl border border-[#E0E3EB] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
          <History className="h-[18px] w-[18px]" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <h2 className="text-base font-semibold text-[#172033]">{labels.activityTitle}</h2>
            <p className="mt-1 text-sm text-[#64748B]">{labels.activitySubtitle}</p>
          </div>

          {loading ? (
            <div className="flex min-h-24 items-center justify-center">
              <AipifyLoader centered />
            </div>
          ) : unavailable ? (
            <p className="text-sm text-[#64748B]" role="status">
              {labels.loadAreaFailed.replace("{area}", labels.activityTitle)}{" "}
              <button
                type="button"
                className="font-medium text-[#7950DF] underline"
                onClick={() => load()}
              >
                {labels.retry}
              </button>
            </p>
          ) : !coreReady ? (
            <p className="text-sm text-[#64748B]" role="status">
              {labels.resultsCorePending}
            </p>
          ) : events.length === 0 ? (
            <p className="text-sm text-[#64748B]">{labels.activityEmpty}</p>
          ) : (
            <ul className="divide-y divide-[#E0E3EB] rounded-xl border border-[#E0E3EB]">
              {events.map((event) => {
                const Icon =
                  event.kind === "merchant_settlement_status" ? Wallet : CheckCircle2;
                return (
                  <li
                    key={`${event.kind}:${event.entityId}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-3"
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7950DF]">
                        <Icon className="h-4 w-4" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#172033]">
                          {titleForItem(event, labels)}
                        </p>
                        <p className="text-xs tabular-nums text-[#64748B]">
                          {Number.isNaN(Date.parse(event.occurredAt))
                            ? unverified
                            : new Date(event.occurredAt).toLocaleString(displayLocale())}
                          {" · "}
                          {ledgerNumericText(
                            formatLedgerMoneyMinor(
                              event.amountMinor,
                              event.currency,
                              displayLocale(),
                            ),
                            unverified,
                          )}
                        </p>
                      </div>
                    </div>
                    {event.href ? (
                      <Link
                        href={event.href}
                        className="inline-flex min-h-9 items-center rounded-xl border border-[#E0E3EB] px-3 text-sm font-medium text-[#7950DF]"
                      >
                        {labels.opsOpen}
                      </Link>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex flex-wrap gap-2">
            <Link
              href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sellers`}
              className="inline-flex min-h-10 items-center rounded-xl border border-[#E0E3EB] px-3 text-sm font-medium text-[#172033]"
            >
              {labels.activityOpenSellers}
            </Link>
            <Link
              href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/messages`}
              className="inline-flex min-h-10 items-center rounded-xl border border-[#E0E3EB] px-3 text-sm font-medium text-[#172033]"
            >
              {labels.activityOpenMessages}
            </Link>
            <Link
              href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sales`}
              className="inline-flex min-h-10 items-center rounded-xl border border-[#E0E3EB] px-3 text-sm font-medium text-[#172033]"
            >
              {labels.activityOpenSales}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
