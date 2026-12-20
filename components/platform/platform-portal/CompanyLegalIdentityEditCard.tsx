"use client";

import { useId, useState } from "react";

export type CompanyLegalIdentityEditLabels = {
  editLegalIdentity: string;
  saveLegalIdentity: string;
  cancel: string;
  legalName: string;
  organizationNumber: string;
  reasonLabel: string;
  reasonPlaceholder: string;
  confirmLabel: string;
  previousValue: string;
  nextValue: string;
  success: string;
  errorGeneric: string;
  errorForbidden: string;
  errorConflict: string;
  errorDuplicate: string;
  errorCoreGatePending: string;
  notRegistered: string;
};

function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `pli-${crypto.randomUUID()}`;
  }
  return `pli-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CompanyLegalIdentityEditCard({
  customerId,
  initialLegalName,
  initialOrganizationNumber,
  countryCode,
  labels,
  onSaved,
}: {
  customerId: string;
  initialLegalName: string;
  initialOrganizationNumber: string;
  countryCode: string | null;
  labels: CompanyLegalIdentityEditLabels;
  onSaved: () => void;
}) {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [legalName, setLegalName] = useState(initialLegalName);
  const [organizationNumber, setOrganizationNumber] = useState(initialOrganizationNumber);
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setLegalName(initialLegalName);
          setOrganizationNumber(initialOrganizationNumber);
          setReason("");
          setConfirmed(false);
          setError(null);
          setSuccess(null);
          setOpen(true);
        }}
        className="mt-3 inline-flex items-center justify-center rounded-lg bg-violet-600 px-3 py-2 text-sm font-medium text-white hover:bg-violet-500"
      >
        {labels.editLegalIdentity}
      </button>
    );
  }

  return (
    <form
      className="mt-3 space-y-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700"
      onSubmit={(event) => {
        event.preventDefault();
        if (!confirmed || reason.trim().length < 3) return;
        setSaving(true);
        setError(null);
        void fetch(`/api/platform-portal/customers/${customerId}/legal-identity`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            legalName,
            organizationNumber,
            expectedLegalName: initialLegalName || null,
            expectedOrganizationNumber: initialOrganizationNumber || null,
            confirmation: true,
            internalReason: reason.trim(),
            idempotencyKey: newIdempotencyKey(),
            countryCode,
          }),
        })
          .then(async (response) => {
            const body = (await response.json().catch(() => null)) as { code?: string } | null;
            if (!response.ok) {
              if (body?.code === "forbidden") setError(labels.errorForbidden);
              else if (body?.code === "legal_identity_conflict") setError(labels.errorConflict);
              else if (body?.code === "duplicate_organization_number") setError(labels.errorDuplicate);
              else if (body?.code === "core_gate_pending") setError(labels.errorCoreGatePending);
              else setError(labels.errorGeneric);
              return;
            }
            setSuccess(labels.success);
            setOpen(false);
            onSaved();
          })
          .catch(() => setError(labels.errorGeneric))
          .finally(() => setSaving(false));
      }}
    >
      <label className="block text-sm" htmlFor={`${formId}-legal`}>
        <span className="font-medium text-slate-700 dark:text-slate-200">{labels.legalName}</span>
        <input
          id={`${formId}-legal`}
          value={legalName}
          onChange={(event) => setLegalName(event.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
      </label>
      <label className="block text-sm" htmlFor={`${formId}-org`}>
        <span className="font-medium text-slate-700 dark:text-slate-200">{labels.organizationNumber}</span>
        <input
          id={`${formId}-org`}
          value={organizationNumber}
          onChange={(event) => setOrganizationNumber(event.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
      </label>
      <p className="text-xs text-slate-600 dark:text-slate-300">
        {labels.previousValue}: {initialLegalName || labels.notRegistered} /{" "}
        {initialOrganizationNumber || labels.notRegistered}
        <br />
        {labels.nextValue}: {legalName || labels.notRegistered} /{" "}
        {organizationNumber || labels.notRegistered}
      </p>
      <label className="block text-sm" htmlFor={`${formId}-reason`}>
        <span className="font-medium text-slate-700 dark:text-slate-200">{labels.reasonLabel}</span>
        <input
          id={`${formId}-reason`}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={labels.reasonPlaceholder}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
      </label>
      <label className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
        />
        <span>{labels.confirmLabel}</span>
      </label>
      {error ? <p className="text-sm text-red-700 dark:text-red-300">{error}</p> : null}
      {success ? <p className="text-sm text-emerald-700 dark:text-emerald-300">{success}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={saving || !confirmed || reason.trim().length < 3}
          className="inline-flex items-center justify-center rounded-lg bg-violet-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {labels.saveLegalIdentity}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium dark:border-slate-700"
        >
          {labels.cancel}
        </button>
      </div>
    </form>
  );
}
