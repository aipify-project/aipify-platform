import Link from "next/link";
import { AppIconActionCard } from "@/components/app/design";
import { AppHubShell } from "@/components/app/hubs/AppHubShell";
import { HubFeatureIcon, type HubFeatureIconKind } from "@/components/app/hubs/HubFeatureIcon";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { hubCommon, hubT } from "@/lib/app-portal/hubs/hub-copy";
import {
  formatHubContextLine,
  resolveHubWorkspaceContext,
} from "@/lib/app-portal/hubs/resolve-workspace-context";
import {
  formatBedriftCapacityNote,
  resolveBedriftCommercialBlockers,
} from "@/lib/commercial-packages/bedrift-commercial-blockers";
import { resolveBedriftNextActions } from "@/lib/commercial-packages/bedrift-role-next-actions";
import { loadBedriftCapacityRead } from "@/lib/commercial-packages/load-bedrift-capacity-read";
import {
  formatCountRead,
  loadBedriftOperationalSummary,
} from "@/lib/commercial-packages/load-bedrift-operational-summary";
import { loadSubscriptionProductReads } from "@/lib/commercial-packages/load-kompis-product-access";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

function formatActivityNote(
  t: ReturnType<typeof createTranslator>,
  summary: Awaited<ReturnType<typeof loadBedriftOperationalSummary>>,
): string {
  const unavailable = hubT(t, "bedrift.activityUnavailable");
  return [
    formatCountRead(summary.documents, hubT(t, "bedrift.activityDocuments"), unavailable),
    formatCountRead(summary.documentsPending, hubT(t, "bedrift.activityDocumentsPending"), unavailable),
    formatCountRead(summary.knowledgeItems, hubT(t, "bedrift.activityKnowledge"), unavailable),
    formatCountRead(summary.knowledgePending, hubT(t, "bedrift.activityPending"), unavailable),
    formatCountRead(summary.knowledgeGaps, hubT(t, "bedrift.activityGaps"), unavailable),
    formatCountRead(summary.communications, hubT(t, "bedrift.activityComms"), unavailable),
    formatCountRead(summary.meetings, hubT(t, "bedrift.activityMeetings"), unavailable),
  ].join(" · ");
}

