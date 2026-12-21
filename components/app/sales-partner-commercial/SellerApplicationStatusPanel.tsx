import Link from "next/link";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  SELLER_ACADEMY_ROUTE,
  SELLER_PAYOUT_ROUTE,
  SELLER_PANEL_ROUTE,
} from "@/lib/growth-partner-signup/canonical-seller-destination";
import { sellerApplicantFirstName } from "@/lib/growth-partner-signup/submit-auth";
import {
  formatLedgerPercent,
  ledgerNumericText,
} from "@/lib/sales-partner-commercial-product/ledger-numeric-display";
import { sellerApplicationVisibleStatusKey } from "@/lib/sales-partner-commercial-product/pending-seller-route-access";
import { SellerWelcomeKompisButton } from "./SellerWelcomeKompisButton";

export type SellerApplicationStatusLabels = {
  title: string;
  intro: string;
  introApproved: string;
  statusLabelApproved: string;
  greeting: string;
  greetingFallback: string;
  statusLabel: string;
  pendingStatus: string;
  referenceLabel: string;
  companyLabel: string;
  companyUnavailable: string;
  submittedName: string;
  submittedCompany: string;
  submittedRegistration: string;
  submittedAddress: string;
  submittedPhone: string;
  submittedCountry: string;
  submittedWebsite: string;
  submittedSalesBackground: string;
  submittedGender: string;
  genderFemale: string;
  genderMale: string;
  genderOther: string;
  genderPreferNot: string;
  submittedNote: string;
  payoutTitle: string;
  payoutBody: string;
  payoutCta: string;
  profileTitle: string;
  profileBody: string;
  profileBodyApproved: string;
  profileCta: string;
  academyTitle: string;
  academyBody: string;
  academyBodyPending: string;
  academyProgress: string;
  academyCta: string;
  salesTitle: string;
  salesClosed: string;
  salesClosedAfterApproval: string;
  nextTitle: string;
  nextPending: string;
  nextNeedsInformation: string;
  nextApproved: string;
  nextCertified: string;
  nextCertWaitingApproval: string;
  nextRejected: string;
  cancelledTitle: string;
  cancelledBody: string;
  productsCta: string;
  nextProducts: string;
  askKompis: string;
};

function statusKind(status: string | null): "completed" | "waiting" | "needs_attention" | "restricted" {
  const value = (status ?? "").toLowerCase();
  if (value === "approved" || value === "active" || value === "certified" || value === "in_academy") {
    return "completed";
  }
  if (value === "needs_information") return "needs_attention";
  if (value === "rejected" || value === "suspended" || value === "cancelled") return "restricted";
  return "waiting";
}

function certificationPassed(status: string | null): boolean {
  const value = (status ?? "").toLowerCase();
  return value === "passed" || value === "certified" || value === "verified";
}

function programApproved(status: string | null): boolean {
  const value = (status ?? "").toLowerCase();
  return value === "approved" || value === "active" || value === "certified" || value === "in_academy";
}

function DetailRow({ label, value, unavailable }: { label: string; value: string | null; unavailable: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--aipify-text-muted)]">{label}</p>
      <p className="mt-1 text-sm text-[color:var(--aipify-text-primary)]">{value?.trim() || unavailable}</p>
    </div>
  );
}

