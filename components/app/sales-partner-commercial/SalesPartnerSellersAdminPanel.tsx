"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Users, UserPlus, Mail, Ban, Shield } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type SellerSubTab = "active" | "applications" | "invitations" | "suspended";

type SellerRow = {
  membershipId: string;
  invitationId?: string | null;
  applicationId?: string | null;
  sellerUserId: string | null;
  applicantEmail?: string | null;
  fullName?: string | null;
  companyName?: string | null;
  role: string;
  status: string;
  updatedAt: string | null;
  source?: string | null;
  deliveryStatus?: string | null;
};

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
 * Owner Sellers — Active · Applications · Invitations · Suspended.
 * Capacity = role=seller only; program_owner is not a seat.
 */
export function SalesPartnerSellersAdminPanel({
  labels,
  licenseActive,
  licenseLevelKey,
  maxActiveSellers,
  activeSellerCount,
  pendingInvitationCount = null,
}: Props) {
  const params = useSearchParams();
  const tab = useMemo((): SellerSubTab => {
    const raw = params.get("tab");
    if (raw === "applications" || raw === "invitations" || raw === "suspended") return raw;
    return "active";
  }, [params]);

  const [active, setActive] = useState(
    typeof activeSellerCount === "number" ? activeSellerCount : 0,
  );
  const [pending, setPending] = useState(
    typeof pendingInvitationCount === "number" ? pendingInvitationCount : 0,
  );
  const [max, setMax] = useState<number | null>(
    typeof maxActiveSellers === "number" ? maxActiveSellers : null,
  );
  const available = max == null ? null : Math.max(0, max - active);
  const atCapacity = max != null && available === 0;
  const [email, setEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteMessage, setInviteMessage] = useState("");
  const [companyDisplayName, setCompanyDisplayName] = useState("company");
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<SellerRow[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listNotice, setListNotice] = useState<string | null>(null);
  const [listReloadKey, setListReloadKey] = useState(0);
  const [decisionBusyId, setDecisionBusyId] = useState<string | null>(null);
  const [decisionNotice, setDecisionNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/app/sales-partner/branding", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          branding?: { programName?: string | null; companyName?: string | null };
        } | null;
        if (cancelled) return;
        const name =
          data?.branding?.programName?.trim() ||
          data?.branding?.companyName?.trim() ||
          null;
        if (name) setCompanyDisplayName(name);
      } catch {
        /* keep fallback company label */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!licenseActive) return;
    let cancelled = false;
    setListLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/app/sales-partner/sellers?tab=${tab}`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          rows?: SellerRow[];
          empty_verified?: boolean;
          notice?: string;
          counts?: { active?: number; invited?: number };
          max_active_sellers?: number | null;
        } | null;
        if (cancelled) return;
        setRows(Array.isArray(data?.rows) ? data.rows : []);
        if (data?.empty_verified !== false) {
          if (typeof data?.counts?.active === "number") setActive(data.counts.active);
          if (typeof data?.counts?.invited === "number") setPending(data.counts.invited);
          if (typeof data?.max_active_sellers === "number") setMax(data.max_active_sellers);
        }
        setListNotice(
          data?.empty_verified === false ? labels.retry : data?.notice === "empty" ? null : null,
        );
      } catch {
        if (!cancelled) {
          setRows([]);
          setListNotice(labels.retry);
        }
      } finally {
        if (!cancelled) setListLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [licenseActive, tab, labels.retry, listReloadKey]);

  const tiles: Array<{
    id: SellerSubTab;
    label: string;
    href: string;
    icon: typeof Users;
  }> = [
    {
      id: "active",
      label: labels.sellersTabActive,
      href: "/app/sales-partner/sellers?tab=active",
      icon: Users,
    },
    {
      id: "applications",
      label: labels.sellersTabApplications,
      href: "/app/sales-partner/sellers?tab=applications",
      icon: Shield,
    },
    {
      id: "invitations",
      label: labels.sellersTabInvitations,
      href: "/app/sales-partner/sellers?tab=invitations",
      icon: Mail,
    },
    {
      id: "suspended",
      label: labels.sellersTabSuspended,
      href: "/app/sales-partner/sellers?tab=suspended",
      icon: Ban,
    },
  ];

  async function onApplicationDecision(
    row: SellerRow,
    decision: "approved" | "declined",
  ) {
    const applicationId = (row.applicationId || row.membershipId || "").trim();
    if (!applicationId) {
      setDecisionNotice(labels.sellersApplicationDecideFailed);
      return;
    }
    if (decision === "approved" && atCapacity) {
      setDecisionNotice(labels.sellersApplicationCapacityBlocked);
      return;
    }
    setDecisionBusyId(applicationId);
    setDecisionNotice(null);
    try {
      const res = await fetch("/api/app/sales-partner/sellers/applications/decide", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId,
          decision,
          confirmation: true,
          sellerUserId: row.sellerUserId || undefined,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        persisted?: boolean;
        notice?: string;
        error?: string;
      } | null;
      if (
        res.status === 423 ||
        data?.notice === "seller_application_writer_not_activated" ||
        data?.error === "seller_application_writer_not_activated"
      ) {
        setDecisionNotice(labels.sellersApplicationWriterBlocked);
        return;
      }
      if (res.status === 409 || data?.error === "capacity_reached") {
        setDecisionNotice(labels.sellersApplicationCapacityBlocked);
        return;
      }
      if (data?.ok && data?.persisted) {
        setDecisionNotice(
          decision === "approved"
            ? labels.sellersApplicationApproved
            : labels.sellersApplicationDeclined,
        );
        setRows((prev) =>
          prev.filter((r) => (r.applicationId || r.membershipId) !== applicationId),
        );
        return;
      }
      setDecisionNotice(labels.sellersApplicationDecideFailed);
    } catch {
      setDecisionNotice(labels.retry);
    } finally {
      setDecisionBusyId(null);
    }
  }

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
        body: JSON.stringify({
          email: trimmed,
          full_name: inviteName.trim() || undefined,
          personal_message: inviteMessage.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        persisted?: boolean;
        delivered?: boolean;
        notice?: string;
        error?: string;
      } | null;
      if (data?.persisted === true && data?.delivered === true) {
        setInviteNotice(labels.sellersInviteSent);
        setEmail("");
        setInviteName("");
        setInviteMessage("");
        setListReloadKey((k) => k + 1);
      } else if (data?.persisted === true) {
        setInviteNotice(labels.sellersInviteRecordedNotSent);
        setEmail("");
        setInviteName("");
        setInviteMessage("");
        setListReloadKey((k) => k + 1);
      } else if (
        res.status === 423 ||
        data?.notice === "seller_invite_writer_not_activated" ||
        data?.error === "seller_invite_writer_not_activated"
      ) {
        setInviteNotice(labels.sellersInviteWriterBlocked);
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
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <h1 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
              {labels.sellersTitle}
            </h1>
            <p className="max-w-2xl text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.sellersSubtitle}
            </p>
          </div>
          {licenseActive ? (
            <Link
              href="/app/sales-partner/sellers?tab=invitations"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#7950DF] px-3 text-sm font-semibold text-white"
            >
              <UserPlus className="h-4 w-4" aria-hidden />
              {labels.sellersInviteCta}
            </Link>
          ) : null}
        </div>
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
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-4">
        {[
          { label: labels.sellersActiveLabel, value: String(active), icon: Users },
          {
            label: labels.opsCapacityLabel,
            value: max == null ? labels.salesHubKpiUnverifiedValue : String(max),
            icon: Shield,
          },
          {
            label: labels.sellersAvailableLabel,
            value: available == null ? labels.salesHubKpiUnverifiedValue : String(available),
            icon: UserPlus,
          },
          { label: labels.sellersPendingLabel, value: String(pending), icon: Mail },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4"
            >
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <p className="text-xs text-[color:var(--aipify-text-muted)]">{card.label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{card.value}</p>
              </div>
            </div>
          );
        })}
      </section>

      <nav className="flex flex-wrap gap-2" aria-label={labels.sellersTitle}>
        {tiles.map((t) => {
          const selected = t.id === tab;
          const Icon = t.icon;
          return (
            <Link
              key={t.id}
              href={t.href}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${
                selected
                  ? "border-2 border-[#16A34A] bg-white"
                  : "border border-[color:var(--aipify-border)] bg-white"
              }`}
              aria-current={selected ? "page" : undefined}
            >
              <Icon className="h-4 w-4 text-[#7950DF]" aria-hidden />
              {t.label}
            </Link>
          );
        })}
      </nav>

      {!licenseActive ? (
        <p className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3 text-sm">
          {labels.licenseUnavailable}
        </p>
      ) : (
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-5 space-y-4">
          {listLoading ? (
            <div className="flex min-h-10 items-center justify-center py-2">
              <AipifyLoader size="xs" centered={false} showActivePulse={false} />
            </div>
          ) : null}
          {listNotice ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{listNotice}</p>
          ) : null}

          {tab === "active" ? (
            <>
              {rows.length === 0 && !listLoading ? (
                <>
                  <p className="text-sm font-semibold">{labels.sellersEmptyTitle}</p>
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                    {labels.sellersEmptyBody}
                  </p>
                  <Link
                    href="/app/sales-partner/sellers?tab=invitations"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#7950DF] px-3 text-sm font-semibold text-white"
                  >
                    <UserPlus className="h-4 w-4" aria-hidden />
                    {labels.sellersInviteCta}
                  </Link>
                </>
              ) : rows.length > 0 ? (
                <>
                  <p className="text-sm font-semibold">{labels.sellersListTitle}</p>
                  <ul className="space-y-2">
                    {rows.map((row) => (
                      <li
                        key={row.membershipId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
                      >
                        <span className="font-medium tabular-nums">
                          {row.sellerUserId ?? row.membershipId}
                        </span>
                        <AipifyStatusBadge kind="completed" label={labels.sellersStatusActive} />
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.sellersOwnerNotSeatNote}
              </p>
            </>
          ) : null}

          {tab === "applications" ? (
            <>
              <p className="text-sm font-semibold">{labels.sellersTabApplications}</p>
              {decisionNotice ? (
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">{decisionNotice}</p>
              ) : null}
              {rows.length === 0 && !listLoading ? (
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.sellersApplicationsEmpty}
                </p>
              ) : (
                <ul className="space-y-2">
                  {rows.map((row) => {
                    const applicationId = row.applicationId || row.membershipId;
                    const busy = decisionBusyId === applicationId;
                    const displayName =
                      row.fullName?.trim() ||
                      row.applicantEmail?.trim() ||
                      row.sellerUserId ||
                      applicationId;
                    return (
                      <li
                        key={applicationId}
                        className="flex flex-col gap-3 rounded-xl border border-[color:var(--aipify-border)] px-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="font-medium">{displayName}</p>
                          {row.applicantEmail ? (
                            <p className="text-[color:var(--aipify-text-secondary)]">
                              {labels.sellersApplicationApplicantLabel}: {row.applicantEmail}
                            </p>
                          ) : null}
                          {row.companyName ? (
                            <p className="text-[color:var(--aipify-text-secondary)]">
                              {labels.sellersApplicationCompanyLabel}: {row.companyName}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy || atCapacity}
                            onClick={() => void onApplicationDecision(row, "approved")}
                            className="inline-flex min-h-10 items-center rounded-xl bg-[#7950DF] px-3 text-sm font-semibold text-white disabled:opacity-50"
                          >
                            {labels.sellersApplicationApprove}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void onApplicationDecision(row, "declined")}
                            className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-semibold text-[color:var(--aipify-text-primary)] disabled:opacity-50"
                          >
                            {labels.sellersApplicationDecline}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          ) : null}

          {tab === "invitations" ? (
            <>
              <p className="text-sm font-semibold">{labels.sellersTabInvitations}</p>
              {rows.length > 0 && !listLoading ? (
                <ul className="space-y-2 max-w-2xl">
                  {rows.map((row) => {
                    const inviteId = row.invitationId || row.membershipId;
                    const display =
                      row.fullName?.trim() ||
                      row.applicantEmail?.trim() ||
                      inviteId;
                    const delivery = (row.deliveryStatus || "").toLowerCase();
                    const deliveryLabel =
                      delivery === "sent" || delivery === "delivered"
                        ? labels.sellersInviteSent
                        : delivery === "not_sent" || delivery === "recorded"
                          ? labels.sellersInviteRecordedNotSent
                          : labels.sellersStatusInvited;
                    return (
                      <li
                        key={inviteId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-medium truncate">{display}</p>
                          {row.applicantEmail && row.fullName ? (
                            <p className="text-[color:var(--aipify-text-secondary)] truncate">
                              {row.applicantEmail}
                            </p>
                          ) : null}
                        </div>
                        <AipifyStatusBadge kind="waiting" label={deliveryLabel} />
                      </li>
                    );
                  })}
                </ul>
              ) : null}
              <div className="grid gap-4 lg:grid-cols-2">
                <form onSubmit={(e) => void onInviteSubmit(e)} className="space-y-3 max-w-md">
                  <label className="block space-y-1">
                    <span className="text-sm font-medium">{labels.sellersInviteNameLabel}</span>
                    <input
                      type="text"
                      autoComplete="name"
                      value={inviteName}
                      onChange={(ev) => setInviteName(ev.target.value)}
                      placeholder={labels.sellersInviteNamePlaceholder}
                      className="w-full rounded-xl border px-3 py-2 text-sm"
                      disabled={submitting || atCapacity}
                      maxLength={120}
                    />
                  </label>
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
                  <label className="block space-y-1">
                    <span className="text-sm font-medium">{labels.sellersInviteMessageLabel}</span>
                    <textarea
                      value={inviteMessage}
                      onChange={(ev) => setInviteMessage(ev.target.value)}
                      placeholder={labels.sellersInviteMessagePlaceholder}
                      className="min-h-[88px] w-full rounded-xl border px-3 py-2 text-sm"
                      disabled={submitting || atCapacity}
                      maxLength={500}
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
                    <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                      {labels.sellersInviteBlocked}
                    </p>
                  )}
                </form>
                <div className="rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-canvas,#F7F6F3)] px-4 py-4 space-y-3 max-w-xl">
                  <p className="text-sm font-semibold">{labels.sellersInvitePreviewTitle}</p>
                  <div className="space-y-2 rounded-lg border border-[color:var(--aipify-border)] bg-white px-3 py-3 text-sm">
                    <p className="font-medium text-[color:var(--aipify-text-primary)]">
                      {labels.sellersInvitePreviewSubject.replaceAll("{company}", companyDisplayName)}
                    </p>
                    <p className="text-[color:var(--aipify-text-secondary)]">
                      {labels.sellersInvitePreviewBodyLead.replaceAll("{company}", companyDisplayName)}
                    </p>
                    {inviteMessage.trim() ? (
                      <p className="whitespace-pre-wrap text-[color:var(--aipify-text-primary)]">
                        {inviteMessage.trim()}
                      </p>
                    ) : null}
                    <p className="text-[color:var(--aipify-text-secondary)]">
                      {labels.sellersInvitePreviewBodySteps}
                    </p>
                    <p className="whitespace-pre-wrap text-[color:var(--aipify-text-primary)]">
                      {labels.sellersInvitePreviewSignature.replaceAll("{company}", companyDisplayName)}
                    </p>
                  </div>
                  <p className="text-xs text-[color:var(--aipify-text-secondary)]">
                    {labels.sellersInvitePreviewBody}
                  </p>
                </div>
              </div>
            </>
          ) : null}

          {tab === "suspended" ? (
            <>
              <p className="text-sm font-semibold">{labels.sellersTabSuspended}</p>
              {rows.length === 0 && !listLoading ? (
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.sellersSuspendedEmpty}
                </p>
              ) : (
                <ul className="space-y-2">
                  {rows.map((row) => (
                    <li
                      key={row.membershipId}
                      className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
                    >
                      {row.sellerUserId ?? row.membershipId}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : null}
        </div>
      )}

      <ProductOfAipifyFooter module="sales_partner" contentKey="sellers_admin" />
    </div>
  );
}
