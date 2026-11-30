"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { SalesPartnerRecruitmentSettingsPanel } from "./SalesPartnerRecruitmentSettingsPanel";
import { SalesPartnerEmailTemplatesAdminPanel } from "./SalesPartnerEmailTemplatesAdminPanel";
import { SalesPartnerCommissionRulesPanel } from "./SalesPartnerCommissionRulesPanel";
import { MerchantIntegrationCard } from "./MerchantIntegrationCard";
import { listStoreTrackingCards } from "@/lib/sales-partner-commercial-product/commerce-brand-assets";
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

function PurpleIcon({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[color:var(--aipify-companion-purple)]/10 text-[color:var(--aipify-companion-purple)]"
      aria-hidden
    >
      {children}
    </span>
  );
}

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

  const trackingCards = listStoreTrackingCards();

  const providerCopy: Record<
    string,
    { title: string; body: string; primaryCta: string }
  > = {
    shopify: {
      title: labels.settingsTrackingShopifyTitle,
      body: labels.settingsTrackingShopifyBody,
      primaryCta: labels.settingsTrackingConnectStoreCta,
    },
    woocommerce: {
      title: labels.settingsTrackingWooTitle,
      body: labels.settingsTrackingWooBody,
      primaryCta: labels.settingsTrackingConnectStoreCta,
    },
    wordpress: {
      title: labels.settingsTrackingWordPressTitle,
      body: labels.settingsTrackingWordPressBody,
      primaryCta: labels.settingsTrackingSetupCta,
    },
    other_store: {
      title: labels.settingsTrackingGenericTitle,
      body: labels.settingsTrackingGenericBody,
      primaryCta: labels.settingsTrackingSetupCta,
    },
  };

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
        <section className="space-y-4">
          <div className="flex gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
            <PurpleIcon>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M10 13a5 5 0 0 0 7.54.54l1.92-1.92a5 5 0 0 0-7.07-7.07L10.5 6.5" />
                <path d="M14 11a5 5 0 0 0-7.54-.54L4.54 12.38a5 5 0 0 0 7.07 7.07L13.5 17.5" />
              </svg>
            </PurpleIcon>
            <div>
              <h2 className="font-semibold">{labels.settingsTabTracking}</h2>
              <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.settingsTrackingBody}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {trackingCards.map((row) => {
              const copy = providerCopy[row.id];
              const statusLabel = row.operational
                ? labels.settingsTrackingOperational
                : labels.settingsTrackingNotConnected;
              return (
                <MerchantIntegrationCard
                  key={row.id}
                  brandId={row.brandId}
                  title={copy?.title ?? row.id}
                  body={copy?.body ?? labels.settingsTrackingBody}
                  statusLabel={statusLabel}
                  statusKind={row.operational ? "completed" : "waiting"}
                  ctaLabel={copy?.primaryCta ?? labels.settingsTrackingSetupCta}
                  ctaKind={row.ctaKind}
                  disabledReason={labels.settingsTrackingConnectUnavailable}
                />
              );
            })}
          </div>

          <div className="flex gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
            <PurpleIcon>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </PurpleIcon>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.settingsTrackingCommissionNote}
            </p>
          </div>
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
