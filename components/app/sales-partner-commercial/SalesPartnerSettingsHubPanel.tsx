"use client";

import { useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { SalesPartnerRecruitmentSettingsPanel } from "./SalesPartnerRecruitmentSettingsPanel";
import { SalesPartnerEmailTemplatesAdminPanel } from "./SalesPartnerEmailTemplatesAdminPanel";
import { SalesPartnerCommissionRulesPanel } from "./SalesPartnerCommissionRulesPanel";
import { CommerceIntegrationCenterPanel } from "./CommerceIntegrationCenterPanel";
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
 * Settings hub — horizontal subtabs only (no left-nav proliferation).
 * Visible: Recruitment · Commission rules · Tracking and store · Sales emails.
 * Legacy ?tab=program|settlement deep links redirect to functional destinations.
 * Program capacity remains on authoritative license/entitlement (Sellers + Core snapshot).
 * Settlement administration remains under Sales → Settlements.
 * PR #869: green selected outlines preserved.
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

  const tiles: Array<{ id: VisibleSettingsTab; label: string; href: string }> = [
    {
      id: "recruitment",
      label: labels.settingsTabRecruitment,
      href: "/app/sales-partner/settings?tab=recruitment",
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
      id: "communication",
      label: labels.settingsTabCommunication,
      href: "/app/sales-partner/settings?tab=communication",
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
          const selected = t.id === visibleTab;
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
        <SalesPartnerCommissionRulesPanel labels={labels} locale={locale} />
      ) : null}
      {visibleTab === "tracking" ? (
        <CommerceIntegrationCenterPanel labels={labels} />
      ) : null}
    </div>
  );
}
