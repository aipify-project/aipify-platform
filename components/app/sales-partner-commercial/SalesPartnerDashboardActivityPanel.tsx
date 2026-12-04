"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { History } from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import type { DashboardActivityEvent } from "@/lib/sales-partner-commercial-product/dashboard-activity";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";

type Props = { labels: SalesPartnerCommercialLabels };

function kindLabel(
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

export function SalesPartnerDashboardActivityPanel({ labels }: Props) {
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [events, setEvents] = useState<DashboardActivityEvent[]>([]);

  const load = useCallback(() => {
    setLoading(true);
    void (async () => {
      try {
        const res = await fetch("/api/app/sales-partner/activity", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          events?: DashboardActivityEvent[];
          empty_verified?: boolean;
        } | null;
        if (!res.ok || !data?.ok) {
          setUnavailable(true);
          setEvents([]);
          return;
        }
        setUnavailable(false);
        setEvents(Array.isArray(data.events) ? data.events : []);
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

  return (
    <section className="rounded-xl border border-[#E0E3EB] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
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
          ) : events.length === 0 ? (
            <p className="text-sm text-[#64748B]">{labels.activityEmpty}</p>
          ) : (
            <ul className="divide-y divide-[#E0E3EB] rounded-xl border border-[#E0E3EB]">
              {events.map((event) => (
                <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#172033]">
                      {kindLabel(event.kind, labels)}
                    </p>
                    <p className="text-xs tabular-nums text-[#64748B]">
                      {new Date(event.occurredAt).toLocaleString()}
                    </p>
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
              ))}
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
