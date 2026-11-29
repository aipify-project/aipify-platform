"use client";

/**
 * Appearance theme editor — visual accent tiles, live preview, honest save/publish.
 * Product of Aipify is fixed (not removable). Never reports success without saved:true.
 * Feature owner: CUSTOMER APP. No public-chain mutation.
 */

import { useState, useTransition } from "react";
import {
  WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS,
  appearanceAccentSwatch,
  type WebsiteKompisAppearanceAccentToken,
  type WebsiteKompisAppearanceSettings,
} from "@/lib/website-kompis-appearance";

export type AppearanceEditorLabels = {
  accentLabel: string;
  welcomeLabel: string;
  brandingFixedLabel: string;
  productOfAipify: string;
  save: string;
  publish: string;
  reload: string;
  saving: string;
  publishing: string;
  saved: string;
  publishBlocked: string;
  errorGeneric: string;
  welcomePlaceholder: string;
  previewTitle: string;
  previewDesktop: string;
  previewMobile: string;
  accentLabels: Record<WebsiteKompisAppearanceAccentToken, string>;
};

type Props = {
  initial: WebsiteKompisAppearanceSettings | null;
  defaults: {
    accentToken: WebsiteKompisAppearanceAccentToken;
    welcomeMessage: string | null;
  };
  labels: AppearanceEditorLabels;
  writerLive: boolean;
  publishLive: boolean;
};

