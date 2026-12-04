"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  Circle,
  Images,
  Layers,
  LayoutTemplate,
  Plug,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { catalogHref } from "@/lib/app-portal/customer-catalog/presentation";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";
import { CAPACITY_NEAR_PERCENT } from "@/lib/sales-partner-commercial-product/dashboard-tabs";
import { buildSetupProgress } from "@/lib/sales-partner-commercial-product/setup-progress";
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
  licenseLevelKey?: string | null;
  maxActiveSellers?: number | null;
  activeSellerCount?: number | null;
  capacityUnavailable?: boolean;
  /** When true, hide the optional Upgrade card (e.g. already on results tab). */
  hideUpgrade?: boolean;
};

const HREFS: Record<SetupChecklistItemId, string> = {
  recruitment: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/settings?tab=recruitment`,
  commission: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sales?tab=products`,
  store: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/settings?tab=tracking`,
  materials: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/marketing?tab=materials`,
  invite: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sellers?tab=invitations`,
};

const ICONS: Record<SetupChecklistItemId, LucideIcon> = {
  recruitment: LayoutTemplate,
  commission: Calculator,
  store: Plug,
  materials: Images,
  invite: UserPlus,
};

function statusPresentation(
  complete: boolean | null,
  labels: SalesPartnerCommercialLabels,
): { Icon: LucideIcon; label: string; className: string } {
  if (complete === true) {
    return {
      Icon: CheckCircle2,
      label: labels.setupStatusComplete,
      className: "text-[#179B61]",
    };
  }
  if (complete === false) {
    return {
      Icon: Circle,
      label: labels.setupStatusNotStarted,
      className: "text-[#64748B]",
    };
  }
  return {
    Icon: AlertTriangle,
    label: labels.setupStatusUnknown,
    className: "text-[#B7791F]",
  };
}

function upgradeHint(input: {
  labels: SalesPartnerCommercialLabels;
  unavailable: boolean;
  used: number | null;
  max: number | null;
}): { body: string; tone: "ok" | "near" | "full" | "unknown" } {
  if (input.unavailable || input.used == null || input.max == null || input.max <= 0) {
    return { body: input.labels.upgradeCapacityUnavailable, tone: "unknown" };
  }
  const pct = Math.round((input.used / input.max) * 100);
  if (pct >= 100) {
    return { body: input.labels.upgradeCapacityFull, tone: "full" };
  }
  if (pct >= CAPACITY_NEAR_PERCENT) {
    return { body: input.labels.upgradeCapacityNear, tone: "near" };
  }
  return {
    body: input.labels.upgradeCapacityOk.replace("{n}", String(Math.max(0, input.max - input.used))),
    tone: "ok",
  };
}

/**
 * Required setup cards + optional Upgrade as sixth card (bottom-right on desktop 3×2).
 * Progress denominator is always the five required steps — never 0/1 with five cards.
 */
export function SalesPartnerSetupChecklist({
  labels,
  items,
  licenseLevelKey = null,
  maxActiveSellers = null,
  activeSellerCount = null,
  capacityUnavailable = false,
  hideUpgrade = false,
}: Props) {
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

  const bodyFor = (id: SetupChecklistItemId): string => {
    switch (id) {
      case "recruitment":
        return labels.setupBodyRecruitment;
      case "commission":
        return labels.setupBodyCommission;
      case "store":
        return labels.setupBodyStore;
      case "materials":
        return labels.setupBodyMaterials;
      case "invite":
        return labels.setupBodyInvite;
      default:
        return "";
    }
  };

  const ctaFor = (id: SetupChecklistItemId): string => {
    switch (id) {
      case "recruitment":
        return labels.setupCtaRecruitment;
      case "commission":
        return labels.setupCtaCommission;
      case "store":
        return labels.setupCtaStore;
      case "materials":
        return labels.setupCtaMaterials;
      case "invite":
        return labels.setupCtaInvite;
      default:
        return labels.opsOpen;
    }
  };

  const progress = buildSetupProgress({
    requiredCompletions: items.map((i) => i.complete),
  });
  const progressLabel = labels.setupProgressOf
    .replace("{done}", String(progress.completed))
    .replace("{total}", String(progress.required));

  const planChip =
    licenseLevelKey && maxActiveSellers != null
      ? labels.upgradePlanChip
          .replace("{plan}", licenseLevelKey)
          .replace("{seats}", String(maxActiveSellers))
      : licenseLevelKey || labels.opsPlanLabel;

  const usedLabel =
    activeSellerCount != null && maxActiveSellers != null
      ? labels.upgradeSeatsUsed
          .replace("{used}", String(activeSellerCount))
          .replace("{max}", String(maxActiveSellers))
      : labels.upgradeCapacityUnavailable;

  const hint = upgradeHint({
    labels,
    unavailable: capacityUnavailable,
    used: activeSellerCount,
    max: maxActiveSellers,
  });

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.opsNextActionsTitle}
          </p>
          <p className="mt-0.5 text-xs text-[color:var(--aipify-text-muted)]">
            {labels.setupProgressLead}
          </p>
        </div>
        <p className="text-xs tabular-nums text-[color:var(--aipify-text-muted)]" aria-live="polite">
          {progressLabel}
        </p>
      </div>

      <div
        className="h-2.5 overflow-hidden rounded-full bg-[#F0EAFE]"
        role="progressbar"
        aria-valuenow={progress.completed}
        aria-valuemin={0}
        aria-valuemax={progress.required}
        aria-label={progressLabel}
      >
        <div
          className="h-full rounded-full bg-[#7950DF]"
          style={{
            width: `${Math.min(100, Math.round((progress.completed / progress.required) * 100))}%`,
          }}
        />
      </div>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const Icon = ICONS[item.id];
          const status = statusPresentation(item.complete, labels);
          const StatusIcon = status.Icon;
          return (
            <li key={item.id} className="flex h-full">
              <Link
                href={HREFS[item.id]}
                className="flex h-full min-h-[11rem] w-full flex-col rounded-xl border border-[#E0E3EB] bg-white p-4 shadow-sm transition hover:border-[#7950DF]/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
                    <Icon className="h-[18px] w-[18px]" aria-hidden strokeWidth={2} />
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium ${status.className}`}
                  >
                    <StatusIcon className="h-3.5 w-3.5" aria-hidden />
                    {status.label}
                  </span>
                </div>
                <p className="mt-3 text-[15px] font-semibold text-[#172033]">{labelFor(item.id)}</p>
                <p className="mt-1 flex-1 text-sm leading-snug text-[#64748B]">{bodyFor(item.id)}</p>
                <span className="mt-3 inline-flex min-h-9 items-center text-sm font-medium text-[#7950DF]">
                  {ctaFor(item.id)}
                </span>
              </Link>
            </li>
          );
        })}

        {!hideUpgrade ? (
          <li className="flex h-full">
            <div className="flex h-full min-h-[11rem] w-full flex-col rounded-xl border border-[#E0E3EB] bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
                  <Layers className="h-[18px] w-[18px]" aria-hidden strokeWidth={2} />
                </span>
                <span className="text-xs font-medium text-[#64748B]">{labels.upgradeOptionalBadge}</span>
              </div>
              <p className="mt-3 text-[15px] font-semibold text-[#172033]">{labels.upgradeTitle}</p>
              <p className="mt-1 text-sm text-[#64748B]">{planChip}</p>
              <p className="mt-1 text-xs tabular-nums text-[#64748B]">{usedLabel}</p>
              <p
                className={`mt-2 text-sm ${
                  hint.tone === "full"
                    ? "text-[#C24141]"
                    : hint.tone === "near"
                      ? "text-[#B7791F]"
                      : "text-[#64748B]"
                }`}
              >
                {hint.body}
              </p>
              <Link
                href={catalogHref({ product: "sales_partner", tab: "pricing" })}
                className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#7950DF] px-3 text-sm font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                {labels.upgradeCta}
                <ArrowUpRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </li>
        ) : null}
      </ul>
    </section>
  );
}
