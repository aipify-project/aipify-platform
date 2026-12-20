import Link from "next/link";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  SELLER_ACADEMY_ROUTE,
  SELLER_PAYOUT_ROUTE,
  SELLER_PANEL_ROUTE,
} from "@/lib/growth-partner-signup/canonical-seller-destination";
import {
  formatLedgerPercent,
  ledgerNumericText,
} from "@/lib/sales-partner-commercial-product/ledger-numeric-display";

export type SellerApplicationStatusLabels = {
  title: string;
  intro: string;
  statusLabel: string;
  companyLabel: string;
  companyUnavailable: string;
  payoutTitle: string;
  payoutBody: string;
  payoutCta: string;
  academyTitle: string;
  academyBody: string;
  academyProgress: string;
  academyCta: string;
  nextTitle: string;
  nextPending: string;
  nextNeedsInformation: string;
  nextApproved: string;
  nextCertified: string;
  cancelledTitle: string;
  cancelledBody: string;
  productsCta: string;
  nextProducts: string;
};

function statusKind(status: string | null): "completed" | "waiting" | "needs_attention" | "restricted" {
  const value = (status ?? "").toLowerCase();
  if (value === "approved" || value === "active" || value === "certified") return "completed";
  if (value === "needs_information") return "needs_attention";
  if (value === "rejected" || value === "suspended" || value === "cancelled") return "restricted";
  return "waiting";
}

export function SellerApplicationStatusPanel({
  labels,
  statusLabel,
  partnerStatus,
  companyName,
  trainingProgressPct,
  registryCancelled,
  salesRightsOpen,
  locale,
}: {
  labels: SellerApplicationStatusLabels;
  statusLabel: string;
  partnerStatus: string | null;
  companyName: string | null;
  trainingProgressPct: number | null;
  registryCancelled: boolean;
  salesRightsOpen: boolean;
  locale: string;
}) {
  if (registryCancelled) {
    return (
      <section className={AppLayoutClasses.card} role="status">
        <h1 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.cancelledTitle}
        </h1>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.cancelledBody}</p>
        <Link
          href={SELLER_PAYOUT_ROUTE}
          className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)]"
        >
          {labels.payoutCta}
        </Link>
      </section>
    );
  }

  const progress = ledgerNumericText(
    formatLedgerPercent(trainingProgressPct, locale),
    labels.companyUnavailable,
  );
  const next =
    partnerStatus === "needs_information"
      ? labels.nextNeedsInformation
        : salesRightsOpen
        ? labels.nextProducts
        : partnerStatus === "approved" || partnerStatus === "active" || partnerStatus === "certified"
          ? labels.nextApproved
          : labels.nextPending;

  return (
    <div className="space-y-5">
      <section className={AppLayoutClasses.card}>
        <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-companion-purple)]">
          {labels.statusLabel}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[color:var(--aipify-text-primary)]">
          {labels.title}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">{labels.intro}</p>
        <div className="mt-4">
          <AipifyStatusBadge kind={statusKind(partnerStatus)} label={statusLabel} />
        </div>
      </section>

      <section className={AppLayoutClasses.card}>
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.companyLabel}</h2>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
          {companyName?.trim() || labels.companyUnavailable}
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={AppLayoutClasses.card}>
          <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.payoutTitle}</h2>
          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.payoutBody}</p>
          <Link
            href={SELLER_PAYOUT_ROUTE}
            className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
          >
            {labels.payoutCta}
          </Link>
        </section>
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
      </div>

      <section className={AppLayoutClasses.card}>
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.nextTitle}</h2>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{next}</p>
        {salesRightsOpen ? (
          <Link
            href={`${SELLER_PANEL_ROUTE}/products`}
            className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
          >
            {labels.productsCta}
          </Link>
        ) : null}
      </section>
    </div>
  );
}
