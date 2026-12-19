"use client";

import { useState } from "react";
import { AipifyProtectedActionDialog } from "@/components/shared/AipifyProtectedActionDialog";
import {
  allowedLifecycleActions,
  type PlatformCustomerLifecycleAction,
} from "@/lib/platform-portal/customer-lifecycle-actions";
import type { PlatformCustomerLifecycleLabels } from "@/lib/platform-portal/customer-lifecycle-labels";

export function PlatformCustomerLifecycleActions({
  customerId,
  customerName,
  status,
  labels,
  onUpdated,
}: {
  customerId: string;
  customerName: string;
  status: string | null;
  labels: PlatformCustomerLifecycleLabels;
  onUpdated: () => void;
}) {
  const actions = allowedLifecycleActions(status);
  const [pending, setPending] = useState<PlatformCustomerLifecycleAction | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const consequence =
    pending === "suspend"
      ? labels.suspendConsequence
      : pending === "reactivate"
        ? labels.reactivateConsequence
        : pending === "close"
          ? labels.closeConsequence
          : pending === "archive"
            ? labels.archiveConsequence
            : pending === "restore"
              ? labels.restoreConsequence
              : "";

  async function confirm() {
    if (!pending) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/platform-portal/customers/${customerId}/lifecycle`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: pending, reason, confirmation: true }),
      });
      const payload = (await response.json().catch(() => ({}))) as { code?: string };
      if (!response.ok) {
        setError(
          payload.code === "core_gate_pending"
            ? labels.errorPending
            : payload.code === "protected_customer"
              ? labels.errorProtected
              : labels.errorGeneric,
        );
        return;
      }
      setSuccess(labels.success);
      setPending(null);
      setReason("");
      onUpdated();
    } catch {
      setError(labels.errorGeneric);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-950/40">
      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">{labels.title}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {actions.map((action) => (
          <button
            key={action}
            type="button"
            onClick={() => {
              setPending(action);
              setError(null);
              setSuccess(null);
            }}
            className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-100"
          >
            {labels[action]}
          </button>
        ))}
      </div>
      {pending ? (
        <label className="mt-3 block text-sm text-slate-700 dark:text-slate-200">
          {labels.reasonLabel}
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={labels.reasonPlaceholder}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
            rows={3}
          />
        </label>
      ) : null}
      {success ? <p className="mt-2 text-sm text-emerald-700">{success}</p> : null}
      {error ? (
        <p className="mt-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <AipifyProtectedActionDialog
        open={pending != null}
        busy={busy}
        errorMessage={error}
        onCancel={() => {
          if (!busy) setPending(null);
        }}
        onConfirm={() => {
          if (reason.trim().length < 8) {
            setError(labels.errorGeneric);
            return;
          }
          void confirm();
        }}
        request={
          pending
            ? {
                actionId: `customer_lifecycle_${pending}`,
                title: labels[pending],
                organization: customerName,
                environment: labels.title,
                currentState: status ?? labels.title,
                expectedState: labels[pending],
                consequences: consequence,
                requiredPermissions: labels.title,
                confirmLabel: labels.confirm,
                cancelLabel: labels.cancel,
                risk: pending === "close" || pending === "archive" ? "critical" : "elevated",
                iconId: pending === "close" || pending === "archive" ? "status.blocked" : "status.attention",
              }
            : null
        }
        labels={{
          organization: labels.title,
          environment: labels.title,
          currentState: labels.title,
          expectedState: labels.title,
          consequences: labels.reasonLabel,
          requiredPermissions: labels.title,
          working: labels.confirm,
        }}
      />
    </section>
  );
}
