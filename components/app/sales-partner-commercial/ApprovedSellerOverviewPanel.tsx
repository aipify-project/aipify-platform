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
import { SellerWelcomeKompisButton } from "./SellerWelcomeKompisButton";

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
}: {
  labels: ApprovedSellerOverviewLabels;
  statusLabel: string;
  fullName: string | null;
  locale: string;
  trainingProgressPct: number | null;
  salesRightsOpen: boolean;
  kpis: ApprovedSellerOverviewKpis;
}) {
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
              href={`${SELLER_PANEL_ROUTE}/products`}
              className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
            >
              {labels.productsCta}
            </Link>
            <Link
              href={`${SELLER_PANEL_ROUTE}/links`}
              className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)]"
            >
              {labels.linksCta}
            </Link>
            <Link
              href={`${SELLER_PANEL_ROUTE}/materials`}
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
