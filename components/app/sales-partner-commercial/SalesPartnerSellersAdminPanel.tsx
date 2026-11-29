"use client";

import { useState } from "react";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE } from "@/lib/sales-partner-commercial-product/constants";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";

type Props = {
  labels: SalesPartnerCommercialLabels;
  licenseActive: boolean;
  licenseLevelKey: string | null;
  maxActiveSellers: number | null;
  activeSellerCount: number | null;
  pendingInvitationCount?: number | null;
  programId: string | null;
};

/**
 * Owner/admin seller administration for tenant_commercial programs.
 * Active sellers = role seller only (program_owner does not count as a seller seat).
 * Invite records may persist when Core allows; email delivery stays fail-closed.
 */
export function SalesPartnerSellersAdminPanel({
  labels,
  licenseActive,
  licenseLevelKey,
  maxActiveSellers,
  activeSellerCount,
  pendingInvitationCount = null,
}: Props) {
  const active = typeof activeSellerCount === "number" ? activeSellerCount : 0;
  const pending = typeof pendingInvitationCount === "number" ? pendingInvitationCount : 0;
  const max = typeof maxActiveSellers === "number" ? maxActiveSellers : null;
  const available = max == null ? null : Math.max(0, max - active);
  const atCapacity = max != null && available === 0;
  const [email, setEmail] = useState("");
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onInviteSubmit(e: React.FormEvent) {
    e.preventDefault();
    setInviteNotice(null);
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setInviteNotice(labels.sellersInviteInvalidEmail);
      return;
    }
    if (atCapacity) {
      setInviteNotice(labels.sellersInviteAtCapacity);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/app/sales-partner/sellers/invite", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = (await res.json().catch(() => null)) as {
        persisted?: boolean;
        delivered?: boolean;
        notice?: string;
      } | null;
      if (data?.persisted === true && data?.delivered === true) {
        setInviteNotice(labels.sellersInviteSent);
        setEmail("");
      } else if (data?.persisted === true && data?.delivered !== true) {
        setInviteNotice(labels.sellersInviteRecordedNotSent);
        setEmail("");
      } else {
        setInviteNotice(labels.sellersInviteBlocked);
      }
    } catch {
      setInviteNotice(labels.retry);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <p className="text-sm text-[color:var(--aipify-text-muted)]">
          <Link href={SALES_PARTNER_COMMERCIAL_SURFACE_BASE} className="underline">
            {labels.opsDashboardTitle}
          </Link>
        </p>
        <h1 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.sellersTitle}
        </h1>
        <p className="max-w-2xl text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.sellersSubtitle}
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <AipifyStatusBadge
            kind={licenseActive ? (active > 0 ? "completed" : "waiting") : "needs_attention"}
            label={
              !licenseActive
                ? labels.licenseUnavailable
                : active > 0
                  ? labels.sellersStatusActive
                  : labels.sellersStatusEmpty
            }
          />
          {licenseLevelKey ? (
            <span className="text-sm text-[color:var(--aipify-text-muted)]">
              {labels.opsPlanLabel}: {licenseLevelKey}
            </span>
          ) : null}
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.sellersActiveLabel}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{active}</p>
        </div>
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.opsCapacityLabel}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{max == null ? "—" : max}</p>
        </div>
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.sellersAvailableLabel}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {available == null ? "—" : available}
          </p>
        </div>
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.sellersPendingLabel}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{pending}</p>
        </div>
      </section>

      {!licenseActive ? (
        <p className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3 text-sm">
          {labels.opsAwaitingFulfillment}
        </p>
      ) : (
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-5 space-y-4">
          {active === 0 ? (
            <>
              <p className="text-sm font-semibold">{labels.sellersEmptyTitle}</p>
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.sellersEmptyBody}</p>
            </>
          ) : (
            <p className="text-sm font-semibold">{labels.sellersListTitle}</p>
          )}
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.sellersOwnerNotSeatNote}</p>

          <form onSubmit={(e) => void onInviteSubmit(e)} className="space-y-3 max-w-md">
            <label className="block space-y-1">
              <span className="text-sm font-medium">{labels.sellersInviteEmailLabel}</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(ev) => setEmail(ev.target.value)}
                placeholder={labels.sellersInviteEmailPlaceholder}
                className="w-full rounded-xl border px-3 py-2 text-sm"
                disabled={submitting || atCapacity}
              />
            </label>
            <button
              type="submit"
              disabled={submitting || atCapacity}
              className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {labels.sellersInviteCta}
            </button>
            {inviteNotice ? (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
                {inviteNotice}
              </p>
            ) : (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.sellersInviteBlocked}</p>
            )}
          </form>

          <Link
            href={SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE}
            className="inline-flex text-sm font-medium text-[color:var(--aipify-companion-purple)] underline"
          >
            {labels.ctaOnboarding}
          </Link>
        </div>
      )}

      <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.opsCoreSourceNote}</p>
      <ProductOfAipifyFooter module="sales_partner" contentKey="sellers_admin" />
    </div>
  );
}
