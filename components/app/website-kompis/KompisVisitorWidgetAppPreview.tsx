"use client";

/**
 * APP-only visitor widget preview for Appearance / Design Studio.
 * Representative launcher + open panel chrome — never imports frozen public-chain embed.
 * Feature owner: CUSTOMER APP. Preview ≠ public runtime bind.
 */

import { AipifyCompanionLauncherIcon } from "@/components/branding/AipifyCompanionLauncherIcon";

export type KompisVisitorWidgetAppPreviewLabels = {
  productOfAipify: string;
  welcomeFallback: string;
  sampleVisitorQuestion: string;
  sampleReply: string;
  previewNote: string;
};

type Props = {
  accentHex: string;
  welcomeMessage: string | null | undefined;
  mode: "desktop" | "mobile";
  labels: KompisVisitorWidgetAppPreviewLabels;
  /** Compact tile preview (Design Studio theme grid). */
  compact?: boolean;
};

/**
 * Renders a non-interactive facsimile of the visitor companion panel.
 * Does not load the public widget runtime or claim visitor_bound status.
 */
export function KompisVisitorWidgetAppPreview({
  accentHex,
  welcomeMessage,
  mode,
  labels,
  compact = false,
}: Props) {
  const welcome = (welcomeMessage ?? "").trim() || labels.welcomeFallback;
  const frameClass =
    mode === "mobile"
      ? compact
        ? "max-w-[200px]"
        : "max-w-[280px]"
      : compact
        ? "w-full max-w-[320px]"
        : "w-full";

  return (
    <div className={`mx-auto ${frameClass}`} data-kompis-widget-app-preview="v1">
      <div
        className={`relative overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[#F7F6F3] shadow-sm ${
          compact ? "min-h-[220px]" : "min-h-[320px]"
        }`}
      >
        {/* Simulated page surface */}
        <div className="space-y-2 px-4 pt-4" aria-hidden>
          <div className="h-2 w-2/3 rounded bg-slate-200/70" />
          <div className="h-2 w-1/2 rounded bg-slate-200/50" />
          <div className="h-2 w-3/5 rounded bg-slate-200/40" />
        </div>

        {/* Open panel — 450×800 scale facsimile */}
        <div
          className={`absolute bottom-16 right-3 flex flex-col overflow-hidden rounded-2xl border border-[var(--app-border)] bg-white shadow-lg ${
            compact ? "h-[160px] w-[140px]" : mode === "mobile" ? "h-[240px] w-[200px]" : "h-[280px] w-[240px]"
          }`}
          role="img"
          aria-label={welcome}
        >
          <div
            className="flex items-center gap-2 px-3 py-2 text-white"
            style={{ backgroundColor: accentHex }}
          >
            <AipifyCompanionLauncherIcon size={compact ? 22 : 28} withRing={false} title="" ariaLabel="" />
            <span className={`min-w-0 truncate font-medium ${compact ? "text-[10px]" : "text-xs"}`}>
              {welcome}
            </span>
          </div>
          <div className={`flex flex-1 flex-col gap-2 overflow-hidden px-2 py-2 ${compact ? "text-[9px]" : "text-[11px]"}`}>
            <p className="rounded-xl rounded-bl-md bg-slate-100 px-2 py-1.5 text-[var(--app-text)]">
              {labels.sampleVisitorQuestion}
            </p>
            <p
              className="ml-auto max-w-[90%] rounded-xl rounded-br-md px-2 py-1.5 text-white"
              style={{ backgroundColor: accentHex }}
            >
              {labels.sampleReply}
            </p>
          </div>
          <p className="border-t border-[var(--app-border)] px-2 py-1.5 text-center text-[9px] text-[var(--app-text-muted)]">
            {labels.productOfAipify}
          </p>
        </div>

        {/* Closed launcher — 72×72 facsimile */}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          className="absolute bottom-3 right-3 inline-flex h-[52px] w-[52px] cursor-default items-center justify-center rounded-full text-white shadow-md"
          style={{ backgroundColor: accentHex }}
        >
          <AipifyCompanionLauncherIcon size={28} withRing={false} title="" ariaLabel="" />
        </button>
      </div>
      <p className="mt-2 text-center text-[10px] text-[var(--app-text-muted)]">{labels.previewNote}</p>
    </div>
  );
}