export function WebsiteKompisAppearanceEditor({
  initial,
  defaults,
  labels,
  writerLive,
  publishLive,
}: Props) {
  const [accentToken, setAccentToken] = useState<WebsiteKompisAppearanceAccentToken>(
    initial?.accentToken ?? defaults.accentToken,
  );
  const [welcomeMessage, setWelcomeMessage] = useState(
    initial?.welcomeMessage ?? defaults.welcomeMessage ?? "",
  );
  const [status, setStatus] = useState<"idle" | "saved" | "error" | "publish_blocked">("idle");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");

  const swatch = appearanceAccentSwatch(accentToken);

  function reload() {
    startTransition(async () => {
      setStatus("idle");
      setErrorText(null);
      const res = await fetch("/api/app/website-kompis/appearance", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });
      const body = (await res.json().catch(() => null)) as
        | { ok?: boolean; settings?: WebsiteKompisAppearanceSettings; code?: string }
        | null;
      if (!res.ok || !body?.ok || !body.settings) {
        setStatus("error");
        setErrorText(labels.errorGeneric);
        return;
      }
      setAccentToken(body.settings.accentToken);
      setWelcomeMessage(body.settings.welcomeMessage ?? "");
    });
  }

  function save() {
    startTransition(async () => {
      setStatus("idle");
      setErrorText(null);
      const res = await fetch("/api/app/website-kompis/appearance", {
        method: "PATCH",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          accentToken,
          welcomeMessage: welcomeMessage.trim() || null,
          // Product of Aipify is fixed — server also forces true.
          showBranding: true,
          idempotencyKey: `appearance-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        }),
      });
      const body = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            saved?: boolean;
            settings?: WebsiteKompisAppearanceSettings;
            code?: string;
          }
        | null;
      if (!res.ok || !body?.ok || body.saved !== true || !body.settings) {
        setStatus("error");
        setErrorText(labels.errorGeneric);
        return;
      }
      setAccentToken(body.settings.accentToken);
      setWelcomeMessage(body.settings.welcomeMessage ?? "");
      setStatus("saved");
    });
  }

  function publish() {
    startTransition(async () => {
      setStatus("idle");
      setErrorText(null);
      if (!publishLive) {
        setStatus("publish_blocked");
        return;
      }
      const res = await fetch("/api/app/website-kompis/appearance/publish", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          idempotencyKey: `publish-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        }),
      });
      const body = (await res.json().catch(() => null)) as
        | { ok?: boolean; saved?: boolean; code?: string }
        | null;
      if (!res.ok || !body?.ok || body.saved !== true) {
        setStatus("publish_blocked");
        return;
      }
      setStatus("saved");
    });
  }

  return (
    <div className="space-y-5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-4">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <fieldset disabled={pending || !writerLive}>
            <legend className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
              {labels.accentLabel}
            </legend>
            <div className="mt-2 grid grid-cols-3 gap-3" role="radiogroup" aria-label={labels.accentLabel}>
              {WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS.map((token) => {
                const selected = accentToken === token;
                const color = appearanceAccentSwatch(token);
                return (
                  <button
                    key={token}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={pending || !writerLive}
                    onClick={() => setAccentToken(token)}
                    className={`flex flex-col items-center gap-2 rounded-xl border-2 px-2 py-3 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-60 ${
                      selected
                        ? "border-emerald-500 bg-emerald-50/60"
                        : "border-[var(--app-border)] bg-white hover:border-slate-300"
                    }`}
                  >
                    <span
                      className="h-10 w-10 rounded-full shadow-inner ring-1 ring-black/5"
                      style={{ backgroundColor: color }}
                      aria-hidden
                    />
                    <span className="text-xs font-medium text-[var(--app-text)]">
                      {labels.accentLabels[token]}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="block text-sm">
            <span className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
              {labels.welcomeLabel}
            </span>
            <input
              className="mt-1 w-full rounded-lg border border-[var(--app-border)] bg-white px-3 py-2 text-[var(--app-text)]"
              value={welcomeMessage}
              maxLength={160}
              disabled={pending || !writerLive}
              placeholder={labels.welcomePlaceholder}
              onChange={(e) => setWelcomeMessage(e.target.value)}
            />
          </label>

          <div className="rounded-lg border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-3 py-3 text-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
              {labels.brandingFixedLabel}
            </p>
            <p className="mt-1 font-medium text-[var(--app-text)]">{labels.productOfAipify}</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--app-text)]">{labels.previewTitle}</h3>
            <div className="flex gap-1 rounded-lg border border-[var(--app-border)] p-0.5 text-xs">
              <button
                type="button"
                className={`rounded-md px-2 py-1 ${previewMode === "desktop" ? "bg-[var(--app-primary)] text-white" : "text-[var(--app-text-muted)]"}`}
                onClick={() => setPreviewMode("desktop")}
              >
                {labels.previewDesktop}
              </button>
              <button
                type="button"
                className={`rounded-md px-2 py-1 ${previewMode === "mobile" ? "bg-[var(--app-primary)] text-white" : "text-[var(--app-text-muted)]"}`}
                onClick={() => setPreviewMode("mobile")}
              >
                {labels.previewMobile}
              </button>
            </div>
          </div>
          <div
            className={`mx-auto overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[#F7F6F3] shadow-sm ${
              previewMode === "mobile" ? "max-w-[280px]" : "w-full"
            }`}
            aria-live="polite"
          >
            <div className="flex items-center gap-2 border-b border-[var(--app-border)] bg-white px-3 py-2">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white"
                style={{ backgroundColor: swatch }}
              >
                A
              </span>
              <span className="text-sm font-medium text-[var(--app-text)] truncate">
                {welcomeMessage.trim() || labels.welcomePlaceholder}
              </span>
            </div>
            <div className="space-y-2 px-3 py-4">
              <div className="h-2 w-3/4 rounded bg-slate-200/80" />
              <div className="h-2 w-1/2 rounded bg-slate-200/60" />
              <div
                className="mt-3 max-w-[85%] rounded-2xl rounded-bl-md px-3 py-2 text-xs text-white"
                style={{ backgroundColor: swatch }}
              >
                {welcomeMessage.trim() || "…"}
              </div>
            </div>
            <p className="border-t border-[var(--app-border)] bg-white px-3 py-2 text-center text-[10px] text-[var(--app-text-muted)]">
              {labels.productOfAipify}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          disabled={pending || !writerLive}
          onClick={save}
        >
          {pending ? labels.saving : labels.save}
        </button>
        <button
          type="button"
          className="rounded-lg border border-[var(--app-border)] px-4 py-2 text-sm font-medium text-[var(--app-text)] disabled:opacity-60"
          disabled={pending || !writerLive || !publishLive}
          onClick={publish}
        >
          {pending ? labels.publishing : labels.publish}
        </button>
        <button
          type="button"
          className="rounded-lg border border-[var(--app-border)] px-4 py-2 text-sm font-medium text-[var(--app-text)] disabled:opacity-60"
          disabled={pending}
          onClick={reload}
        >
          {labels.reload}
        </button>
        {status === "saved" ? (
          <span className="text-sm text-emerald-700" role="status">
            {labels.saved}
          </span>
        ) : null}
        {status === "publish_blocked" ? (
          <span className="text-sm text-amber-800" role="status">
            {labels.publishBlocked}
          </span>
        ) : null}
        {status === "error" && errorText ? (
          <span className="text-sm text-amber-800" role="alert">
            {errorText}
          </span>
        ) : null}
      </div>
    </div>
  );
}
