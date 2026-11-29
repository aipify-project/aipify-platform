"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  AppLanguageSelector,
  coerceClientAppLocale,
  type AppLanguageSelectorLabels,
} from "@/components/app/AppLanguageSelector";
import type { AppLocale } from "@/lib/i18n/app-locales";
import { COMMON_TIMEZONES, getBrowserTimezone } from "@/lib/core/greeting";
import { QUIET_HOURS_MODES, type QuietHoursMode } from "@/lib/presence/quiet-hours";
import type { PresenceNotificationLevel } from "@/lib/presence/notifications";
import { createClient } from "@/lib/supabase/client";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  SETTINGS_CATEGORY_ICONS,
  type SettingsCategoryIconId,
} from "@/lib/app/settings/settings-category-icons";
import type { OperativeSettingsCategoryId } from "@/lib/app/settings/operative-settings";
import {
  Building2,
  ChevronRight,
  CreditCard,
  Lock,
  Plug,
  Shield,
  Sparkles,
} from "lucide-react";

type SettingsCategory = {
  id: string;
  title: string;
  description: string;
  links: Array<{ href: string; label: string }>;
};

type CustomerSettingsCenterPanelProps = {
  labels: {
    title: string;
    subtitle: string;
    homeBreadcrumb: string;
    sections: {
      notifications: string;
      quietHours: string;
      timezone: string;
      language: string;
    };
    timezoneHint: string;
    languageHint: string;
    quietModes: Record<QuietHoursMode, string>;
    levels: Record<PresenceNotificationLevel, string>;
    save: string;
    saved: string;
    categories: SettingsCategory[];
    loadFailed: string;
    saveError: string;
  };
  currentLocale: AppLocale;
  languageSelectorLabels: AppLanguageSelectorLabels;
};

const ICON_MAP: Record<SettingsCategoryIconId, ReactNode> = {
  profile: <Building2 className="h-5 w-5" aria-hidden />,
  security: <Shield className="h-5 w-5" aria-hidden />,
  billing: <CreditCard className="h-5 w-5" aria-hidden />,
  integrations: <Plug className="h-5 w-5" aria-hidden />,
  privacy: <Lock className="h-5 w-5" aria-hidden />,
  developer: <Sparkles className="h-5 w-5" aria-hidden />,
};

function categoryIcon(id: string): ReactNode {
  const key = SETTINGS_CATEGORY_ICONS[id as OperativeSettingsCategoryId];
  return ICON_MAP[key ?? "profile"];
}

/** Prefer IANA zone for storage; show a short human-friendly label. */
function timezoneDisplayName(tz: string, locale: string): string {
  try {
    const parts = new Intl.DateTimeFormat(locale, {
      timeZone: tz,
      timeZoneName: "longGeneric",
    }).formatToParts(new Date());
    const name = parts.find((p) => p.type === "timeZoneName")?.value;
    return name ? `${name} (${tz.replace(/_/g, " ")})` : tz.replace(/_/g, " ");
  } catch {
    return tz.replace(/_/g, " ");
  }
}

export function CustomerSettingsCenterPanel({
  labels,
  currentLocale,
  languageSelectorLabels,
}: CustomerSettingsCenterPanelProps) {
  const [quietMode, setQuietMode] = useState<QuietHoursMode>("standard");
  const [timezone, setTimezone] = useState("UTC");
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    const res = await fetch("/api/presence/preferences");
    if (res.ok) {
      const data = await res.json();
      const prefs = data.preferences as Record<string, unknown> | undefined;
      setQuietMode((prefs?.quiet_hours_mode as QuietHoursMode) ?? "standard");
      setTimezone(String(prefs?.timezone ?? getBrowserTimezone()));
    } else {
      setLoadError("load_failed");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function savePreferences() {
    setSaveError(null);
    const res = await fetch("/api/presence/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quiet_hours_mode: quietMode, timezone }),
    });
    if (!res.ok) {
      setSaveError("save_failed");
      return;
    }

    const supabase = createClient();
    const { error: timezoneError } = await supabase.rpc("update_user_timezone", {
      p_timezone: timezone,
    });
    if (timezoneError) {
      setSaveError("save_failed");
      return;
    }

    await load();
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className={`${AppLayoutClasses.page} space-y-10`}>
      <header className="max-w-3xl">
        <p className="text-sm font-medium text-aipify-text-secondary">
          <Link href="/app" className="hover:text-violet-700">
            {labels.homeBreadcrumb}
          </Link>
          <span className="mx-1.5 text-aipify-border">/</span>
          <span>{labels.title}</span>
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-aipify-text">{labels.title}</h1>
        <p className="mt-2 text-base leading-relaxed text-aipify-text-secondary">{labels.subtitle}</p>
        {loadError ? (
          <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
            {labels.loadFailed}
          </p>
        ) : null}
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {labels.categories.map((category) => {
          const primary = category.links[0];
          if (!primary) return null;
          const secondaryLinks = category.links.slice(1);
          return (
            <div
              key={category.id}
              className="flex flex-col rounded-2xl border border-aipify-border bg-white p-5 shadow-sm"
            >
              <Link
                href={primary.href}
                className="group flex items-start gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-100">
                  {categoryIcon(category.id)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-base font-semibold text-aipify-text group-hover:text-violet-800">
                      {category.title}
                    </span>
                    <ChevronRight
                      className="mt-0.5 h-5 w-5 shrink-0 text-slate-300 transition group-hover:text-violet-600"
                      aria-hidden
                    />
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-aipify-text-secondary">
                    {category.description}
                  </span>
                  <span className="mt-2 block text-sm font-medium text-violet-700 group-hover:underline">
                    {primary.label}
                  </span>
                </span>
              </Link>
              {secondaryLinks.length > 0 ? (
                <ul className="mt-4 space-y-2 border-t border-aipify-border pt-3">
                  {secondaryLinks.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="inline-flex min-h-10 items-center text-sm font-medium text-violet-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          );
        })}
      </div>

      <section className="rounded-2xl border border-aipify-border bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-aipify-text">{labels.sections.language}</h2>
        <p className="mt-1 text-sm text-aipify-text-secondary">{labels.languageHint}</p>
        <div className="mt-4">
          <AppLanguageSelector
            currentLocale={coerceClientAppLocale(currentLocale)}
            labels={languageSelectorLabels}
            variant="settings"
          />
        </div>
      </section>

      <section className="rounded-2xl border border-aipify-border bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-aipify-text">{labels.sections.timezone}</h2>
        <p className="mt-1 text-sm text-aipify-text-secondary">{labels.timezoneHint}</p>
        <select
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          className="mt-4 w-full max-w-md rounded-xl border border-aipify-border bg-white px-4 py-3 text-sm"
        >
          {COMMON_TIMEZONES.map((tz) => (
            <option key={tz} value={tz}>
              {timezoneDisplayName(tz, currentLocale)}
            </option>
          ))}
        </select>
      </section>

      <section className="rounded-2xl border border-aipify-border bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-aipify-text">{labels.sections.quietHours}</h2>
        <select
          value={quietMode}
          onChange={(e) => setQuietMode(e.target.value as QuietHoursMode)}
          className="mt-4 w-full max-w-md rounded-xl border border-aipify-border bg-white px-4 py-3 text-sm"
        >
          {QUIET_HOURS_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {labels.quietModes[mode]}
            </option>
          ))}
        </select>
        {saveError ? (
          <p className="mt-3 text-sm text-rose-700" role="alert">
            {labels.saveError}
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => void savePreferences()}
          className="mt-4 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
        >
          {saved ? labels.saved : labels.save}
        </button>
      </section>
    </div>
  );
}
