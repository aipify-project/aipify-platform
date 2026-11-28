"use client";

/**
 * Appearance theme editor — save/reload against Core when Staging writer is live.
 * Never reports success unless API returns saved:true.
 */

import { useState, useTransition } from "react";
import {
  WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS,
  type WebsiteKompisAppearanceAccentToken,
  type WebsiteKompisAppearanceSettings,
} from "@/lib/website-kompis-appearance";

export type AppearanceEditorLabels = {
  accentLabel: string;
  welcomeLabel: string;
  brandingLabel: string;
  brandingOn: string;
  brandingOff: string;
  save: string;
  reload: string;
  saving: string;
  saved: string;
  errorGeneric: string;
  welcomePlaceholder: string;
};

type Props = {
  initial: WebsiteKompisAppearanceSettings | null;
  defaults: {
    accentToken: WebsiteKompisAppearanceAccentToken;
    welcomeMessage: string | null;
    showBranding: boolean;
  };
  labels: AppearanceEditorLabels;
};

export function WebsiteKompisAppearanceEditor({ initial, defaults, labels }: Props) {
  const [accentToken, setAccentToken] = useState<WebsiteKompisAppearanceAccentToken>(
    initial?.accentToken ?? defaults.accentToken,
  );
  const [welcomeMessage, setWelcomeMessage] = useState(initial?.welcomeMessage ?? "");
  const [showBranding, setShowBranding] = useState(
    initial?.showBranding ?? defaults.showBranding,
  );
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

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
      setShowBranding(body.settings.showBranding);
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
          showBranding,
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
      setShowBranding(body.settings.showBranding);
      setStatus("saved");
    });
  }

  return (
    <div className="space-y-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <label className="block text-sm">
          <span className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
            {labels.accentLabel}
          </span>
          <select
            className="mt-1 w-full rounded-lg border border-[var(--app-border)] bg-white px-3 py-2 text-[var(--app-text)]"
            value={accentToken}
            disabled={pending}
            onChange={(e) =>
              setAccentToken(e.target.value as WebsiteKompisAppearanceAccentToken)
            }
          >
            {WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS.map((token) => (
              <option key={token} value={token}>
                {token}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm md:col-span-2">
          <span className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
            {labels.welcomeLabel}
          </span>
          <input
            className="mt-1 w-full rounded-lg border border-[var(--app-border)] bg-white px-3 py-2 text-[var(--app-text)]"
            value={welcomeMessage}
            maxLength={160}
            disabled={pending}
            placeholder={labels.welcomePlaceholder}
            onChange={(e) => setWelcomeMessage(e.target.value)}
          />
        </label>
        <fieldset className="text-sm">
          <legend className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
            {labels.brandingLabel}
          </legend>
          <div className="mt-2 flex gap-3">
            <label className="inline-flex items-center gap-2">
              <input
                type="radio"
                name="branding"
                checked={showBranding}
                disabled={pending}
                onChange={() => setShowBranding(true)}
              />
              {labels.brandingOn}
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="radio"
                name="branding"
                checked={!showBranding}
                disabled={pending}
                onChange={() => setShowBranding(false)}
              />
              {labels.brandingOff}
            </label>
          </div>
        </fieldset>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          disabled={pending}
          onClick={save}
        >
          {pending ? labels.saving : labels.save}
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
        {status === "error" && errorText ? (
          <span className="text-sm text-amber-800" role="alert">
            {errorText}
          </span>
        ) : null}
      </div>
    </div>
  );
}
