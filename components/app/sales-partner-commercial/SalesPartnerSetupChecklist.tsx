"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

export type SetupChecklistItemId =
  | "recruitment"
  | "commission"
  | "store"
  | "materials"
  | "invite";

export type SetupChecklistItemState = {
  id: SetupChecklistItemId;
  /** true only when Core confirms completion; null = unknown (never show fake check). */
  complete: boolean | null;
};

type Props = {
  labels: SalesPartnerCommercialLabels;
  items: SetupChecklistItemState[];
};

const HREFS: Record<SetupChecklistItemId, string> = {
  recruitment: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/settings?tab=recruitment`,
  commission: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/settings?tab=commission`,
  store: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/settings?tab=tracking`,
  materials: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/marketing?tab=banners`,
  invite: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sellers?tab=invitations`,
};

/**
 * Clickable setup checklist — green check only when Core confirms complete.
 * Unknown progress never invents 0/5 as success.
 */
export function SalesPartnerSetupChecklist({ labels, items }: Props) {
  const labelFor = (id: SetupChecklistItemId): string => {
    switch (id) {
      case "recruitment":
        return labels.overviewSetupRecruitment;
      case "commission":
        return labels.overviewSetupCommission;
      case "store":
        return labels.overviewSetupStore;
      case "materials":
        return labels.overviewSetupMaterials;
      case "invite":
        return labels.sellersInviteCta;
      default:
        return id;
    }
  };

  const known = items.filter((i) => i.complete !== null);
  const done = known.filter((i) => i.complete === true).length;
  const progressLabel =
    known.length === 0
      ? null
      : `${done}/${known.length}`;

  return (
    <section className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">{labels.opsNextActionsTitle}</p>
        {progressLabel ? (
          <p className="text-xs text-[color:var(--aipify-text-muted)]" aria-live="polite">
            {progressLabel}
          </p>
        ) : (
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.opsEmptyWaitingCore}</p>
        )}
      </div>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const doneItem = item.complete === true;
          return (
            <li key={item.id}>
              <Link
                href={HREFS[item.id]}
                className={`flex min-h-14 items-start gap-3 rounded-xl border px-3 py-3 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] ${
                  doneItem
                    ? "border-[#16954B]/40 bg-emerald-50/40"
                    : "border-[color:var(--aipify-border)] bg-white hover:border-[color:var(--aipify-companion-purple)]/40"
                }`}
              >
                <span
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[color:var(--aipify-companion-purple)]/10 text-[color:var(--aipify-companion-purple)]"
                  aria-hidden
                >
                  {doneItem ? (
                    <Check className="h-4 w-4 text-[#16954B]" strokeWidth={2.5} />
                  ) : (
                    <span className="h-2 w-2 rounded-sm bg-[color:var(--aipify-companion-purple)]/50" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-[color:var(--aipify-text-primary)]">
                    {labelFor(item.id)}
                  </span>
                  <span className="mt-0.5 block text-xs text-[color:var(--aipify-text-muted)]">
                    {doneItem
                      ? labels.recruitmentStatusPublished
                      : item.complete === false
                        ? labels.recruitmentStatusDraft
                        : labels.opsEmptyWaitingCore}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
