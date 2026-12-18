"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AipifyOverlayZIndex } from "@/lib/design/overlay-layer";

type Props = {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * In-app confirmation for merchant settings actions.
 * Replaces native browser dialogs. Overlay uses the shared stacking layer.
 */
export function SalesPartnerConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  busy = false,
  onConfirm,
  onCancel,
}: Props) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, open, onCancel]);

  if (!open || typeof document === "undefined") return null;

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
        className="w-full max-w-lg rounded-2xl border border-[color:var(--aipify-border)] bg-white p-6 shadow-xl"
      >
        <h2 id={titleId} className="text-base font-semibold text-[color:var(--aipify-text-primary)]">
          {title}
        </h2>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{body}</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-semibold text-[color:var(--aipify-text-primary)] disabled:opacity-50"
            disabled={busy}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="inline-flex min-h-10 items-center rounded-xl bg-[#7950DF] px-3 text-sm font-semibold text-white disabled:opacity-50"
            disabled={busy}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
