"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import {
  Banknote,
  LayoutTemplate,
  Mail,
  Megaphone,
  Percent,
  Settings2,
  Store,
} from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { SalesPartnerRecruitmentSettingsPanel } from "./SalesPartnerRecruitmentSettingsPanel";
import { SalesPartnerEmailTemplatesAdminPanel } from "./SalesPartnerEmailTemplatesAdminPanel";
import { SalesPartnerCommissionRulesPanel } from "./SalesPartnerCommissionRulesPanel";
import { CommerceIntegrationCenterPanel } from "./CommerceIntegrationCenterPanel";
import {
  SettingsEmptyState,
  SettingsPageHeader,
  SettingsSectionCard,
  SettingsTabNav,
  type SettingsTabItem,
} from "./settings/SalesPartnerSettingsChrome";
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
 * Settings Center — horizontal subtabs with icon + label (no left-nav proliferation).
 * Recruitment is the primary branding experience; Tracking hosts Commerce Integration Center.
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

  const tabs: SettingsTabItem[] = [
    {
      id: "recruitment",
      label: labels.settingsTabRecruitment,
      href: "/app/sales-partner/settings?tab=recruitment",
      icon: Megaphone,
    },
    {
      id: "program",
      label: labels.settingsTabProgram,
      href: "/app/sales-partner/settings?tab=program",
      icon: LayoutTemplate,
    },
    {
      id: "commission",
      label: labels.salesHubTabRules,
      href: "/app/sales-partner/settings?tab=commission",
      icon: Percent,
    },
    {
      id: "tracking",
      label: labels.settingsTabTracking,
      href: "/app/sales-partner/settings?tab=tracking",
      icon: Store,
    },
    {
      id: "settlement",
      label: labels.settingsTabSettlement,
      href: "/app/sales-partner/settings?tab=settlement",
      icon: Banknote,
    },
    {
      id: "communication",
      label: labels.settingsTabCommunication,
      href: "/app/sales-partner/settings?tab=communication",
      icon: Mail,
    },
  ];

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <SettingsPageHeader
        title={labels.settingsTitle}
        subtitle={labels.settingsIntro}
        icon={Settings2}
      />

      <SettingsTabNav ariaLabel={labels.settingsTabsAria} tabs={tabs} activeId={tab} />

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
        <div className={AppLayoutClasses.sectionGap}>
          <SettingsSectionCard
            title={labels.settingsTabProgram}
            description={labels.settingsProgramBody}
            icon={LayoutTemplate}
            statusLabel={labels.settingsBadgePrepared}
            statusKind="information"
          >
            <ul className="grid gap-3 sm:grid-cols-2">
              <li className="rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/50 px-4 py-3">
                <p className="text-sm font-medium text-[color:var(--aipify-text-primary)]">
                  {labels.settingsProgramCapacityTitle}
                </p>
                <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.settingsProgramCapacityBody}
                </p>
              </li>
              <li className="rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/50 px-4 py-3">
                <p className="text-sm font-medium text-[color:var(--aipify-text-primary)]">
                  {labels.settingsProgramInviteTitle}
                </p>
                <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.settingsProgramInviteBody}
                </p>
              </li>
            </ul>
          </SettingsSectionCard>
          <SettingsEmptyState
            title={labels.settingsProgramNextTitle}
            body={labels.settingsProgramNextBody}
            icon={Megaphone}
            statusLabel={labels.settingsBadgeReady}
            statusKind="completed"
            primaryHref="/app/sales-partner/settings?tab=recruitment"
            primaryLabel={labels.settingsTabRecruitment}
            secondaryNote={labels.settingsProgramLicenseNote}
          />
        </div>
      ) : null}
      {tab === "tracking" ? <CommerceIntegrationCenterPanel labels={labels} /> : null}
      {tab === "settlement" ? (
        <div className={AppLayoutClasses.sectionGap}>
          <SettingsEmptyState
            title={labels.settingsSettlementTitle}
            body={labels.settingsSettlementOverview}
            icon={Banknote}
            statusLabel={labels.settingsBadgePrepared}
            statusKind="information"
            primaryHref="/app/sales-partner/sales?tab=settlements"
            primaryLabel={labels.salesHubTabSettlements}
            secondaryNote={labels.settingsSettlementManualNote}
          />
          <SettingsSectionCard
            title={labels.settingsSettlementWhatTitle}
            description={labels.settingsSettlementWhatBody}
            icon={Banknote}
            statusLabel={labels.settingsBadgeRequiresActivation}
            statusKind="restricted"
          >
            <ul className="space-y-2 text-sm text-[color:var(--aipify-text-secondary)]">
              <li>• {labels.settingsSettlementPointRecord}</li>
              <li>• {labels.settingsSettlementPointManual}</li>
              <li>• {labels.settingsSettlementPointNoTransfer}</li>
            </ul>
          </SettingsSectionCard>
        </div>
      ) : null}
    </div>
  );
}
