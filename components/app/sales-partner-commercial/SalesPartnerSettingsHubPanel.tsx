"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { SalesPartnerRecruitmentSettingsPanel } from "./SalesPartnerRecruitmentSettingsPanel";
import { SalesPartnerEmailTemplatesAdminPanel } from "./SalesPartnerEmailTemplatesAdminPanel";
import { SalesPartnerCommissionRulesPanel } from "./SalesPartnerCommissionRulesPanel";
import { listMerchantIntegrationReadiness } from "@/lib/sales-partner-commercial-product/merchant-conversion";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type SettingsSubTab =
  | "recruitment"
  | "program"
  | "commission"
  | "tracking"
  | "settlement"
  | "communication";

type Props = {
  labels: SalesPartnerCommercialLabels;
  locale: string;
  organizationName?: string | null;
};

/**
 * Settings hub — horizontal subtabs only (no left-nav proliferation).
 * Recruitment is the primary branding experience; colors are not required.
 */
export function SalesPartnerSettingsHubPanel({ labels, locale, organizationName }: Props) {
  const params = useSearchParams();
  const tab = useMemo((): SettingsSubTab => {
    const raw = params.get("tab");
    if (
      raw === "program" ||
      raw === "commission" ||
      raw === "tracking" ||
      raw === "settlement" ||
      raw === "communication"
    ) {
      return raw;
    }
    return "recruitment";
  }, [params]);

  const tiles: Array<{ id: SettingsSubTab; label: string; href: string }> = [
    {
      id: "recruitment",
      label: labels.settingsTabRecruitment,
      href: "/app/sales-partner/settings?tab=recruitment",
    },
    {
      id: "program",
      label: labels.settingsTabProgram,
      href: "/app/sales-partner/settings?tab=program",
    },
    {
      id: "commission",
      label: labels.salesHubTabRules,
      href: "/app/sales-partner/settings?tab=commission",
    },
    {
      id: "tracking",
      label: labels.settingsTabTracking,
      href: "/app/sales-partner/settings?tab=tracking",
    },
    {
      id: "settlement",
      label: labels.settingsTabSettlement,
      href: "/app/sales-partner/settings?tab=settlement",
    },
    {
      id: "communication",
      label: labels.settingsTabCommunication,
      href: "/app/sales-partner/settings?tab=communication",
    },
  ];

  const readiness = listMerchantIntegrationReadiness();

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{labels.settingsTitle}</h1>
        <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.settingsSubtitle}
        </p>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label={labels.settingsTitle}>
        {tiles.map((t) => {
          const selected = t.id === tab;
          return (
            <Link
              key={t.id}
              href={t.href}
              className={`rounded-xl px-3 py-2 text-sm font-medium ${
                selected
                  ? "border-2 border-emerald-500 bg-white"
                  : "border border-[color:var(--aipify-border)] bg-white"
              }`}
              aria-current={selected ? "page" : undefined}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {tab === "recruitment" ? (
        <SalesPartnerRecruitmentSettingsPanel
          labels={labels}
          organizationName={organizationName}
        />
      ) : null}
      {tab === "communication" ? (
        <SalesPartnerEmailTemplatesAdminPanel labels={labels} locale={locale} />
      ) : null}
      {tab === "commission" ? <SalesPartnerCommissionRulesPanel labels={labels} /> : null}
      {tab === "program" ? (
        <section className={`${AppLayoutClasses.card} space-y-2`}>
          <h2 className="font-semibold">{labels.settingsTabProgram}</h2>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.settingsProgramBody}
          </p>
          <Link
            href="/app/sales-partner/settings?tab=recruitment"
            className="inline-flex text-sm font-medium text-[color:var(--aipify-companion-purple)] underline"
          >
            {labels.settingsTabRecruitment}
          </Link>
        </section>
      ) : null}
      {tab === "tracking" ? (
        <section className={`${AppLayoutClasses.card} space-y-3`}>
          <h2 className="font-semibold">{labels.settingsTabTracking}</h2>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.settingsTrackingBody}
          </p>
          <ul className="space-y-2">
            {readiness.map((row) => (
              <li
                key={row.provider}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
              >
                <span className="font-medium">{row.provider}</span>
                <span className="text-[color:var(--aipify-text-secondary)]">
                  {row.operational
                    ? labels.settingsTrackingOperational
                    : row.prepared
                      ? labels.settingsTrackingPrepared
                      : labels.settingsTrackingUnavailable}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {tab === "settlement" ? (
        <section className={`${AppLayoutClasses.card} space-y-2`}>
          <h2 className="font-semibold">{labels.settingsTabSettlement}</h2>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.settingsSettlementBody}
          </p>
          <Link
            href="/app/sales-partner/sales?tab=settlements"
            className="inline-flex text-sm font-medium text-[color:var(--aipify-companion-purple)] underline"
          >
            {labels.salesHubTabSettlements}
          </Link>
        </section>
      ) : null}
    </div>
  );
}
