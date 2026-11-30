"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { SalesPartnerRecruitmentSettingsPanel } from "./SalesPartnerRecruitmentSettingsPanel";
import { SalesPartnerEmailTemplatesAdminPanel } from "./SalesPartnerEmailTemplatesAdminPanel";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type SettingsSubTab = "recruitment" | "communication" | "program";

type Props = {
  labels: SalesPartnerCommercialLabels;
  locale: string;
  organizationName?: string | null;
};

export function SalesPartnerSettingsHubPanel({ labels, locale, organizationName }: Props) {
  const params = useSearchParams();
  const tab = useMemo((): SettingsSubTab => {
    const raw = params.get("tab");
    if (raw === "communication" || raw === "program") return raw;
    return "recruitment";
  }, [params]);

  const tiles: Array<{ id: SettingsSubTab; label: string; href: string }> = [
    {
      id: "recruitment",
      label: labels.settingsTabRecruitment,
      href: "/app/sales-partner/settings?tab=recruitment",
    },
    {
      id: "communication",
      label: labels.settingsTabCommunication,
      href: "/app/sales-partner/settings?tab=communication",
    },
    {
      id: "program",
      label: labels.settingsTabProgram,
      href: "/app/sales-partner/settings?tab=program",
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
        />
      ) : null}
      {tab === "communication" ? (
        <SalesPartnerEmailTemplatesAdminPanel labels={labels} locale={locale} />
      ) : null}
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
    </div>
  );
}
