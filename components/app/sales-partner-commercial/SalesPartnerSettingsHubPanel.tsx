"use client";

import { useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, Megaphone, Percent, Store } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { SalesPartnerRecruitmentSettingsPanel } from "./SalesPartnerRecruitmentSettingsPanel";
import { SalesPartnerEmailTemplatesAdminPanel } from "./SalesPartnerEmailTemplatesAdminPanel";
import { SalesPartnerSellerCommissionTermsAdminPanel } from "./SalesPartnerSellerCommissionTermsAdminPanel";
import { CommerceIntegrationCenterPanel } from "./CommerceIntegrationCenterPanel";
import {
  SettingsPageHeader,
  SettingsTabNav,
  type SettingsTabItem,
} from "./settings/SalesPartnerSettingsChrome";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { isValidLocale, type Locale } from "@/lib/i18n/config";

/** Visible Settings tabs after Program/Settlement consolidation. */
type VisibleSettingsTab =
  | "recruitment"
  | "commission"
  | "tracking"
  | "communication";

/** Legacy deep-link tabs — redirected, never shown in nav. */
type LegacySettingsTab = "program" | "settlement";

type SettingsSubTab = VisibleSettingsTab | LegacySettingsTab;

type Props = {
  labels: SalesPartnerCommercialLabels;
  locale: string;
  organizationName?: string | null;
};

const VISIBLE_TABS: VisibleSettingsTab[] = [
  "recruitment",
  "commission",
  "tracking",
  "communication",
];

/**
 * Settings Center — horizontal icon+label tabs (PR #869 chrome).
 * Visible: Recruitment · Commission terms · Tracking and store · Sales emails.
 * Legacy ?tab=program|settlement deep links redirect to functional destinations.
 * Program capacity: authoritative license/entitlement (Sellers + Core snapshot).
 * Settlement administration: Sales → Settlements.
 */
export function SalesPartnerSettingsHubPanel({ labels, locale, organizationName }: Props) {
  const params = useSearchParams();
  const router = useRouter();

  const rawTab = params.get("tab");
  const tab = useMemo((): SettingsSubTab => {
    if (
      rawTab === "program" ||
      rawTab === "commission" ||
      rawTab === "tracking" ||
      rawTab === "settlement" ||
      rawTab === "communication" ||
      rawTab === "recruitment"
    ) {
      return rawTab;
    }
    return "recruitment";
  }, [rawTab]);

  useEffect(() => {
    if (tab === "program") {
      router.replace("/app/sales-partner/settings?tab=recruitment");
      return;
    }
    if (tab === "settlement") {
      router.replace("/app/sales-partner/sales?tab=settlements");
    }
  }, [tab, router]);

  const tabs: SettingsTabItem[] = [
    {
      id: "recruitment",
      label: labels.settingsTabRecruitment,
      href: "/app/sales-partner/settings?tab=recruitment",
      icon: Megaphone,
    },
    {
      id: "commission",
      label: labels.sellerCommissionTermsTab,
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
      id: "communication",
      label: labels.settingsTabCommunication,
      href: "/app/sales-partner/settings?tab=communication",
      icon: Mail,
    },
  ];

  if (tab === "program" || tab === "settlement") {
    return (
      <div className="flex min-h-[200px] items-center justify-center">
        <span className="sr-only">{labels.settingsTitle}</span>
      </div>
    );
  }

  const visibleTab = VISIBLE_TABS.includes(tab as VisibleSettingsTab)
    ? (tab as VisibleSettingsTab)
    : "recruitment";

  const pageHeader = (() => {
    switch (visibleTab) {
      case "commission":
        return {
          title: labels.sellerCommissionTermsTitle,
          subtitle: labels.sellerCommissionTermsSubtitle,
          icon: Percent,
        };
      case "tracking":
        return {
          title: labels.settingsTabTracking,
          subtitle: labels.settingsTrackingBody,
          icon: Store,
        };
      case "communication":
        return {
          title: labels.settingsTabCommunication,
          subtitle: labels.emailAdminSubtitle ?? labels.settingsIntro ?? labels.settingsSubtitle,
          icon: Mail,
        };
      case "recruitment":
      default:
        return {
          title: labels.settingsTabRecruitment,
          subtitle: labels.settingsIntro ?? labels.settingsSubtitle,
          icon: Megaphone,
        };
    }
  })();

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <SettingsPageHeader
        title={pageHeader.title}
        subtitle={pageHeader.subtitle}
        icon={pageHeader.icon}
      />

      <SettingsTabNav
        ariaLabel={labels.settingsTabsAria ?? labels.settingsTitle}
        tabs={tabs}
        activeId={visibleTab}
      />

      {visibleTab === "recruitment" ? (
        <SalesPartnerRecruitmentSettingsPanel
          labels={labels}
          organizationName={organizationName}
          operatorLocale={isValidLocale(locale) ? (locale as Locale) : "en"}
        />
      ) : null}
      {visibleTab === "communication" ? (
        <SalesPartnerEmailTemplatesAdminPanel labels={labels} locale={locale} />
      ) : null}
      {visibleTab === "commission" ? (
        <SalesPartnerSellerCommissionTermsAdminPanel labels={labels} locale={locale} />
      ) : null}
      {visibleTab === "tracking" ? (
        <CommerceIntegrationCenterPanel labels={labels} />
      ) : null}
    </div>
  );
}