export function SellerApplicationStatusPanel({
  labels,
  statusLabel,
  partnerStatus,
  certificationStatus,
  fullName,
  companyName,
  applicationReference,
  registrationNumber,
  address,
  phone,
  country,
  website,
  salesBackground,
  gender,
  trainingProgressPct,
  registryCancelled,
  salesRightsOpen,
  locale,
}: {
  labels: SellerApplicationStatusLabels;
  statusLabel: string;
  partnerStatus: string | null;
  certificationStatus?: string | null;
  fullName?: string | null;
  companyName: string | null;
  applicationReference?: string | null;
  registrationNumber?: string | null;
  address?: string | null;
  phone?: string | null;
  country?: string | null;
  website?: string | null;
  salesBackground?: string | null;
  gender?: string | null;
  trainingProgressPct: number | null;
  registryCancelled: boolean;
  salesRightsOpen: boolean;
  locale: string;
}) {
  const firstName = sellerApplicantFirstName(fullName ?? "");
  const greeting = firstName
    ? labels.greeting.replace("{firstName}", firstName)
    : labels.greetingFallback;

  if (registryCancelled) {
    return (
      <div className="space-y-5">
        <section className={AppLayoutClasses.card} role="status">
          <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-companion-purple)]">
            {labels.statusLabel}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[color:var(--aipify-text-primary)]">
            {greeting}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.cancelledTitle}
          </p>
          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.cancelledBody}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <AipifyStatusBadge kind="restricted" label={statusLabel} />
            {applicationReference ? (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.referenceLabel.replace("{reference}", applicationReference)}
              </p>
            ) : null}
          </div>
          <div className="mt-4">
            <SellerWelcomeKompisButton
              label={labels.askKompis}
              query={`${labels.askKompis}: ${labels.cancelledTitle}`}
            />
          </div>
        </section>

        <section className={AppLayoutClasses.card}>
          <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.companyLabel}</h2>
          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.submittedNote}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <DetailRow label={labels.submittedName} value={fullName ?? null} unavailable={labels.companyUnavailable} />
            <DetailRow label={labels.submittedCompany} value={companyName} unavailable={labels.companyUnavailable} />
            <DetailRow
              label={labels.submittedRegistration}
              value={registrationNumber ?? null}
              unavailable={labels.companyUnavailable}
            />
            <DetailRow label={labels.submittedAddress} value={address ?? null} unavailable={labels.companyUnavailable} />
            <DetailRow label={labels.submittedPhone} value={phone ?? null} unavailable={labels.companyUnavailable} />
            <DetailRow label={labels.submittedCountry} value={country ?? null} unavailable={labels.companyUnavailable} />
            <DetailRow label={labels.submittedWebsite} value={website ?? null} unavailable={labels.companyUnavailable} />
          </div>
        </section>

        <section className={AppLayoutClasses.card}>
          <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.payoutTitle}</h2>
          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.payoutBody}</p>
          <Link
            href={SELLER_PAYOUT_ROUTE}
            className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)]"
          >
            {labels.payoutCta}
          </Link>
        </section>

        <section className={AppLayoutClasses.card}>
          <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.salesTitle}</h2>
          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.salesClosed}</p>
        </section>
      </div>
    );
  }

  const progress = ledgerNumericText(
    formatLedgerPercent(trainingProgressPct, locale),
    labels.companyUnavailable,
  );
  const certPassed = certificationPassed(certificationStatus ?? null);
  const approved = programApproved(partnerStatus);
  const blockedStatus = (partnerStatus ?? "").toLowerCase();
  const visibleStatusKey = sellerApplicationVisibleStatusKey(partnerStatus);
  const badgeLabel = visibleStatusKey === "pending" ? labels.pendingStatus : statusLabel;
  const next =
    blockedStatus === "rejected" || blockedStatus === "suspended" || blockedStatus === "cancelled"
      ? labels.nextRejected
      : partnerStatus === "needs_information"
        ? labels.nextNeedsInformation
        : salesRightsOpen
          ? labels.nextProducts
          : certPassed && !approved
            ? labels.nextCertWaitingApproval
            : approved
              ? labels.nextApproved
              : labels.nextPending;

  return (
    <div className="space-y-5">
      <section className={AppLayoutClasses.card}>
        <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-companion-purple)]">
          {approved ? labels.statusLabelApproved : labels.statusLabel}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[color:var(--aipify-text-primary)]">
          {greeting}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
          {approved ? labels.introApproved : labels.intro}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <AipifyStatusBadge kind={statusKind(visibleStatusKey === "pending" ? "pending" : partnerStatus)} label={badgeLabel} />
          {applicationReference ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.referenceLabel.replace("{reference}", applicationReference)}
            </p>
          ) : null}
        </div>
        <div className="mt-4">
          <SellerWelcomeKompisButton
            label={labels.askKompis}
            query={`${labels.askKompis}: ${approved ? labels.introApproved : labels.intro}`}
          />
        </div>
      </section>

      <section className={AppLayoutClasses.card}>
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.companyLabel}</h2>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.submittedNote}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <DetailRow label={labels.submittedName} value={fullName ?? null} unavailable={labels.companyUnavailable} />
          <DetailRow label={labels.submittedCompany} value={companyName} unavailable={labels.companyUnavailable} />
          <DetailRow
            label={labels.submittedRegistration}
            value={registrationNumber ?? null}
            unavailable={labels.companyUnavailable}
          />
          <DetailRow label={labels.submittedAddress} value={address ?? null} unavailable={labels.companyUnavailable} />
          <DetailRow label={labels.submittedPhone} value={phone ?? null} unavailable={labels.companyUnavailable} />
          <DetailRow label={labels.submittedCountry} value={country ?? null} unavailable={labels.companyUnavailable} />
          <DetailRow label={labels.submittedWebsite} value={website ?? null} unavailable={labels.companyUnavailable} />
          <DetailRow
            label={labels.submittedSalesBackground}
            value={salesBackground ?? null}
            unavailable={labels.companyUnavailable}
          />
          <DetailRow
            label={labels.submittedGender}
            value={
              gender === "female"
                ? labels.genderFemale
                : gender === "male"
                  ? labels.genderMale
                  : gender === "other"
                    ? labels.genderOther
                    : gender === "prefer_not_to_say"
                      ? labels.genderPreferNot
                      : null
            }
            unavailable={labels.companyUnavailable}
          />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={AppLayoutClasses.card}>
          <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.profileTitle}</h2>
          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
            {approved ? labels.profileBodyApproved : labels.profileBody}
          </p>
          <Link
            href="/app/profile"
            className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)]"
          >
            {labels.profileCta}
          </Link>
        </section>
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
          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
            {approved ? labels.academyBody : labels.academyBodyPending}
          </p>
          {approved ? (
            <>
              <p className="mt-2 text-sm font-medium text-[color:var(--aipify-text-primary)]">
                {labels.academyProgress.replace("{progress}", progress)}
              </p>
              <Link
                href={SELLER_ACADEMY_ROUTE}
                className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)]"
              >
                {labels.academyCta}
              </Link>
            </>
          ) : null}
        </section>
      </div>

      <section className={AppLayoutClasses.card}>
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.salesTitle}</h2>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
          {salesRightsOpen
            ? labels.nextProducts
            : approved
              ? labels.salesClosedAfterApproval
              : labels.salesClosed}
        </p>
      </section>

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
