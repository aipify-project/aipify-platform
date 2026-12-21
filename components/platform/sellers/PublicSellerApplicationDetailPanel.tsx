"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ConfirmActionDialog } from "@/components/platform/ConfirmActionDialog";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  labelPublicSellerCertificationStatus,
  labelPublicSellerPartnerStatus,
  type PublicSellerApplicationsLabels,
} from "@/lib/platform/public-seller-applications-labels";
import {
  publicSellerApplicationNeedsReview,
  publicSellerCertificationComplete,
  publicSellerDecideRequiresReason,
  publicSellerProgramApproved,
  publicSellerRegistryBlocksApproval,
  publicSellerSalesRightsGranted,
  type PublicSellerDecideStatus,
} from "@/lib/platform/public-seller-application-review";
import { publicSellerPartnerStatusKind } from "@/lib/platform/public-seller-applications-view";
import { formatPlatformDateTimeShort } from "@/lib/platform-presentation-quality/date-time";

type Detail = {
  profileId: string;
  applicationReference: string;
  customerNumber: string | null;
  customerStatus: string | null;
  customerMarkedRemoved: boolean;
  fullName: string | null;
  email: string | null;
  emailVerified: boolean | null;
  phoneCountryCode: string | null;
  phoneNumber: string | null;
  country: string | null;
  companyName: string | null;
  businessRegistrationNumber: string | null;
  address: string | null;
  salesBackground?: string | null;
  gender?: string | null;
  signupSource: string | null;
  partnerStatus: string | null;
  certificationStatus: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  lastDecisionStatus: string | null;
  lastDecisionReason: string | null;
  lastDecisionAt: string | null;
  salesRightsOpen?: boolean;
};

type Phase = "loading" | "ready" | "forbidden" | "error" | "missing";

type PendingAction = {
  status: PublicSellerDecideStatus;
  title: string;
  body: string;
  danger?: boolean;
};

