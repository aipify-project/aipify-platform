"use client";

/**
 * APP-only visitor widget preview for Appearance / Design Studio.
 * Representative launcher + open panel chrome — never imports frozen public-chain embed.
 * Feature owner: CUSTOMER APP. Preview ≠ public runtime bind.
 * Uses shared theme_core_v1 CSS projection (Agent 1/2 handoff).
 */

import type { CSSProperties } from "react";
import { AipifyCompanionLauncherIcon } from "@/components/branding/AipifyCompanionLauncherIcon";
import { projectAppearancePreviewToCss } from "@/lib/kompis-design-pack";

export type KompisVisitorWidgetAppPreviewLabels = {
  productOfAipify: string;
  welcomeFallback: string;
  sampleVisitorQuestion: string;
  sampleReply: string;
  previewNote: string;
};

type Props = {
  /** @deprecated Prefer themeId — accentHex retained for legacy callers. */
  accentHex?: string;
  themeId?: string | null;
  accentToken?: string | null;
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
  themeId = null,
  accentToken = null,
  welcomeMessage,
  mode,
  labels,
  compact = false,
}: Props) {
  const themeCss = projectAppearancePreviewToCss({ themeId, accentToken });
  const accent = accentHex ?? themeCss.cssVars["--kompis-theme-accent"];
  const welcome = (welcomeMessage ?? "").trim() || labels.welcomeFallback;
  const frameClass =
    mode === "mobile"
      ? compact
        ? "max-w-[200px]"
        : "max-w-[280px]"
      : compact
        ? "w-full max-w-[320px]"
        : "w-full";

  const panelChrome = {
    ...themeCss.panelStyle,
    // Outer facsimile keeps warm page chrome; inner panel uses theme surface.
  };

  return (
    <div
      className={`mx-auto ${frameClass}`}
      data-kompis-widget-app-preview="v1"
      data-kompis-theme-id={themeCss.themeId}
      style={themeCss.cssVars as CSSProperties}
    >
      <div
        className={`relative overflow-hidden rounded-2xl border border-[var(--app-border)] shadow-sm ${
          compact ? "min-h-[260px]" : "min-h-[380px]"
        }`}
        style={{ backgroundColor: "#F7F6F3" }}
      >
        {/* Simulated page surface */}
        <div className="space-y-2 px-4 pt-4" aria-hidden>
          <div className="h-2 w-2/3 rounded bg-slate-200/70" />
          <div className="h-2 w-1/2 rounded bg-slate-200/50" />
          <div className="h-2 w-3/5 rounded bg-slate-200/40" />
        </div>

        {/* Open panel — 450×800 scale facsimile */}
        <div
          className={`absolute bottom-16 right-3 flex flex-col overflow-hidden border border-[var(--app-border)] shadow-lg ${
            compact ? "h-[160px] w-[140px]" : mode === "mobile" ? "h-[240px] w-[200px]" : "h-[280px] w-[240px]"
          }`}
          role="img"
          aria-label={welcome}
          style={panelChrome}
        >
          <div
            className="flex items-center gap-2 px-3 py-2 text-white"
            style={themeCss.headerStyle}
          >
            <AipifyCompanionLauncherIcon size={compact ? 22 : 28} withRing={false} title="" ariaLabel="" />
            <span className={`min-w-0 truncate font-medium ${compact ? "text-[10px]" : "text-xs"}`}>
              {welcome}
            </span>
          </div>
          <div className={`flex flex-1 flex-col gap-2 overflow-hidden px-2 py-2 ${compact ? "text-[9px]" : "text-[11px]"}`}>
            <p className="rounded-bl-md px-2 py-1.5" style={themeCss.visitorBubbleStyle}>
              {labels.sampleVisitorQuestion}
            </p>
            <p className="ml-auto max-w-[90%] rounded-br-md px-2 py-1.5" style={themeCss.replyBubbleStyle}>
              {labels.sampleReply}
            </p>
            {themeCss.decorationHint !== "none" ? (
              <span className="sr-only" data-kompis-decoration={themeCss.decorationHint}>
                {themeCss.decorationHint}
              </span>
            ) : null}
          </div>
          <p
            className="border-t px-2 py-1.5 text-center text-[9px]"
            style={{
              borderColor: themeCss.textOnDark ? "rgba(248,250,252,0.16)" : "var(--app-border)",
              color: themeCss.textOnDark ? "rgba(248,250,252,0.72)" : "var(--app-text-muted)",
            }}
          >
            {labels.productOfAipify}
          </p>
        </div>

        {/* Closed launcher — 72×72 facsimile */}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          className="absolute bottom-3 right-3 inline-flex h-[52px] w-[52px] cursor-default items-center justify-center text-white shadow-md"
          style={{ ...themeCss.launcherStyle, backgroundColor: accent }}
        >
          <AipifyCompanionLauncherIcon size={28} withRing={false} title="" ariaLabel="" />
        </button>
      </div>
      <p className="mt-2 text-center text-[10px] text-[var(--app-text-muted)]">{labels.previewNote}</p>
    </div>
  );
}
