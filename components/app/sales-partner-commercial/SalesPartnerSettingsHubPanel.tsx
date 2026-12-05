"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { SalesPartnerRecruitmentSettingsPanel } from "./SalesPartnerRecruitmentSettingsPanel";
import { SalesPartnerEmailTemplatesAdminPanel } from "./SalesPartnerEmailTemplatesAdminPanel";
import { SalesPartnerCommissionRulesPanel } from "./SalesPartnerCommissionRulesPanel";
import { CommerceIntegrationCenterPanel } from "./CommerceIntegrationCenterPanel";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { isValidLocale, type Locale } from "@/lib/i18n/config";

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
 * Tracking tab hosts Commerce Integration Center V1 (Phase A).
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
          operatorLocale={isValidLocale(locale) ? (locale as Locale) : "en"}
        />
      ) : null}
      {tab === "communication" ? (
        <SalesPartnerEmailTemplatesAdminPanel labels={labels} locale={locale} />
      ) : null}
      {tab === "commission" ? (
        <SalesPartnerCommissionRulesPanel labels={labels} locale={locale} />
      ) : null}
      {tab === "program" ? (
        <section className={`${AppLayoutClasses.card} space-y-3`}>
          <h2 className="font-semibold">{labels.settingsTabProgram}</h2>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.settingsProgramBody}
          </p>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.settingsProgramConsolidateHint}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/app/sales-partner/settings?tab=recruitment"
              className="inline-flex min-h-10 items-center rounded-[10px] border-2 border-[#16954B] bg-white px-4 text-sm font-medium"
            >
              {labels.settingsTabRecruitment}
            </Link>
            <Link
              href="/app/sales-partner/settings?tab=commission"
              className="inline-flex min-h-10 items-center rounded-[10px] border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium"
            >
              {labels.salesHubTabRules}
            </Link>
          </div>
        </section>
      ) : null}
      {tab === "tracking" ? (
        <CommerceIntegrationCenterPanel labels={labels} />
      ) : null}
      {tab === "settlement" ? (
        <section className={`${AppLayoutClasses.card} space-y-3`}>
          <h2 className="font-semibold">{labels.settingsTabSettlement}</h2>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.settingsSettlementBody}
          </p>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.settingsSettlementConsolidateHint}
          </p>
          <Link
            href="/app/sales-partner/sales?tab=settlements"
            className="inline-flex min-h-10 items-center rounded-[10px] border-2 border-[#16954B] bg-white px-4 text-sm font-medium"
          >
            {labels.salesHubTabSettlements}
          </Link>
        </section>
      ) : null}
    </div>
  );
}