/** Kompis Bedrift product dashboard hub. */
export default async function KompisBedriftDashboardPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const common = hubCommon(t);
  const [ctx, productReads, capacity, ops] = await Promise.all([
    resolveHubWorkspaceContext(),
    loadSubscriptionProductReads(),
    loadBedriftCapacityRead(),
    loadBedriftOperationalSummary(),
  ]);

  const bedriftAccess = productReads.access.bedrift;
  const status =
    bedriftAccess === "licensed"
      ? { label: hubT(t, "bedrift.licenseActive"), tone: "emerald" as const }
      : bedriftAccess === "not_licensed"
        ? { label: hubT(t, "bedrift.licenseInactive"), tone: "amber" as const }
        : { label: hubT(t, "bedrift.licenseUnknown"), tone: "slate" as const };
  const capacityNote = formatBedriftCapacityNote({
    capacity,
    labels: {
      unavailable: hubT(t, "bedrift.capacityUnavailable"),
      unknown: hubT(t, "bedrift.capacityUnknown"),
      line: hubT(t, "bedrift.capacityLine"),
      activeOnly: hubT(t, "bedrift.capacityActiveOnly"),
    },
  });
  const activityNote = formatActivityNote(t, ops);
  const nextActions = resolveBedriftNextActions({
    userRole: ctx.userRole,
    bedriftAccess,
  });
  const blockers = resolveBedriftCommercialBlockers({ bedriftAccess });

  const cards: Array<{
    href: string;
    title: string;
    description: string;
    tone: "blue" | "lavender" | "purple" | "slate";
    icon: HubFeatureIconKind;
  }> = [
    {
      href: FOUNDATION_NAV_BINDINGS.kompisBedriftEmployees,
      title: t("customerApp.portalStructure.nav.kompisBedriftEmployees"),
      description: hubT(t, "bedrift.employeesCard"),
      tone: "blue",
      icon: "users",
    },
    {
      href: FOUNDATION_NAV_BINDINGS.kompisBedriftDocuments,
      title: t("customerApp.portalStructure.nav.kompisBedriftDocuments"),
      description: hubT(t, "bedrift.documentsCard"),
      tone: "lavender",
      icon: "document",
    },
    {
      href: FOUNDATION_NAV_BINDINGS.kompisBedriftFaq,
      title: t("customerApp.portalStructure.nav.kompisBedriftFaq"),
      description: hubT(t, "bedrift.knowledgeCard"),
      tone: "purple",
      icon: "faq",
    },
    {
      href: FOUNDATION_NAV_BINDINGS.kompisBedriftComms,
      title: t("customerApp.portalStructure.nav.kompisBedriftComms"),
      description: hubT(t, "bedrift.commsCard"),
      tone: "blue",
      icon: "messages",
    },
    {
      href: FOUNDATION_NAV_BINDINGS.kompisBedriftMeetings,
      title: t("customerApp.portalStructure.nav.kompisBedriftMeetings"),
      description: hubT(t, "bedrift.meetingsCard"),
      tone: "lavender",
      icon: "calendar",
    },
    {
      href: FOUNDATION_NAV_BINDINGS.kompisBedriftModules,
      title: t("customerApp.portalStructure.nav.kompisBedriftModules"),
      description: hubT(t, "bedrift.modulesCard"),
      tone: "slate",
      icon: "modules",
    },
    {
      href: FOUNDATION_NAV_BINDINGS.kompisBedriftConnection,
      title: t("customerApp.portalStructure.nav.kompisBedriftConnection"),
      description: hubT(t, "bedrift.connectionCard"),
      tone: "purple",
      icon: "connection",
    },
  ];

  return (
    <AppHubShell
      breadcrumbLabel={common.breadcrumb}
      breadcrumb={[
        { label: common.home, href: FOUNDATION_NAV_BINDINGS.appHome },
        { label: t("customerApp.portalStructure.navGroups.kompisBedrift") },
      ]}
      eyebrow={t("customerApp.portalStructure.navGroups.kompisBedrift")}
      title={hubT(t, "bedrift.dashboardTitle")}
      description={hubT(t, "bedrift.dashboardDescription")}
      contextLabel={formatHubContextLine(common, ctx)}
      status={status}
    >
      <div className={`${AppLayoutClasses.pageWidth} space-y-6`}>
        <p className="text-sm text-[var(--app-text-muted)]">{capacityNote}</p>
        <p className="text-sm text-[var(--app-text-muted)]">{activityNote}</p>
        {blockers.length > 0 ? (
          <section className="space-y-3" aria-label={hubT(t, "bedrift.blockersTitle")}>
            <h2 className="text-sm font-semibold text-[var(--app-text)]">
              {hubT(t, "bedrift.blockersTitle")}
            </h2>
            <ul className="space-y-3">
              {blockers.map((blocker) => (
                <li
                  key={blocker.id}
                  className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] px-4 py-3"
                >
                  <p className="text-sm font-medium text-[var(--app-text)]">
                    {hubT(t, `bedrift.${blocker.titleKey}`)}
                  </p>
                  <p className="mt-1 text-sm text-[var(--app-text-muted)]">
                    {hubT(t, `bedrift.${blocker.bodyKey}`)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-[var(--app-text)]">
            {hubT(t, "bedrift.nextActionsTitle")}
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {nextActions.map((action) => (
              <AppIconActionCard
                key={action.href + action.titleKey}
                href={action.href}
                title={hubT(t, action.titleKey)}
                description={hubT(t, action.descriptionKey)}
                tone="purple"
                icon={<HubFeatureIcon kind="qa" />}
              />
            ))}
          </div>
        </section>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => (
            <AppIconActionCard
              key={card.href}
              href={card.href}
              title={card.title}
              description={card.description}
              tone={card.tone}
              icon={<HubFeatureIcon kind={card.icon} />}
            />
          ))}
        </div>
        <p className="text-sm text-aipify-text-secondary">
          <Link
            href={FOUNDATION_NAV_BINDINGS.kompisBedriftSettings}
            className="rounded font-medium text-aipify-accent hover:text-aipify-companion focus:outline-none focus-visible:ring-2 focus-visible:ring-aipify-focus"
          >
            {t("customerApp.portalStructure.nav.kompisBedriftSettings")}
          </Link>
          <span className="mx-2 text-[var(--app-text-muted)]" aria-hidden>
            ·
          </span>
          {hubT(t, "bedrift.settingsHint")}
          <span className="mx-2 text-[var(--app-text-muted)]" aria-hidden>
            ·
          </span>
          <Link
            href={FOUNDATION_NAV_BINDINGS.accountSubscription}
            className="rounded font-medium text-aipify-accent hover:text-aipify-companion focus:outline-none focus-visible:ring-2 focus-visible:ring-aipify-focus"
          >
            {t("customerApp.portalStructure.nav.accountSubscription")}
          </Link>
          <span className="mx-2 text-[var(--app-text-muted)]" aria-hidden>
            ·
          </span>
          <Link
            href={FOUNDATION_NAV_BINDINGS.supportTickets}
            className="rounded font-medium text-aipify-accent hover:text-aipify-companion focus:outline-none focus-visible:ring-2 focus-visible:ring-aipify-focus"
          >
            {t("customerApp.portalStructure.nav.supportTickets")}
          </Link>
        </p>
      </div>
    </AppHubShell>
  );
}
