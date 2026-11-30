"use client";

/**
 * Design Studio theme tiles — standard free; premium gated by Design Pack.
 * Applies only allowlisted accent tokens via Appearance writer. No arbitrary CSS.
 */

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  DESIGN_PACK_PRODUCT,
  DESIGN_STUDIO_THEMES,
  type DesignStudioThemeId,
  type DesignStudioThemePreset,
} from "@/lib/kompis-design-pack";
import { appearanceAccentSwatch } from "@/lib/website-kompis-appearance/accent-labels";
export type DesignStudioPanelLabels = {
  standardSection: string;
  premiumSection: string;
  selected: string;
  locked: string;
  seasonalNote: string;
  applyTheme: string;
  applying: string;
  applied: string;
  applyError: string;
  learnMore: string;
  purchaseBlocked: string;
  entitlementRequired: string;
  previewTitle: string;
  productOfAipify: string;
  themeLabels: Record<DesignStudioThemeId, string>;
};

type Props = {
  labels: DesignStudioPanelLabels;
  entitled: boolean;
  purchaseCtaAllowed: boolean;
  writerLive: boolean;
  initialWelcome: string | null;
  /** Sync tile selection to the accent currently saved in Appearance. */
  initialAccentToken?: string | null;
};

function themeIdForAccent(accentToken: string | null | undefined): DesignStudioThemeId {
  if (!accentToken) return "aipify_classic";
  const match = DESIGN_STUDIO_THEMES.find(
    (theme) => theme.tier === "standard" && theme.accentToken === accentToken,
  );
  return match?.id ?? "aipify_classic";
}

export function KompisDesignStudioPanel({
  labels,
  entitled,
  purchaseCtaAllowed,
  writerLive,
  initialWelcome,
  initialAccentToken = null,
}: Props) {
  const [selectedId, setSelectedId] = useState<DesignStudioThemeId>(() =>
    themeIdForAccent(initialAccentToken),
  );
  const [status, setStatus] = useState<"idle" | "applied" | "error">("idle");
  const [pending, startTransition] = useTransition();

  const selected = useMemo(
    () => DESIGN_STUDIO_THEMES.find((t) => t.id === selectedId) ?? DESIGN_STUDIO_THEMES[0],
    [selectedId],
  );

  const canApply = (theme: DesignStudioThemePreset) => {
    if (!writerLive) return false;
    if (theme.tier === "premium" && !entitled) return false;
    return true;
  };

  function selectTheme(theme: DesignStudioThemePreset) {
    if (theme.tier === "premium" && !entitled) return;
    setSelectedId(theme.id);
    setStatus("idle");
  }

  function applyTheme() {
    if (!canApply(selected)) return;
    startTransition(async () => {
      setStatus("idle");
      const res = await fetch("/api/app/website-kompis/appearance", {
        method: "PATCH",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          accentToken: selected.accentToken,
          welcomeMessage: initialWelcome,
          showBranding: true,
          idempotencyKey: `design-studio-${selected.id}-${Date.now()}`,
        }),
      });
      const body = (await res.json().catch(() => null)) as
        | { ok?: boolean; saved?: boolean }
        | null;
      if (!res.ok || !body?.ok || body.saved !== true) {
        setStatus("error");
        return;
      }
      setStatus("applied");
    });
  }

  function renderTile(theme: DesignStudioThemePreset) {
    const locked = theme.tier === "premium" && !entitled;
    const isSelected = selectedId === theme.id;
    return (
      <button
        key={theme.id}
        type="button"
        disabled={locked}
        onClick={() => selectTheme(theme)}
        className={`relative flex flex-col overflow-hidden rounded-xl border-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed ${
          isSelected && !locked
            ? "border-emerald-500 ring-1 ring-emerald-500/30"
            : "border-[var(--app-border)]"
        } ${locked ? "opacity-70" : "hover:border-slate-300"}`}
        aria-pressed={isSelected}
        aria-disabled={locked}
      >
        <span
          className="h-16 w-full"
          style={{
            background: `linear-gradient(135deg, ${theme.tileFrom}, ${theme.tileTo})`,
          }}
          aria-hidden
        />
        <span className="flex items-center justify-between gap-2 px-3 py-2">
          <span className="text-sm font-medium text-[var(--app-text)]">
            {labels.themeLabels[theme.id]}
          </span>
          {locked ? (
            <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-800">
              {labels.locked}
            </span>
          ) : isSelected ? (
            <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
              {labels.selected}
            </span>
          ) : null}
        </span>
        {theme.seasonal ? (
          <span className="px-3 pb-2 text-[10px] text-[var(--app-text-muted)]">
            {labels.seasonalNote}
          </span>
        ) : null}
      </button>
    );
  }

  const standard = DESIGN_STUDIO_THEMES.filter((t) => t.tier === "standard");
  const premium = DESIGN_STUDIO_THEMES.filter((t) => t.tier === "premium");

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--app-text)]">{labels.standardSection}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{standard.map(renderTile)}</div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--app-text)]">{labels.premiumSection}</h2>
        {!entitled ? (
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-sm text-[var(--app-text)]">
            <p>{labels.entitlementRequired}</p>
            <div className="mt-2 flex flex-wrap gap-3">
              <Link
                href={DESIGN_PACK_PRODUCT.learnMoreHref}
                className="font-medium text-[var(--app-primary)] hover:underline"
              >
                {labels.learnMore}
              </Link>
              {!purchaseCtaAllowed ? (
                <span className="text-[var(--app-text-muted)]">{labels.purchaseBlocked}</span>
              ) : null}
            </div>
          </div>
        ) : null}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {premium.map(renderTile)}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-4">
          <h3 className="text-sm font-semibold text-[var(--app-text)]">{labels.previewTitle}</h3>
          <div className="mt-3 overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[#F7F6F3]">
            <div className="flex items-center gap-2 border-b border-[var(--app-border)] bg-white px-3 py-2">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white"
                style={{ backgroundColor: appearanceAccentSwatch(selected.accentToken) }}
                aria-hidden
              >
                A
              </span>
              <span className="truncate text-sm font-medium text-[var(--app-text)]">
                {(initialWelcome ?? "").trim() || labels.themeLabels[selected.id]}
              </span>
            </div>
            <div className="space-y-2 px-3 py-4">
              <div
                className="max-w-[85%] rounded-2xl rounded-bl-md px-3 py-2 text-xs text-white"
                style={{ backgroundColor: appearanceAccentSwatch(selected.accentToken) }}
              >
                {(initialWelcome ?? "").trim() || labels.themeLabels[selected.id]}
              </div>
            </div>
            <p className="border-t border-[var(--app-border)] bg-white px-3 py-2 text-center text-[10px] text-[var(--app-text-muted)]">
              {labels.productOfAipify}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-stretch justify-end gap-3 sm:items-end">
          <button
            type="button"
            className="inline-flex min-h-10 w-full items-center justify-center rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white disabled:opacity-60 sm:w-auto sm:min-w-[12rem]"
            disabled={pending || !canApply(selected)}
            onClick={applyTheme}
          >
            {pending ? labels.applying : labels.applyTheme}
          </button>
          {status === "applied" ? (
            <span className="text-sm text-emerald-700" role="status">
              {labels.applied}
            </span>
          ) : null}
          {status === "error" ? (
            <span className="text-sm text-amber-800" role="alert">
              {labels.applyError}
            </span>
          ) : null}
        </div>
      </section>
    </div>
  );
}
