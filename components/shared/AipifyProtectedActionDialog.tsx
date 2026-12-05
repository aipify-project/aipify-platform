"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AipifyIcon, AipifyIconTile } from "@/components/ui/aipify-icon";
import { AIPIFY_STATUS_ICONS } from "@/lib/design/icons/status-icons";
import { AipifyOverlayZIndex } from "@/lib/design/overlay-layer";
import type { ProtectedActionConfirmationRequest } from "@/lib/platform/protected-action-confirmation";

export type AipifyProtectedActionDialogProps = {
  open: boolean;
  request: ProtectedActionConfirmationRequest | null;
  busy?: boolean;
  errorMessage?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  labels: {
    organization: string;
    environment: string;
    currentState: string;
    expectedState: string;
    consequences: string;
    requiredPermissions: string;
    working: string;
  };
};

/**
 * Reusable Platform confirmation for sensitive administrative actions.
 * Backend authorization remains mandatory — this is operator clarity only.
 */
export function AipifyProtectedActionDialog({
  open,
  request,
  busy = false,
  errorMessage = null,
  onConfirm,
  onCancel,
  labels,
}: AipifyProtectedActionDialogProps) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || !request) return;
    const target = request.emergencyAccessible ? confirmRef.current : cancelRef.current;
    target?.focus();
  }, [open, request]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, open, onCancel]);

  if (!open || !request || typeof document === "undefined") return null;

  const icon = AIPIFY_STATUS_ICONS[request.iconId] ?? AIPIFY_STATUS_ICONS["status.attention"];
  const critical = request.risk === "critical";
  const elevated = request.risk === "elevated" || critical;

  return createPortal(
    <div
      className="fixed inset-0 flex items-center justify-center bg-slate-900/40 p-4"
      style={{ zIndex: AipifyOverlayZIndex.companionNested }}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`w-full max-w-lg rounded-2xl border bg-white p-6 shadow-xl ${
          critical
            ? "border-rose-200"
            : elevated
              ? "border-amber-200"
              : "border-[color:var(--aipify-border)]"
        }`}
      >
        <div className="flex items-start gap-3">
          <AipifyIconTile
            icon={icon}
            tone={critical ? "danger" : elevated ? "warning" : "accent"}
            variant="compact"
          />
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-semibold text-[color:var(--aipify-text)]">
              {request.title}
            </h2>
            <dl className="mt-4 space-y-2 text-sm">
              <Row label={labels.organization} value={request.organization} />
              <Row label={labels.environment} value={request.environment} />
              <Row label={labels.currentState} value={request.currentState} />
              <Row label={labels.expectedState} value={request.expectedState} />
              <Row label={labels.consequences} value={request.consequences} />
              <Row label={labels.requiredPermissions} value={request.requiredPermissions} />
            </dl>
            {errorMessage ? (
              <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
                {errorMessage}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-9 rounded-lg border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text)] hover:bg-slate-50 disabled:opacity-50"
          >
            {request.cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-4 text-sm font-medium text-white disabled:opacity-50 ${
              critical
                ? "bg-rose-600 hover:bg-rose-700"
                : elevated
                  ? "bg-amber-700 hover:bg-amber-800"
                  : "bg-[#7C3AED] hover:bg-[#6D28D9]"
            }`}
          >
            {busy ? (
              <>
                <AipifyIcon icon={AIPIFY_STATUS_ICONS["status.loading"]} size={16} tone="inherit" />
                <span>{labels.working}</span>
              </>
            ) : (
              request.confirmLabel
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
      <dt className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
        {label}
      </dt>
      <dd className="text-[color:var(--aipify-text-secondary)]">{value}</dd>
    </div>
  );
}
