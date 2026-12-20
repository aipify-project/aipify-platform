"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Users, UserPlus, Mail, Ban, Shield, Plus, Trash2, Clock, Sparkles } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { collectInviteRecipients } from "@/lib/sales-partner-commercial-product/invite-recipient-batch";
import { resolveInviteCapacityWarning } from "@/lib/sales-partner-commercial-product/invite-capacity-warning";
import { useOptionalCompanionExperience } from "@/components/app/companion-experience";

type SellerSubTab = "active" | "applications" | "waitlist" | "invitations" | "suspended";

type RecipientDraft = { id: string; name: string; email: string };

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
 * Owner Sellers — Active · Applications · Waitlist · Invitations · Suspended.
 * Capacity = role=seller only; program_owner is not a seat.
 * Recipient count is recruitment reach, not license seat consumption.
 */
export function SalesPartnerSellersAdminPanel({
  labels,
  licenseActive,
  maxActiveSellers,
  activeSellerCount,
  pendingInvitationCount = null,
}: Props) {
  const params = useSearchParams();
  const companion = useOptionalCompanionExperience();
  const tab = useMemo((): SellerSubTab => {
    const raw = params.get("tab");
    if (
      raw === "applications" ||
      raw === "invitations" ||
      raw === "suspended" ||
      raw === "waitlist"
    ) {
      return raw;
    }
    return "active";
  }, [params]);

  const [active, setActive] = useState<number | null>(
    typeof activeSellerCount === "number" ? activeSellerCount : null,
  );
  const [pending, setPending] = useState<number | null>(
    typeof pendingInvitationCount === "number" ? pendingInvitationCount : null,
  );
  const [waitlistCount, setWaitlistCount] = useState<number | null>(null);
  const [applicationCount, setApplicationCount] = useState<number | null>(null);
  const [max, setMax] = useState<number | null>(
    typeof maxActiveSellers === "number" ? maxActiveSellers : null,
  );
  const available = max == null || active == null ? null : Math.max(0, max - active);
  const sellerDisplayName = (row: SellerRow) =>
    row.fullName?.trim() || row.applicantEmail?.trim() || labels.sellersUnnamed;
  const [recipients, setRecipients] = useState<RecipientDraft[]>([
    { id: "r1", name: "", email: "" },
  ]);
  const [invitePaste, setInvitePaste] = useState("");
  const [inviteMessage, setInviteMessage] = useState("");
  const filledRecipientCount = collectInviteRecipients({
    recipients: recipients.map((r) => ({ email: r.email, full_name: r.name })),
    pasted: invitePaste,
  }).recipients.length;
  const capacityWarning = resolveInviteCapacityWarning({
    activeSellerCount: active,
    maxActiveSellers: max,
    recipientCount: filledRecipientCount,
  });
  const [companyDisplayName, setCompanyDisplayName] = useState("");
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<SellerRow[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listNotice, setListNotice] = useState<string | null>(null);
  const [listReloadKey, setListReloadKey] = useState(0);
  const [decisionBusyId, setDecisionBusyId] = useState<string | null>(null);
  const [decisionNotice, setDecisionNotice] = useState<string | null>(null);
  const [applicationDetailId, setApplicationDetailId] = useState<string | null>(null);
  const [applicationDetail, setApplicationDetail] = useState<{
    salesBackground: string | null;
    gender: string | null;
    phone: string | null;
    country: string | null;
    address: string | null;
    website: string | null;
  } | null>(null);
  const [applicationDetailNotice, setApplicationDetailNotice] = useState<string | null>(null);

  async function loadApplicationDetail(applicationId: string) {
    setApplicationDetailId(applicationId);
    setApplicationDetail(null);
    setApplicationDetailNotice(null);
    try {
      const res = await fetch(
        `/api/app/sales-partner/sellers/applications/${encodeURIComponent(applicationId)}`,
        { credentials: "same-origin" },
      );
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        notice?: string;
        application?: {
          salesBackground?: string | null;
          gender?: string | null;
          phone?: string | null;
          country?: string | null;
          address?: string | null;
          website?: string | null;
        };
      } | null;
      if (!data?.ok || !data.application) {
        setApplicationDetailNotice(labels.sellersApplicationDetailUnavailable);
        return;
      }
      setApplicationDetail({
        salesBackground: data.application.salesBackground ?? null,
        gender: data.application.gender ?? null,
        phone: data.application.phone ?? null,
        country: data.application.country ?? null,
        address: data.application.address ?? null,
        website: data.application.website ?? null,
      });
    } catch {
      setApplicationDetailNotice(labels.sellersApplicationDetailUnavailable);
    }
  }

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
          data?.branding?.companyName?.trim() ||
          data?.branding?.programName?.trim() ||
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
          counts?: {
            active?: number;
            invited?: number;
            waitlist?: number;
            pendingApplication?: number;
          };
          max_active_sellers?: number | null;
        } | null;
        if (cancelled) return;
        setRows(Array.isArray(data?.rows) ? data.rows : []);
        if (data?.empty_verified !== false) {
          if (typeof data?.counts?.active === "number") setActive(data.counts.active);
          if (typeof data?.counts?.invited === "number") setPending(data.counts.invited);
          if (typeof data?.counts?.waitlist === "number") setWaitlistCount(data.counts.waitlist);
          if (typeof data?.counts?.pendingApplication === "number") {
            setApplicationCount(data.counts.pendingApplication);
          }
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
      id: "waitlist",
      label: labels.sellersTabWaitlist,
      href: "/app/sales-partner/sellers?tab=waitlist",
      icon: Clock,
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
        const waitlisted =
          (data as { result?: { membership?: { waitlisted?: boolean; status?: string } } }).result
            ?.membership?.waitlisted === true ||
          (data as { result?: { membership?: { status?: string } } }).result?.membership?.status ===
            "waitlist";
        setDecisionNotice(
          decision === "approved"
            ? waitlisted
              ? labels.sellersApplicationWaitlisted
              : labels.sellersApplicationApproved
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

  function fillTemplate(template: string, vars: Record<string, string>): string {
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => vars[key] ?? "");
  }

  async function onInviteSubmit(e: React.FormEvent) {
    e.preventDefault();
    setInviteNotice(null);
    const parsed = collectInviteRecipients({
      recipients: recipients.map((r) => ({ email: r.email, full_name: r.name })),
      pasted: invitePaste,
    });
    if (parsed.recipients.length === 0) {
      setInviteNotice(labels.sellersInviteInvalidEmail);
      return;
    }
    if (parsed.invalid.length > 0 || parsed.duplicates.length > 0) {
      const parts = [
        parsed.invalid.length > 0
          ? fillTemplate(labels.sellersInviteInvalidList, { list: parsed.invalid.join(", ") })
          : "",
        parsed.duplicates.length > 0
          ? fillTemplate(labels.sellersInviteDuplicates, { list: parsed.duplicates.join(", ") })
          : "",
      ].filter(Boolean);
      setInviteNotice(parts.join(" "));
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/app/sales-partner/sellers/invite", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipients: parsed.recipients.map((r) => ({
            email: r.email,
            full_name: r.fullName || undefined,
          })),
          pasted: invitePaste.trim() || undefined,
          personal_message: inviteMessage.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        persisted?: boolean;
        delivered?: boolean;
        persisted_count?: number;
        delivered_count?: number;
        failed_count?: number;
        notice?: string;
        error?: string;
      } | null;
      const persistedCount = typeof data?.persisted_count === "number" ? data.persisted_count : 0;
      const deliveredCount = typeof data?.delivered_count === "number" ? data.delivered_count : 0;
      if (data?.persisted === true && data?.delivered === true) {
        setInviteNotice(labels.sellersInviteSent);
        setRecipients([{ id: "r1", name: "", email: "" }]);
        setInvitePaste("");
        setInviteMessage("");
        setListReloadKey((k) => k + 1);
      } else if (data?.persisted === true && persistedCount > 0 && deliveredCount < persistedCount) {
        setInviteNotice(
          `${labels.sellersInviteRecordedNotSent} ${fillTemplate(labels.sellersInvitePartialResult, {
            persisted: String(persistedCount),
            delivered: String(deliveredCount),
          })}`,
        );
        setListReloadKey((k) => k + 1);
      } else if (data?.persisted === true) {
        setInviteNotice(labels.sellersInviteRecordedNotSent);
        setRecipients([{ id: "r1", name: "", email: "" }]);
        setInvitePaste("");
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
            kind={
              licenseActive
                ? active != null && active > 0
                  ? "completed"
                  : "waiting"
                : "needs_attention"
            }
            label={
              !licenseActive
                ? labels.licenseUnavailable
                : active == null
                  ? labels.salesHubKpiUnverifiedValue
                  : active > 0
                    ? labels.sellersStatusActive
                    : labels.sellersStatusEmpty
            }
          />
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          {
            label: labels.sellersActiveLabel,
            value: active == null ? labels.salesHubKpiUnverifiedValue : String(active),
            icon: Users,
          },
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
          {
            label: labels.sellersPendingLabel,
            value: pending == null ? labels.salesHubKpiUnverifiedValue : String(pending),
            icon: Mail,
          },
          {
            label: labels.sellersTabWaitlist,
            value: waitlistCount == null ? labels.salesHubKpiUnverifiedValue : String(waitlistCount),
            icon: Clock,
          },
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
                        <span className="font-medium">{sellerDisplayName(row)}</span>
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
                    const displayName = sellerDisplayName(row);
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
                          {applicationDetailId === applicationId && applicationDetailNotice ? (
                            <p className="text-[color:var(--aipify-text-secondary)]">
                              {applicationDetailNotice}
                            </p>
                          ) : null}
                          {applicationDetailId === applicationId && applicationDetail ? (
                            <div className="space-y-1 text-[color:var(--aipify-text-secondary)]">
                              <p>
                                {labels.sellersApplicationSalesBackground}:{" "}
                                {applicationDetail.salesBackground?.trim() ||
                                  labels.sellersApplicationDetailUnavailable}
                              </p>
                              <p>
                                {labels.sellersApplicationGender}:{" "}
                                {applicationDetail.gender === "female"
                                  ? labels.sellersGenderFemale
                                  : applicationDetail.gender === "male"
                                    ? labels.sellersGenderMale
                                    : applicationDetail.gender === "other"
                                      ? labels.sellersGenderOther
                                      : applicationDetail.gender === "prefer_not_to_say"
                                        ? labels.sellersGenderPreferNot
                                        : labels.sellersApplicationDetailUnavailable}
                              </p>
                            </div>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void loadApplicationDetail(applicationId)}
                            className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-semibold text-[color:var(--aipify-text-primary)] disabled:opacity-50"
                          >
                            {labels.sellersApplicationView}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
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

          {tab === "waitlist" ? (
            <>
              <p className="text-sm font-semibold">{labels.sellersTabWaitlist}</p>
              {rows.length === 0 && !listLoading ? (
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.sellersWaitlistEmpty}
                </p>
              ) : (
                <ul className="space-y-2">
                  {rows.map((row) => (
                    <li
                      key={row.membershipId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
                    >
                      <span className="font-medium">
                        {sellerDisplayName(row)}
                      </span>
                      <AipifyStatusBadge kind="waiting" label={labels.sellersStatusWaitlist} />
                    </li>
                  ))}
                </ul>
              )}
              {typeof applicationCount === "number" && applicationCount > 0 ? (
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.sellersTabApplications}: {applicationCount}
                </p>
              ) : null}
            </>
          ) : null}

          {tab === "invitations" ? (
            <>
              <p className="text-sm font-semibold">{labels.sellersTabInvitations}</p>
              {rows.length > 0 && !listLoading ? (
                <ul className="space-y-2 max-w-2xl">
                  {rows.map((row) => {
                    const inviteId = row.invitationId || row.membershipId;
                    const display = sellerDisplayName(row);
                    const delivery = (row.deliveryStatus || "").toLowerCase();
                    const deliveryLabel =
                      delivery === "sent" || delivery === "delivered"
                        ? labels.sellersInviteSent
                        : delivery === "queued"
                          ? labels.sellersInviteQueued
                          : delivery === "failed"
                            ? labels.sellersInviteSendFailed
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
              {capacityWarning.band === "info" ? (
                <p
                  className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950"
                  role="status"
                >
                  {fillTemplate(labels.sellersInviteCapacityInfo, {
                    remaining: String(capacityWarning.remaining ?? 0),
                  })}{" "}
                  <Link href="/app/store/sales-partner" className="font-medium text-[#7950DF] underline">
                    {labels.upgradeCta}
                  </Link>
                </p>
              ) : null}
              {capacityWarning.band === "near" ? (
                <p
                  className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
                  role="status"
                >
                  {fillTemplate(labels.sellersInviteCapacityNear, {
                    remaining: String(capacityWarning.remaining ?? 0),
                  })}{" "}
                  <Link href="/app/store/sales-partner" className="font-medium text-[#7950DF] underline">
                    {labels.upgradeCta}
                  </Link>
                </p>
              ) : null}
              {capacityWarning.band === "full" ? (
                <p
                  className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
                  role="status"
                >
                  {labels.sellersInviteCapacityFull}{" "}
                  <Link href="/app/store/sales-partner" className="font-medium text-[#7950DF] underline">
                    {labels.upgradeCta}
                  </Link>
                </p>
              ) : null}
              {capacityWarning.invitationsExceedRemaining ? (
                <p
                  className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
                  role="status"
                >
                  {labels.sellersInviteOverAvailableWarning}
                </p>
              ) : null}
              <div className="grid gap-4 lg:grid-cols-2">
                <form onSubmit={(e) => void onInviteSubmit(e)} className="space-y-3">
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                    {fillTemplate(labels.sellersInviteRecipientCount, {
                      count: String(filledRecipientCount),
                    })}
                  </p>
                  {recipients.map((row, index) => (
                    <div key={row.id} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                      <label className="block space-y-1">
                        <span className="text-sm font-medium">{labels.sellersInviteNameLabel}</span>
                        <input
                          type="text"
                          autoComplete="name"
                          value={row.name}
                          onChange={(ev) =>
                            setRecipients((prev) =>
                              prev.map((item, i) =>
                                i === index ? { ...item, name: ev.target.value } : item,
                              ),
                            )
                          }
                          placeholder={labels.sellersInviteNamePlaceholder}
                          className="w-full rounded-xl border px-3 py-2 text-sm"
                          disabled={submitting}
                          maxLength={120}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-sm font-medium">{labels.sellersInviteEmailLabel}</span>
                        <input
                          type="email"
                          autoComplete="email"
                          value={row.email}
                          onChange={(ev) =>
                            setRecipients((prev) =>
                              prev.map((item, i) =>
                                i === index ? { ...item, email: ev.target.value } : item,
                              ),
                            )
                          }
                          placeholder={labels.sellersInviteEmailPlaceholder}
                          className="w-full rounded-xl border px-3 py-2 text-sm"
                          disabled={submitting}
                        />
                      </label>
                      <button
                        type="button"
                        className="inline-flex h-10 w-10 items-center justify-center self-end rounded-xl border border-[color:var(--aipify-border)] text-[color:var(--aipify-text-secondary)] disabled:opacity-40"
                        aria-label={labels.sellersInviteRemoveRecipient}
                        title={labels.sellersInviteRemoveRecipient}
                        disabled={submitting || recipients.length === 1}
                        onClick={() =>
                          setRecipients((prev) => prev.filter((_, i) => i !== index))
                        }
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#16A34A] bg-white px-3 text-sm font-semibold text-[#16A34A]"
                    disabled={submitting || recipients.length >= 50}
                    onClick={() =>
                      setRecipients((prev) => [
                        ...prev,
                        { id: `r${prev.length + 1}-${Date.now()}`, name: "", email: "" },
                      ])
                    }
                  >
                    <Plus className="h-4 w-4" aria-hidden />
                    {labels.sellersInviteAddRecipient}
                  </button>
                  <label className="block space-y-1">
                    <span className="text-sm font-medium">{labels.sellersInvitePasteLabel}</span>
                    <textarea
                      value={invitePaste}
                      onChange={(ev) => setInvitePaste(ev.target.value)}
                      placeholder={labels.sellersInvitePastePlaceholder}
                      className="min-h-[88px] w-full rounded-xl border px-3 py-2 text-sm"
                      disabled={submitting}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-sm font-medium">{labels.sellersInviteCsvLabel}</span>
                    <input
                      type="file"
                      accept=".csv,text/csv,text/plain"
                      disabled={submitting}
                      className="block w-full text-sm"
                      onChange={(ev) => {
                        const file = ev.target.files?.[0];
                        if (!file) return;
                        void file.text().then((text) => {
                          setInvitePaste((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
                        });
                        ev.target.value = "";
                      }}
                    />
                    <span className="text-xs text-[color:var(--aipify-text-secondary)]">
                      {labels.sellersInviteCsvHint}
                    </span>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-sm font-medium">{labels.sellersInviteMessageLabel}</span>
                    <textarea
                      value={inviteMessage}
                      onChange={(ev) => setInviteMessage(ev.target.value)}
                      placeholder={labels.sellersInviteMessagePlaceholder}
                      className="min-h-[88px] w-full rounded-xl border px-3 py-2 text-sm"
                      disabled={submitting}
                      maxLength={500}
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {filledRecipientCount > 1
                        ? labels.sellersInviteSendManyCta
                        : labels.sellersInviteCta}
                    </button>
                    <Link
                      href="/app/sales-partner/settings?tab=communication"
                      className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-semibold text-[color:var(--aipify-text-primary)]"
                    >
                      {labels.sellersInviteTemplatesLink}
                    </Link>
                    <button
                      type="button"
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-semibold text-[color:var(--aipify-text-primary)]"
                      onClick={() => {
                        if (companion?.openDrawerWithQuery) {
                          companion.openDrawerWithQuery(labels.sellersInviteKompisPrompt);
                          setInviteNotice(labels.sellerCommissionTermsKompisOpened);
                          return;
                        }
                        setInviteNotice(labels.sellerCommissionTermsKompisUnavailable);
                      }}
                    >
                      <Sparkles className="h-4 w-4" aria-hidden />
                      {labels.sellersInviteKompisCta}
                    </button>
                  </div>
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
                <div className="rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-canvas,#F7F6F3)] px-4 py-4 space-y-3">
                  <p className="text-sm font-semibold">{labels.sellersInvitePreviewTitle}</p>
                  <div className="space-y-2 rounded-lg border border-[color:var(--aipify-border)] bg-white px-3 py-3 text-sm">
                    <p className="font-medium text-[color:var(--aipify-text-primary)]">
                      {labels.sellersInvitePreviewSubject.replaceAll(
                        "{company}",
                        companyDisplayName || labels.sellersInviteCompanyFallback,
                      )}
                    </p>
                    <p className="text-[color:var(--aipify-text-primary)]">
                      {(() => {
                        const firstName = recipients
                          .map((row) => row.name.trim().split(/\s+/)[0] ?? "")
                          .find(Boolean);
                        return firstName
                          ? labels.sellersInvitePreviewGreetingNamed.replaceAll("{name}", firstName)
                          : labels.sellersInvitePreviewGreetingEmpty;
                      })()}
                    </p>
                    <p className="text-[color:var(--aipify-text-secondary)]">
                      {labels.sellersInvitePreviewBodyLead.replaceAll(
                        "{company}",
                        companyDisplayName || labels.sellersInviteCompanyFallback,
                      )}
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
                      {labels.sellersInvitePreviewSignature.replaceAll(
                        "{company}",
                        companyDisplayName || labels.sellersInviteCompanyFallback,
                      )}
                    </p>
                  </div>
                  <p className="text-xs text-[color:var(--aipify-text-secondary)]">
                    {labels.sellersInvitePreviewBody}
                  </p>
                  <div className="rounded-lg border border-[color:var(--aipify-border)] bg-white px-3 py-3 text-sm space-y-1">
                    <p>
                      {labels.sellersActiveLabel}:{" "}
                      {active == null ? labels.salesHubKpiUnverifiedValue : active}
                    </p>
                    <p>
                      {labels.sellersAvailableLabel}:{" "}
                      {available == null ? labels.salesHubKpiUnverifiedValue : available}
                    </p>
                    <p>
                      {labels.sellersPendingLabel}:{" "}
                      {pending == null ? labels.salesHubKpiUnverifiedValue : pending}
                    </p>
                    <p>
                      {labels.sellersTabWaitlist}:{" "}
                      {waitlistCount == null ? labels.salesHubKpiUnverifiedValue : waitlistCount}
                    </p>
                  </div>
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
                      {sellerDisplayName(row)}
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
