"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, History, Wallet, Users } from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import type { Agent2ActivityFeedItem } from "@/lib/sales-partner-commercial-product/merchant-ledger-contracts";
import type { DashboardActivityEvent } from "@/lib/sales-partner-commercial-product/dashboard-activity";
import {
  formatLedgerMoneyMinor,
  ledgerNumericText,
} from "@/lib/sales-partner-commercial-product/ledger-numeric-display";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";

type Props = { labels: SalesPartnerCommercialLabels };

type PeriodId = "7d" | "30d" | "90d" | "all";
type TypeFilter = "all" | "program" | "conversion" | "settlement";

type UnifiedItem = {
  id: string;
  occurredAt: string;
  bucket: TypeFilter;
  title: string;
  href: string | null;
  amountMinor: number | null;
  currency: string | null;
  icon: "program" | "conversion" | "settlement";
};

function displayLocale(): string {
  if (typeof navigator !== "undefined" && navigator.language) return navigator.language;
  return "en";
}

function titleForLedgerItem(
  item: Agent2ActivityFeedItem,
  labels: SalesPartnerCommercialLabels,
): string {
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

function titleForProgramEvent(
  kind: DashboardActivityEvent["kind"],
  labels: SalesPartnerCommercialLabels,
): string {
  switch (kind) {
    case "application_received":
      return labels.activityKindApplicationReceived;
    case "application_approved":
      return labels.activityKindApplicationApproved;
    case "application_declined":
      return labels.activityKindApplicationDeclined;
    case "invitation_pending":
      return labels.activityKindInvitationPending;
    case "sales_link_ready":
      return labels.activityKindSalesLink;
    case "material_published":
      return labels.activityKindMaterialPublished;
    case "material_draft":
      return labels.activityKindMaterialDraft;
    default:
      return labels.activityTitle;
  }
}

function periodStartMs(period: PeriodId): number | null {
  if (period === "all") return null;
  const days = period === "7d" ? 7 : period === "30d" ? 30 : 90;
  return Date.now() - days * 24 * 60 * 60 * 1000;
}

export function SalesPartnerDashboardActivityPanel({ labels }: Props) {
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [items, setItems] = useState<UnifiedItem[]>([]);
  const [period, setPeriod] = useState<PeriodId>("30d");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");

  const load = useCallback(() => {
    setLoading(true);
    void (async () => {
      try {
        const [ledgerRes, activityRes] = await Promise.all([
          fetch(`/api/app/sales-partner/ledger?surface=sales`, {
            credentials: "same-origin",
            cache: "no-store",
          }),
          fetch(`/api/app/sales-partner/activity`, {
            credentials: "same-origin",
            cache: "no-store",
          }),
        ]);
        const ledger = (await ledgerRes.json().catch(() => null)) as {
          ok?: boolean;
          agent2?: { activity?: Agent2ActivityFeedItem[] };
        } | null;
        const activity = (await activityRes.json().catch(() => null)) as {
          ok?: boolean;
          events?: DashboardActivityEvent[];
        } | null;

        if (!ledgerRes.ok && !activityRes.ok) {
          setUnavailable(true);
          setItems([]);
          return;
        }

        const unified: UnifiedItem[] = [];
        const seen = new Set<string>();

        if (ledgerRes.ok && ledger?.ok && Array.isArray(ledger.agent2?.activity)) {
          for (const event of ledger.agent2.activity) {
            const id = `${event.kind}:${event.entityId}`;
            if (seen.has(id)) continue;
            seen.add(id);
            unified.push({
              id,
              occurredAt: event.occurredAt,
              bucket: event.kind === "merchant_settlement_status" ? "settlement" : "conversion",
              title: titleForLedgerItem(event, labels),
              href: event.href,
              amountMinor: event.amountMinor,
              currency: event.currency,
              icon: event.kind === "merchant_settlement_status" ? "settlement" : "conversion",
            });
          }
        }

        if (activityRes.ok && activity?.ok && Array.isArray(activity.events)) {
          for (const event of activity.events) {
            const id = event.id;
            if (seen.has(id)) continue;
            seen.add(id);
            unified.push({
              id,
              occurredAt: event.occurredAt,
              bucket: "program",
              title: titleForProgramEvent(event.kind, labels),
              href: event.href,
              amountMinor: null,
              currency: null,
              icon: "program",
            });
          }
        }

        unified.sort((a, b) => {
          const ta = Date.parse(a.occurredAt);
          const tb = Date.parse(b.occurredAt);
          if (Number.isNaN(ta) && Number.isNaN(tb)) return 0;
          if (Number.isNaN(ta)) return 1;
          if (Number.isNaN(tb)) return -1;
          return tb - ta;
        });

        setUnavailable(false);
        setItems(unified);
      } catch {
        setUnavailable(true);
        setItems([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [labels]);

  useEffect(() => {
    load();
  }, [load]);

  const startMs = periodStartMs(period);
  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (typeFilter !== "all" && item.bucket !== typeFilter) return false;
      if (startMs == null) return true;
      const t = Date.parse(item.occurredAt);
      if (Number.isNaN(t)) return false;
      return t >= startMs;
    });
  }, [items, typeFilter, startMs]);

  const unverified = labels.salesHubKpiUnverifiedValue;
  const periods: Array<{ id: PeriodId; label: string }> = [
    { id: "7d", label: labels.activityPeriod7d },
    { id: "30d", label: labels.activityPeriod30d },
    { id: "90d", label: labels.activityPeriod90d },
    { id: "all", label: labels.activityPeriodAll },
  ];
  const types: Array<{ id: TypeFilter; label: string }> = [
    { id: "all", label: labels.activityFilterAll },
    { id: "program", label: labels.activityFilterProgram },
    { id: "conversion", label: labels.activityFilterConversion },
    { id: "settlement", label: labels.activityFilterSettlement },
  ];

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

          <div className="flex flex-wrap gap-2" role="group" aria-label={labels.activityPeriodLabel}>
            {periods.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`inline-flex min-h-9 items-center rounded-xl px-3 text-sm font-medium ${
                  p.id === period
                    ? "border-2 border-[#16A34A] bg-white text-[#172033]"
                    : "border border-[#E0E3EB] bg-white text-[#172033]"
                }`}
                aria-pressed={p.id === period}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label={labels.activityFilterLabel}>
            {types.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`inline-flex min-h-9 items-center rounded-xl px-3 text-sm font-medium ${
                  t.id === typeFilter
                    ? "border-2 border-[#16A34A] bg-white text-[#172033]"
                    : "border border-[#E0E3EB] bg-white text-[#172033]"
                }`}
                aria-pressed={t.id === typeFilter}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex min-h-24 items-center justify-center">
              <AipifyLoader size="xs" centered={false} showActivePulse={false} />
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
          ) : filtered.length === 0 ? (
            <p className="text-sm text-[#64748B]">{labels.activityEmpty}</p>
          ) : (
            <ul className="divide-y divide-[#E0E3EB] rounded-xl border border-[#E0E3EB]">
              {filtered.map((event) => {
                const Icon =
                  event.icon === "settlement"
                    ? Wallet
                    : event.icon === "conversion"
                      ? CheckCircle2
                      : Users;
                return (
                  <li
                    key={event.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-3"
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7950DF]">
                        <Icon className="h-4 w-4" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#172033]">{event.title}</p>
                        <p className="text-xs tabular-nums text-[#64748B]">
                          {Number.isNaN(Date.parse(event.occurredAt))
                            ? unverified
                            : new Date(event.occurredAt).toLocaleString(displayLocale())}
                          {event.amountMinor != null ? (
                            <>
                              {" · "}
                              {ledgerNumericText(
                                formatLedgerMoneyMinor(
                                  event.amountMinor,
                                  event.currency,
                                  displayLocale(),
                                ),
                                unverified,
                              )}
                            </>
                          ) : null}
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