export function PublicSellerApplicationDetailPanel({
  profileId,
  locale,
  labels,
  environment,
}: {
  profileId: string;
  locale: string;
  labels: PublicSellerApplicationsLabels;
  environment: string;
}) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (): Promise<Detail | null> => {
    setPhase((prev) => (prev === "ready" ? prev : "loading"));
    try {
      const response = await fetch(`/api/platform/sellers/public-applications/${encodeURIComponent(profileId)}`, {
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as { ok?: boolean; application?: Detail } | null;
      if (response.status === 401 || response.status === 403) {
        setDetail(null);
        setPhase("forbidden");
        return null;
      }
      if (response.status === 404) {
        setDetail(null);
        setPhase("missing");
        return null;
      }
      if (!response.ok || !body?.ok || !body.application) {
        setDetail(null);
        setPhase("error");
        return null;
      }
      setDetail(body.application);
      setPhase("ready");
      return body.application;
    } catch {
      setDetail(null);
      setPhase("error");
      return null;
    }
  }, [profileId]);

  useEffect(() => {
    void load();
  }, [load]);

  const dateOptions = {
    locale,
    emptyFallback: labels.dateEmpty,
    invalidFallback: labels.dateInvalid,
  };

  async function submitDecision(status: PublicSellerDecideStatus) {
    if (!detail) return;
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/platform/sellers/public-applications/decide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile_id: detail.profileId,
          status,
          reason: reason.trim() || null,
          idempotency_key: `platform-decide-${detail.profileId}-${status}`,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        partner_status?: string;
      } | null;
      if (response.status === 503 || body?.error === "decision_unavailable") {
        setNotice(labels.decisionUnavailable);
        return;
      }
      if (body?.error === "customer_registry_unavailable") {
        setNotice(labels.approveBlockedRegistry);
        return;
      }
      if (!response.ok || body?.ok !== true) {
        setNotice(labels.decisionFailed);
        return;
      }
      setPending(null);
      const refreshed = await load();
      const expectedApproved = status === "approved";
      const readbackApproved = publicSellerProgramApproved(refreshed?.partnerStatus ?? body.partner_status);
      if (expectedApproved && !readbackApproved) {
        setNotice(labels.decisionSavedStatusMismatch);
        return;
      }
      if (refreshed?.partnerStatus && refreshed.partnerStatus !== status && !(status === "approved" && readbackApproved)) {
        setNotice(labels.decisionSavedStatusMismatch);
        return;
      }
      setNotice(labels.decisionSaved);
    } catch {
      setNotice(labels.decisionFailed);
    } finally {
      setBusy(false);
    }
  }

  function requestAction(action: PendingAction) {
    if (publicSellerDecideRequiresReason(action.status) && reason.trim().length < 3) {
      setNotice(labels.reasonRequired);
      return;
    }
    setPending(action);
  }

  if (phase === "loading") {
    return <AipifyLoader centered size="sm" />;
  }
  if (phase === "forbidden" || phase === "error" || phase === "missing") {
    return (
      <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-4">
        <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
          {phase === "forbidden" ? labels.forbiddenTitle : labels.errorTitle}
        </p>
        <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
          {phase === "forbidden" ? labels.forbiddenBody : labels.errorBody}
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-3 inline-flex h-9 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-semibold"
        >
          {labels.retry}
        </button>
      </div>
    );
  }
  if (!detail) return null;

  const phone = [detail.phoneCountryCode, detail.phoneNumber].filter(Boolean).join(" ") || null;
  const salesOpen =
    detail.salesRightsOpen === true ||
    (detail.salesRightsOpen == null &&
      publicSellerSalesRightsGranted(detail.partnerStatus, detail.certificationStatus));
  const canReview = publicSellerApplicationNeedsReview(detail.partnerStatus);
  const approved = (detail.partnerStatus ?? "") === "approved" || (detail.partnerStatus ?? "") === "active";
  const suspended = (detail.partnerStatus ?? "") === "suspended";
  const registryBlocksApproval = publicSellerRegistryBlocksApproval(
    detail.customerStatus,
    detail.customerMarkedRemoved,
  );
  const missing = labels.notProvided;
  const registryStatusLabel =
    detail.customerStatus === "cancelled"
      ? labels.registryStatusCancelled
      : detail.customerStatus === "archived"
        ? labels.registryStatusArchived
        : detail.customerStatus === "suspended"
          ? labels.registryStatusSuspended
          : detail.customerStatus === "active"
            ? labels.registryStatusActive
            : detail.customerStatus
              ? labels.notReported
              : missing;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/platform/sellers"
          className="inline-flex text-sm font-semibold text-[color:var(--aipify-companion-purple)] hover:underline"
        >
          ← {labels.backToApplications}
        </Link>
        <h1 className="mt-3 text-2xl font-semibold text-[color:var(--aipify-text-primary)]">{labels.detailTitle}</h1>
        <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{labels.detailSubtitle}</p>
      </div>

      {registryBlocksApproval ? (
        <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-4">
          <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
            {detail.customerStatus === "cancelled" || detail.customerMarkedRemoved
              ? labels.registryCancelled
              : labels.registryUnavailable}
          </p>
        </div>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-2">
        <Card title={labels.sectionApplicant}>
          <Field label={labels.colApplicant} value={detail.fullName ?? labels.unnamedApplicant} />
          <Field label={labels.labelEmail} value={detail.email ?? missing} />
          <Field
            label={labels.labelEmailVerified}
            value={
              detail.emailVerified === true
                ? labels.labelEmailVerified
                : detail.emailVerified === false
                  ? labels.labelEmailUnverified
                  : labels.notReported
            }
          />
          <Field label={labels.labelPhone} value={phone ?? missing} />
          <Field label={labels.colCountry} value={detail.country ?? missing} />
        </Card>
        <Card title={labels.sectionCompany}>
          <p className="text-xs font-medium text-[color:var(--aipify-text-secondary)]">{labels.applicantProvided}</p>
          <Field label={labels.colCompany} value={detail.companyName ?? missing} />
          <Field
            label={labels.labelRegistrationNumber}
            value={detail.businessRegistrationNumber ?? missing}
          />
          <Field label={labels.labelAddress} value={detail.address ?? missing} />
        </Card>
        <Card title={labels.sectionApplication}>
          <Field label={labels.labelSalesBackground} value={detail.salesBackground ?? missing} />
          <Field
            label={labels.labelGender}
            value={
              detail.gender === "female"
                ? labels.genderFemale
                : detail.gender === "male"
                  ? labels.genderMale
                  : detail.gender === "other"
                    ? labels.genderOther
                    : detail.gender === "prefer_not_to_say"
                      ? labels.genderPreferNot
                      : missing
            }
          />
          <Field label={labels.labelApplicationRef} value={detail.applicationReference} />
          <Field
            label={labels.labelCustomerNumber}
            value={detail.customerNumber ?? missing}
          />
          <Field label={labels.colSubmitted} value={formatPlatformDateTimeShort(detail.createdAt, dateOptions)} />
          <Field label={labels.labelSignupSource} value={detail.signupSource ?? missing} />
          <div className="mt-3">
            <AipifyStatusBadge
              kind={publicSellerPartnerStatusKind(detail.partnerStatus)}
              label={labelPublicSellerPartnerStatus(labels, detail.partnerStatus)}
            />
          </div>
          {detail.lastDecisionAt ? (
            <Field
              label={labels.labelLastDecision}
              value={`${labelPublicSellerPartnerStatus(labels, detail.lastDecisionStatus)} · ${formatPlatformDateTimeShort(detail.lastDecisionAt, dateOptions)}`}
            />
          ) : null}
        </Card>
        <Card title={labels.sectionSeller}>
          <AipifyStatusBadge
            kind={publicSellerCertificationComplete(detail.certificationStatus) ? "verified" : "waiting"}
            label={labelPublicSellerCertificationStatus(labels, detail.certificationStatus)}
          />
          <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">
            {salesOpen ? labels.salesRightsOpen : labels.salesRightsClosed}
          </p>
          <Field label={labels.labelRegistryStatus} value={registryStatusLabel} />
        </Card>
      </section>

      <section className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-6 shadow-sm">
        <label className="block text-sm font-semibold text-[color:var(--aipify-text-primary)]" htmlFor="seller-decision-reason">
          {labels.reasonLabel}
        </label>
        <textarea
          id="seller-decision-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={labels.reasonPlaceholder}
          className="mt-2 min-h-24 w-full rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2 text-sm"
        />
        <div className="mt-4 flex flex-wrap gap-2">
          {canReview ? (
            <>
              {registryBlocksApproval ? (
                <p className="w-full text-sm text-[color:var(--aipify-text-secondary)]">{labels.approveBlockedRegistry}</p>
              ) : (
                <ActionButton
                  label={labels.approve}
                  onClick={() =>
                    requestAction({
                      status: "approved",
                      title: labels.confirmApproveTitle,
                      body: labels.confirmApproveBody,
                    })
                  }
                />
              )}
              <ActionButton
                label={labels.requestInfo}
                onClick={() =>
                  requestAction({
                    status: "needs_information",
                    title: labels.confirmInfoTitle,
                    body: labels.confirmInfoBody,
                  })
                }
              />
              <ActionButton
                label={labels.reject}
                danger
                onClick={() =>
                  requestAction({
                    status: "rejected",
                    title: labels.confirmRejectTitle,
                    body: labels.confirmRejectBody,
                    danger: true,
                  })
                }
              />
            </>
          ) : null}
          {approved ? (
            <ActionButton
              label={labels.suspend}
              danger
              onClick={() =>
                requestAction({
                  status: "suspended",
                  title: labels.confirmSuspendTitle,
                  body: labels.confirmSuspendBody,
                  danger: true,
                })
              }
            />
          ) : null}
          {suspended ? (
            registryBlocksApproval ? (
              <p className="w-full text-sm text-[color:var(--aipify-text-secondary)]">{labels.approveBlockedRegistry}</p>
            ) : (
              <ActionButton
                label={labels.reactivate}
                onClick={() =>
                  requestAction({
                    status: "approved",
                    title: labels.confirmReactivateTitle,
                    body: labels.confirmReactivateBody,
                  })
                }
              />
            )
          ) : null}
        </div>
        {notice ? <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">{notice}</p> : null}
      </section>

      <ConfirmActionDialog
        open={pending !== null}
        title={pending?.title ?? ""}
        description={pending?.body ?? ""}
        organization={labels.recruitingOrganization}
        environment={environment}
        currentState={labelPublicSellerPartnerStatus(labels, detail?.partnerStatus ?? null)}
        expectedState={
          pending?.status === "approved" && detail?.partnerStatus === "suspended"
            ? labels.confirmReactivateExpected
            : pending?.status === "approved"
              ? labels.confirmApproveExpected
              : pending?.status === "rejected"
                ? labels.confirmRejectExpected
                : pending?.status === "needs_information"
                  ? labels.confirmInfoExpected
                  : pending?.status === "suspended"
                    ? labels.confirmSuspendExpected
                    : (pending?.body ?? "")
        }
        consequences={
          pending?.status === "approved" ? labels.confirmApproveConsequence : (pending?.body ?? "")
        }
        requiredPermissions={labels.confirmRequiredPermissionsValue}
        labels={{
          organization: labels.confirmOrganization,
          environment: labels.confirmEnvironment,
          currentState: labels.confirmCurrentState,
          expectedState: labels.confirmExpectedState,
          consequences: labels.confirmConsequences,
          requiredPermissions: labels.confirmRequiredPermissions,
          working: labels.confirmWorking,
        }}
        confirmLabel={labels.confirm}
        cancelLabel={labels.cancel}
        danger={pending?.danger === true}
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) void submitDecision(pending.status);
        }}
      />
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{title}</h2>
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--aipify-text-secondary)]">{label}</p>
      <p className="mt-1 text-sm text-[color:var(--aipify-text-primary)]">{value}</p>
    </div>
  );
}

function ActionButton({
  label,
  onClick,
  danger = false,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        danger
          ? "inline-flex h-10 items-center rounded-xl border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-700"
          : "inline-flex h-10 items-center rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 text-sm font-semibold text-white"
      }
    >
      {label}
    </button>
  );
}
