import Link from "next/link";
import type { ReactNode } from "react";
import {
  AppContentWidth,
  AppEmptyState,
  AppIconActionCard,
  AppIconStatusCard,
  AppWorkspaceHero,
} from "@/components/app/design";
import type { WorkspaceDashboardLabels } from "@/lib/app-workspace-dashboard/labels";
import type { WorkspaceDashboardBundle } from "@/lib/app-workspace-dashboard/types";
import {
  shouldShowPartnerSection,
  ticketCountsArePartial,
  workspaceModulesAreEmpty,
} from "@/lib/app-workspace-dashboard/presentation";
import {
  mapTicketStatusLabelKey,
  ticketStatusVisual,
} from "@/lib/app-workspace-dashboard/ticket-summary";
import { StatusGlyph } from "@/components/app/design/StatusGlyph";
import { CUSTOMER_CATALOG_ROUTE } from "@/lib/app-portal/customer-catalog/model";
import { formatPlatformDateTimeClock } from "@/lib/platform-presentation-quality";
import { AppVisualClasses } from "@/lib/design/app-visual-system";

export type WorkspaceDashboardPanelProps = {
  labels: WorkspaceDashboardLabels;
  bundle: WorkspaceDashboardBundle;
  locale: string;
};

function MetricIcon({ path }: { path: string }) {
  return (
    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  );
}

