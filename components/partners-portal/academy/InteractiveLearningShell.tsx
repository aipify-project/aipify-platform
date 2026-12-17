"use client";

import type { ReactNode } from "react";

/**
 * Owner-approved interactive learning chrome (V5): calm lavender header, readable width,
 * progress bar, and clear footer actions. Lives inside the APP 1560 shell — does not replace it.
 */
export function InteractiveLearningShell({
  backLabel,
  backHref,
  issuerLabel,
  title,
  modeLabel,
  progressLabel,
  progressCurrent,
  progressTotal,
  children,
  footer,
}: {
  /** When omitted with no backHref, the back row shows issuer only (nested player). */
  backLabel?: string;
  backHref?: string;
  issuerLabel: string;
  title: string;
  modeLabel: string;
  progressLabel: string;
  progressCurrent: number;
  progressTotal: number;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const pct =
    progressTotal > 0 ? Math.min(100, Math.round((progressCurrent / progressTotal) * 100)) : 0;

  return (
    <section className="mx-auto w-full max-w-[1100px] overflow-hidden rounded-2xl border border-[color:var(--aipify-border)] bg-white shadow-sm">
      <header className="space-y-3 border-b border-[color:var(--aipify-border)] bg-[#F1EAFF] px-5 py-4 sm:px-7 sm:py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {backHref && backLabel ? (
            <a
              href={backHref}
              className="text-sm font-semibold text-[#7938ED] hover:text-[#5B21B6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-focus-ring)]"
            >
              ← {backLabel}
            </a>
          ) : (
            <span className="text-xs font-semibold uppercase tracking-wide text-[#5538D3]">
              {issuerLabel}
            </span>
          )}
          {backHref && backLabel ? (
            <p className="text-xs font-semibold uppercase tracking-wide text-[#5538D3]">{issuerLabel}</p>
          ) : null}
        </div>
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[color:var(--aipify-text-primary)] sm:text-xl">
            {title}
          </h2>
          <p className="mt-1 inline-flex rounded-full border border-[#D8D0F5] bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-[#5538D3]">
            {modeLabel}
          </p>
        </div>
        <div>
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[color:var(--aipify-text-secondary)]">
            <span>{progressLabel}</span>
            <span aria-hidden>
              {progressCurrent}/{progressTotal}
            </span>
          </div>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-white/80"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={progressTotal || 1}
            aria-valuenow={progressCurrent}
            aria-label={progressLabel}
          >
            <div
              className="h-full rounded-full bg-[#7938ED] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </header>

      <div className="px-5 py-6 sm:px-7 sm:py-8">{children}</div>

      {footer ? (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--aipify-border)] bg-[#FAFAFC] px-5 py-4 sm:px-7">
          {footer}
        </footer>
      ) : null}
    </section>
  );
}
