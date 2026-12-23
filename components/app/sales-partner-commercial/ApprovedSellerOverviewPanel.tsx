"use client";

import Link from "next/link";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  SELLER_ACADEMY_ROUTE,
  SELLER_PANEL_ROUTE,
} from "@/lib/growth-partner-signup/canonical-seller-destination";
import { sellerApplicantFirstName } from "@/lib/growth-partner-signup/submit-auth";
import { formatAppMoney } from "@/lib/commercial-packages/format-app-money";
import {
  formatLedgerPercent,
  ledgerNumericText,
} from "@/lib/sales-partner-commercial-product/ledger-numeric-display";
import type { ApprovedSellerOverviewKpis } from "@/lib/sales-partner-commercial-product/load-approved-seller-overview";
import type { SellerAuthorizedCompany } from "@/lib/sales-partner-commercial-product/seller-company-nav";
import { SellerWelcomeKompisButton } from "./SellerWelcomeKompisButton";
import {
  ApprovedSellerCampaignSummary,
  type ApprovedSellerCampaignSummaryLabels,
} from "./ApprovedSellerCampaignSummary";
import {
  SellerCompanyScopeBar,
  type SellerCompanyScopeLabels,
} from "./SellerCompanyScopeBar";
import { useSellerCompanyScope } from "./use-seller-company-scope";
import { sellerCompanyInitials, withSellerCompanyScopeQuery } from "@/lib/sales-partner-commercial-product/seller-company-scope";

export type ApprovedSellerOverviewLabels = {
  greeting: string;
  greetingFallback: string;
  overviewTitle: string;
  overviewIntro: string;
  statusLabel: string;
  potentialCustomers: string;
  customers: string;
  registeredSales: string;
  pendingCommission: string;
  earnedCommission: string;
  paidCommission: string;
  unavailable: string;
  academyTitle: string;
  academyBody: string;
  academyProgress: string;
  academyCta: string;
  nextTitle: string;
  nextApproved: string;
  nextCertified: string;
  productsCta: string;
  linksCta: string;
  materialsCta: string;
  askKompis: string;
  companyScopeNote: string;
  merchantScopeUnavailable: string;
  seeCompany: string;
  companiesTitle: string;
  campaignSummary: ApprovedSellerCampaignSummaryLabels;
  companyScope: SellerCompanyScopeLabels;
};

function kpiValue(value: number | null, unavailable: string): string {
  return value == null ? unavailable : String(value);
}

export function ApprovedSellerOverviewPanel({
  labels,
  statusLabel,
  fullName,
  locale,
  trainingProgressPct,
  salesRightsOpen,
  kpis,
  companies,
}: {
  labels: ApprovedSellerOverviewLabels;
  statusLabel: string;
  fullName: string | null;
  locale: string;
  trainingProgressPct: number | null;
  salesRightsOpen: boolean;
  kpis: ApprovedSellerOverviewKpis;
  companies: SellerAuthorizedCompany[];
}) {
  const hasOtherCompanies = companies.length > 0;
  const { companyId, setCompanyId, merchantScope } = useSellerCompanyScope(companies);
  const firstName = sellerApplicantFirstName(fullName ?? "");
  const greeting = firstName
    ? labels.greeting.replace("{firstName}", firstName)
    : labels.greetingFallback;
  const progress = ledgerNumericText(
    formatLedgerPercent(trainingProgressPct, locale),
    labels.unavailable,
  );

  return (
    <div className="space-y-5">
      <section className={AppLayoutClasses.card}>
        <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-companion-purple)]">
          {labels.overviewTitle}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[color:var(--aipify-text-primary)]">
          {greeting}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.overviewIntro}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <AipifyStatusBadge kind={salesRightsOpen ? "completed" : "waiting"} label={statusLabel} />
        </div>
        <div className="mt-4">
          <SellerWelcomeKompisButton label={labels.askKompis} />
        </div>
      </section>

      <SellerCompanyScopeBar
        companies={companies}
        value={companyId}
        onChange={setCompanyId}
        labels={labels.companyScope}
      />

      {merchantScope ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.merchantScopeUnavailable}</p>
      ) : (
        <>
          {hasOtherCompanies && companyId === "all" ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.companyScopeNote}</p>
          ) : null}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              [labels.potentialCustomers, kpiValue(kpis.potentialCustomers, labels.unavailable)],
              [labels.customers, kpiValue(kpis.customers, labels.unavailable)],
              [labels.registeredSales, kpiValue(kpis.registeredSales, labels.unavailable)],
              [
                labels.pendingCommission,
                formatAppMoney(kpis.pendingCommission, kpis.currency, locale) ?? labels.unavailable,
              ],
              [
                labels.earnedCommission,
                formatAppMoney(kpis.earnedCommission, kpis.currency, locale) ?? labels.unavailable,
              ],
              [
                labels.paidCommission,
                formatAppMoney(kpis.paidCommission, kpis.currency, locale) ?? labels.unavailable,
              ],
            ].map(([label, value]) => (
              <div key={String(label)} className={AppLayoutClasses.card}>
                <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
                  {label}
                </p>
                <p className="mt-2 text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
                  {value}
                </p>
              </div>
            ))}
          </section>
        </>
      )}

      <ApprovedSellerCampaignSummary
        labels={labels.campaignSummary}
        locale={locale}
        enabled
        merchantScope={merchantScope}
        campaignsHref={withSellerCompanyScopeQuery("/app/sales-partner/links", companyId)}
      />

      {hasOtherCompanies ? (
        <section className={AppLayoutClasses.card}>
          <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.companiesTitle}</h2>
          <ul className="mt-3 divide-y divide-[color:var(--aipify-border)]">
            {companies.map((company) => (
              <li key={`${company.companyId}:${company.programId ?? ""}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="flex items-center gap-2 text-sm font-medium text-[color:var(--aipify-text-primary)]">
                  {company.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- authorized Core logo URL
                    <img src={company.logoUrl} alt="" className="h-6 w-6 rounded object-cover" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="inline-flex h-6 w-6 items-center justify-center rounded bg-[#F0EAFE] text-[10px] font-semibold text-[#7C3AED]"
                    >
                      {sellerCompanyInitials(company.displayName)}
                    </span>
                  )}
                  {company.displayName}
                </span>
                <Link
                  href={withSellerCompanyScopeQuery("/app/sales-partner/products", company.companyId)}
                  className="inline-flex min-h-10 items-center text-sm font-semibold text-[#5538D3]"
                >
                  {labels.seeCompany}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={AppLayoutClasses.card}>
          <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.academyTitle}</h2>
          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.academyBody}</p>
          <p className="mt-2 text-sm font-medium text-[color:var(--aipify-text-primary)]">
            {labels.academyProgress.replace("{progress}", progress)}
          </p>
          <Link
            href={SELLER_ACADEMY_ROUTE}
            className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)]"
          >
            {labels.academyCta}
          </Link>
        </section>
        <section className={AppLayoutClasses.card}>
          <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.nextTitle}</h2>
          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
            {salesRightsOpen ? labels.nextCertified : labels.nextApproved}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href={withSellerCompanyScopeQuery(`${SELLER_PANEL_ROUTE}/products`, companyId)}
              className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
            >
              {labels.productsCta}
            </Link>
            <Link
              href={withSellerCompanyScopeQuery(`${SELLER_PANEL_ROUTE}/links`, companyId)}
              className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)]"
            >
              {labels.linksCta}
            </Link>
            <Link
              href={withSellerCompanyScopeQuery(`${SELLER_PANEL_ROUTE}/materials`, companyId)}
              className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)]"
            >
              {labels.materialsCta}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