function KpiTile({
  label,
  value,
  iconPath,
  tone = "slate",
}: {
  label: string;
  value: string;
  iconPath: string;
  tone?: "emerald" | "amber" | "sky" | "purple" | "slate";
}) {
  const toneClass =
    tone === "emerald"
      ? "text-emerald-700 bg-emerald-50 ring-emerald-200"
      : tone === "amber"
        ? "text-amber-800 bg-amber-50 ring-amber-200"
        : tone === "sky"
          ? "text-sky-800 bg-sky-50 ring-sky-200"
          : tone === "purple"
            ? "text-[#5538D3] bg-[#F3EDFF] ring-[#D3C7FF]"
            : "text-slate-600 bg-slate-50 ring-slate-200";
  return (
    <div className={AppVisualClasses.card}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-[var(--app-text-muted)]">{label}</p>
        <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ring-1 ${toneClass}`}>
          <MetricIcon path={iconPath} />
        </span>
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-[var(--app-text)]">{value}</p>
    </div>
  );
}

function moduleTitle(labels: WorkspaceDashboardLabels, moduleKey: string): string {
  if (moduleKey === "website_kompis") return labels.moduleKompisWeb;
  if (moduleKey === "kompis_bedrift") return labels.moduleKompisBedrift;
  if (moduleKey === "sales_partner") return labels.moduleSalesPartner;
  if (moduleKey === "growth_partners") return labels.moduleGrowthPartners;
  return moduleKey;
}

function moduleState(
  labels: WorkspaceDashboardLabels,
  state: WorkspaceDashboardBundle["modules"][number]["state"]
): { label: string; tone: "emerald" | "amber" | "slate" | "purple" } {
  switch (state) {
    case "active":
      return { label: labels.stateActive, tone: "emerald" };
    case "setup_required":
      return { label: labels.stateSetup, tone: "amber" };
    case "pending_approval":
      return { label: labels.statePending, tone: "amber" };
    case "temporarily_unavailable":
    case "expired":
      return { label: labels.stateUnavailable, tone: "slate" };
    default:
      return { label: labels.stateUnknown, tone: "slate" };
  }
}

function displayCount(value: number | null, notAvailable: string): string {
  return value == null ? notAvailable : String(value);
}

function ticketStatusLabel(
  labels: WorkspaceDashboardLabels,
  status: WorkspaceDashboardBundle["tickets"]["recent"][number]["status"]
): string {
  const key = mapTicketStatusLabelKey(status);
  switch (key) {
    case "statusNew":
      return labels.statusNew;
    case "statusInProgress":
      return labels.statusInProgress;
    case "statusWaitingAipify":
      return labels.statusWaitingAipify;
    case "statusWaitingCustomer":
      return labels.statusWaitingCustomer;
    case "statusResolved":
      return labels.statusResolved;
    case "statusClosed":
      return labels.statusClosed;
    case "statusReopened":
      return labels.statusReopened;
    case "statusArchived":
      return labels.statusArchived;
    default:
      return labels.statusUnknown;
  }
}

const BTN_PRIMARY =
  "inline-flex rounded-[var(--app-radius-md)] bg-[image:var(--app-primary-gradient)] px-4 py-2 text-sm font-medium text-white transition hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]";
const BTN_SECONDARY =
  "inline-flex rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-medium text-[var(--app-text)] transition hover:bg-[var(--app-soft-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]";

export function WorkspaceDashboardPanel({
  labels,
  bundle,
  locale,
}: WorkspaceDashboardPanelProps) {
  const contextBits = bundle.pendingSellerApplication
    ? [labels.pendingOrgLabel]
    : bundle.personalSellerContext
      ? [bundle.organizationName, labels.approvedSellerContext].filter(Boolean)
      : [bundle.organizationName, bundle.planLabel].filter(Boolean);
  const generatedLabel = formatPlatformDateTimeClock(bundle.generatedAt, {
    locale,
    emptyFallback: labels.notAvailable,
    invalidFallback: labels.notAvailable,
  });
  const modulesEmpty = workspaceModulesAreEmpty(bundle.modules);
  const showPartner =
    shouldShowPartnerSection(bundle.partner.availability) || bundle.personalSellerContext;
  const sellerPanelHref =
    bundle.partner.partnerHref ?? (bundle.personalSellerContext ? "/app/sales-partner" : null);
  const ticketsPartial = ticketCountsArePartial(bundle.tickets);

  return (
    <AppContentWidth className="relative">
      <div className="relative z-[1] space-y-8">
        <AppWorkspaceHero
          eyebrow={labels.eyebrow}
          title={labels.title}
          description={labels.description}
          contextLabel={contextBits.join(" · ")}
          status={
            bundle.pendingSellerApplication
              ? { label: labels.pendingSellerTitle, tone: "amber" }
              : bundle.approvedSellerTraining
                ? { label: labels.approvedSellerStatus, tone: "amber" }
              : bundle.personalSellerContext && bundle.licenseStatusLabel
                ? { label: bundle.licenseStatusLabel, tone: bundle.licenseStatusTone }
              : bundle.licenseStatusLabel
                ? { label: bundle.licenseStatusLabel, tone: bundle.licenseStatusTone }
                : undefined
          }
        />

        {bundle.pendingSellerApplication ? (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5" role="status">
            <h2 className="text-base font-semibold text-amber-950">{labels.pendingSellerTitle}</h2>
            <p className="mt-2 text-sm text-amber-900">{labels.pendingSellerBody}</p>
            <Link href="/app/sales-partner" className={BTN_PRIMARY}>
              {labels.pendingSellerCta}
            </Link>
          </section>
        ) : null}

        <p className="text-sm text-[var(--app-text-muted)]">
          {labels.lastUpdated}: {generatedLabel}
        </p>

        <section className="space-y-3" aria-labelledby="workspace-summary-heading">
          <h2 id="workspace-summary-heading" className="text-lg font-semibold text-[var(--app-text)]">
            {labels.summaryTitle}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              label={labels.activeModules}
              value={String(bundle.activeModuleCount)}
              tone="emerald"
              iconPath="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
            <KpiTile
              label={labels.setupModules}
              value={String(bundle.setupModuleCount)}
              tone="amber"
              iconPath="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437l1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008z"
            />
            <KpiTile
              label={labels.openTickets}
              value={displayCount(bundle.tickets.counts.open, labels.notAvailable)}
              tone="sky"
              iconPath="M2.25 12.76c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.076-4.076a1.526 1.526 0 011.037-.443 48.282 48.282 0 005.68-.494c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z"
            />
            <KpiTile
              label={labels.subscriptionStatus}
              value={bundle.licenseStatusLabel || labels.notAvailable}
              tone={bundle.licenseStatusTone === "emerald" ? "emerald" : bundle.licenseStatusTone === "amber" ? "amber" : "purple"}
              iconPath="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z"
            />
          </div>
          {ticketsPartial ? (
            <p className="text-xs leading-relaxed text-[var(--app-text-muted)]">
              {labels.ticketsCountsPartial}
            </p>
          ) : null}
        </section>

        <section className="space-y-3" aria-labelledby="workspace-attention-heading">
          <h2 id="workspace-attention-heading" className="text-lg font-semibold text-[var(--app-text)]">
            {labels.attentionTitle}
          </h2>
          {bundle.attention.length > 0 ? (
            <ul className="space-y-2">
              {bundle.attention.map((item) => {
                const title =
                  item.titleKey === "attentionModuleSetup"
                    ? labels.attentionModuleSetup
                    : labels.attentionTicketsWaitingCustomer;
                return (
                  <li key={item.id}>
                    {item.href ? (
                      <Link
                        href={item.href}
                        className={`${AppVisualClasses.card} flex items-center justify-between gap-3 transition hover:bg-[var(--app-soft-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]`}
                      >
                        <span className="text-sm font-medium text-[var(--app-text)]">{title}</span>
                        <span className="text-sm text-[var(--app-primary)]" aria-hidden="true">
                          →
                        </span>
                      </Link>
                    ) : (
                      <div className={AppVisualClasses.card}>
                        <span className="text-sm font-medium text-[var(--app-text)]">{title}</span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : bundle.pendingSellerApplication || bundle.personalSellerContext ? null : (
            <AppEmptyState
              variant="compact"
              title={labels.attentionEmptyTitle}
              description={labels.attentionEmptyDescription}
              actionHref={CUSTOMER_CATALOG_ROUTE}
              actionLabel={labels.attentionEmptyCta}
            />
          )}
        </section>

        <section className="space-y-3" aria-labelledby="workspace-modules-heading">
          <div>
            <h2 id="workspace-modules-heading" className="text-lg font-semibold text-[var(--app-text)]">
              {labels.modulesTitle}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--app-text-muted)]">
              {labels.modulesDescription}
            </p>
          </div>
          {modulesEmpty ? (
            <AppEmptyState
              title={labels.modulesEmptyTitle}
              description={labels.modulesEmptyDescription}
              actionHref={CUSTOMER_CATALOG_ROUTE}
              actionLabel={labels.modulesEmptyCta}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {bundle.modules.map((mod) => {
                const state = moduleState(labels, mod.state);
                const icon: ReactNode = (
                  <MetricIcon path="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                );
                if (mod.openHref) {
                  return (
                    <AppIconActionCard
                      key={mod.moduleKey}
                      href={mod.openHref}
                      title={moduleTitle(labels, mod.moduleKey)}
                      description={labels.openModule}
                      icon={icon}
                      tone="purple"
                      statusLabel={state.label}
                      statusTone={state.tone}
                    />
                  );
                }
                return (
                  <AppIconStatusCard
                    key={mod.moduleKey}
                    title={moduleTitle(labels, mod.moduleKey)}
                    description={state.label}
                    icon={icon}
                    tone="slate"
                    statusLabel={state.label}
                    statusTone={state.tone}
                  />
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-3" aria-labelledby="workspace-tickets-heading">
          <div>
            <h2 id="workspace-tickets-heading" className="text-lg font-semibold text-[var(--app-text)]">
              {labels.ticketsTitle}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--app-text-muted)]">
              {labels.ticketsDescription}
            </p>
          </div>
          {bundle.tickets.availability !== "available" ? (
            <p className={`${AppVisualClasses.card} text-sm text-[var(--app-text-muted)]`}>
              {bundle.tickets.messageKey === "forbidden"
                ? labels.ticketsForbidden
                : bundle.tickets.messageKey === "error"
                  ? labels.ticketsError
                  : labels.ticketsUnavailable}
            </p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <KpiTile
                  label={labels.ticketOpen}
                  value={displayCount(bundle.tickets.counts.open, labels.notAvailable)}
                  tone="sky"
                  iconPath="M2.25 12.76c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.076-4.076a1.526 1.526 0 011.037-.443 48.282 48.282 0 005.68-.494c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z"
                />
                <KpiTile
                  label={labels.ticketWaitingAipify}
                  value={displayCount(bundle.tickets.counts.waitingAipify, labels.notAvailable)}
                  tone="amber"
                  iconPath="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
                />
                <KpiTile
                  label={labels.ticketWaitingCustomer}
                  value={displayCount(bundle.tickets.counts.waitingCustomer, labels.notAvailable)}
                  tone="amber"
                  iconPath="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
                />
                <KpiTile
                  label={labels.ticketResolved}
                  value={displayCount(bundle.tickets.counts.resolved, labels.notAvailable)}
                  tone="emerald"
                  iconPath="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </div>
              {ticketsPartial ? (
                <p className="text-xs leading-relaxed text-[var(--app-text-muted)]">
                  {labels.ticketsCountsPartial}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Link href={bundle.tickets.listHref} className={BTN_PRIMARY}>
                  {labels.viewAllTickets}
                </Link>
                {bundle.tickets.createEnabled && bundle.tickets.createHref ? (
                  <Link href={bundle.tickets.createHref} className={BTN_SECONDARY}>
                    {labels.createTicket}
                  </Link>
                ) : null}
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[var(--app-text)]">{labels.recentTickets}</h3>
                {bundle.tickets.recent.length === 0 ? (
                  <p className="text-sm text-[var(--app-text-muted)]">{labels.noRecentTickets}</p>
                ) : (
                  <ul className="space-y-2">
                    {bundle.tickets.recent.map((ticket) => {
                      const visual = ticketStatusVisual(ticket.status);
                      const statusToneClass =
                        visual.tone === "emerald"
                          ? "text-emerald-800 bg-emerald-50 ring-emerald-200"
                          : visual.tone === "amber"
                            ? "text-amber-900 bg-amber-50 ring-amber-200"
                            : visual.tone === "sky"
                              ? "text-sky-900 bg-sky-50 ring-sky-200"
                              : visual.tone === "rose"
                                ? "text-rose-800 bg-rose-50 ring-rose-200"
                                : "text-slate-700 bg-slate-50 ring-slate-200";
                      const glyphTone =
                        visual.tone === "sky" || visual.tone === "rose" ? "slate" : visual.tone;
                      return (
                      <li key={ticket.id}>
                        <Link
                          href={ticket.href}
                          className={`${AppVisualClasses.card} flex items-center justify-between gap-3 transition hover:bg-[var(--app-soft-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-[var(--app-text)]">
                              {ticket.reference} · {ticket.title}
                            </span>
                            <span
                              className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${statusToneClass}`}
                            >
                              <StatusGlyph tone={glyphTone} className="h-3 w-3" />
                              {ticketStatusLabel(labels, ticket.status)}
                            </span>
                          </span>
                          <span className="shrink-0 text-xs text-[var(--app-text-muted)]">
                            {formatPlatformDateTimeClock(ticket.updatedAt, {
                              locale,
                              emptyFallback: labels.notAvailable,
                              invalidFallback: labels.notAvailable,
                            })}
                          </span>
                        </Link>
                      </li>
                    );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}
        </section>

        {showPartner ? (
          <section className="space-y-3" aria-labelledby="workspace-partner-heading">
            <div>
              <h2 id="workspace-partner-heading" className="text-lg font-semibold text-[var(--app-text)]">
                {bundle.personalSellerContext ? labels.sellerPanelTitle : labels.partnerTitle}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[var(--app-text-muted)]">
                {bundle.personalSellerContext ? labels.sellerPanelDescription : labels.partnerDescription}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiTile
                label={labels.partnerSales}
                value={displayCount(bundle.partner.kpis.registeredSales, labels.notAvailable)}
                tone="purple"
                iconPath="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z"
              />
              <KpiTile
                label={labels.partnerPending}
                value={displayCount(bundle.partner.kpis.pendingCommission, labels.notAvailable)}
                tone="amber"
                iconPath="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
              />
              <KpiTile
                label={labels.partnerEarned}
                value={displayCount(bundle.partner.kpis.earnedCommission, labels.notAvailable)}
                tone="emerald"
                iconPath="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
              <KpiTile
                label={labels.partnerPayable}
                value={displayCount(bundle.partner.kpis.payableCommission, labels.notAvailable)}
                tone="sky"
                iconPath="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z"
              />
            </div>
            {sellerPanelHref ? (
              <Link href={sellerPanelHref} className={BTN_PRIMARY}>
                {bundle.personalSellerContext ? labels.openSellerPanel : labels.openPartner}
              </Link>
            ) : null}
          </section>
        ) : null}
      </div>
    </AppContentWidth>
  );
}
