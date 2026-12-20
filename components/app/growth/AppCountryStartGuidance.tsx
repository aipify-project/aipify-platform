"use client";

import { Building2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  ESTABLISHMENT_COUNTRY_CODES,
  establishmentCountryLabel,
} from "@/lib/app/company-guidance/countries";
import {
  countryGuidanceKompisQuery,
  resolveCountryGuidance,
  type CountryGuidance,
} from "@/lib/app-growth/country-guidance";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";

export type AppCountryStartGuidanceLabels = {
  title: string;
  body: string;
  askKompis: string;
  fallback: string;
  sourceChecked: string;
  missingCountry: string;
  chooseCountry: string;
  countryLabel: string;
  saveCountry: string;
  saved: string;
  saveFailed: string;
  legalCountryNote: string;
  disclaimer: string;
  norwayHint: string;
};

export function AppCountryStartGuidance({
  labels,
  locale,
  initialCountry,
}: {
  labels: AppCountryStartGuidanceLabels;
  locale: string;
  initialCountry?: string | null;
}) {
  const [country, setCountry] = useState(initialCountry ?? "");
  const [guidance, setGuidance] = useState<CountryGuidance>(
    resolveCountryGuidance(initialCountry ?? null),
  );
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const countryOptions = useMemo(
    () =>
      ESTABLISHMENT_COUNTRY_CODES.map((code) => ({
        code,
        label: establishmentCountryLabel(code, locale),
      })),
    [locale],
  );

  useEffect(() => {
    if (initialCountry) return;
    let cancelled = false;
    void fetch("/api/app/growth-recommendations", { cache: "no-store" })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((payload: { country?: CountryGuidance } | null) => {
        if (cancelled || !payload?.country) return;
        setGuidance(payload.country);
        if (payload.country.country) setCountry(payload.country.country);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [initialCountry]);

  async function saveCountry() {
    setSaving(true);
    setStatus(null);
    try {
      const response = await fetch("/api/app/company-guidance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ country }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        establishmentCountry?: string | null;
      };
      if (!response.ok || !payload.ok || !payload.establishmentCountry) {
        setStatus(labels.saveFailed);
        return;
      }
      setCountry(payload.establishmentCountry);
      setGuidance(resolveCountryGuidance(payload.establishmentCountry));
      setStatus(labels.saved);
    } catch {
      setStatus(labels.saveFailed);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={AppLayoutClasses.card}>
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
          <Building2 aria-hidden className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-[var(--aipify-text-primary)]">{labels.title}</h2>
          <p className="mt-2 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-[var(--aipify-text-secondary)]">
            {labels.body}
          </p>
          <p className="mt-2 text-sm text-[var(--aipify-text-muted)]">{labels.legalCountryNote}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <label className="block text-sm font-medium text-[var(--aipify-text-primary)]">
              {labels.countryLabel}
              <select
                className="mt-1.5 w-full rounded-xl border border-[var(--aipify-border)] bg-white px-3 py-2.5 text-sm"
                value={country}
                onChange={(event) => setCountry(event.target.value)}
              >
                <option value="">{labels.chooseCountry}</option>
                {countryOptions.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => void saveCountry()}
              disabled={saving || !country}
              className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white disabled:opacity-60"
            >
              {labels.saveCountry}
            </button>
          </div>
          {status ? <p className="mt-2 text-sm text-[var(--aipify-text-secondary)]">{status}</p> : null}
          {!guidance.country ? (
            <p className="mt-2 text-sm text-[var(--aipify-text-muted)]">{labels.missingCountry}</p>
          ) : null}
          {guidance.country === "NO" ? (
            <p className="mt-2 text-sm text-[var(--aipify-text-secondary)]">{labels.norwayHint}</p>
          ) : null}
          {guidance.covered ? (
            <ul className="mt-3 space-y-1 text-sm">
              {guidance.sources.map((source) => (
                <li key={source.href}>
                  <a
                    href={source.href}
                    className="font-medium text-[#7C3AED] underline-offset-2 hover:underline"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {source.name}
                  </a>
                  <span className="text-[var(--aipify-text-muted)]">
                    {" "}
                    · {labels.sourceChecked.replace("{date}", source.checkedOn)}
                  </span>
                </li>
              ))}
            </ul>
          ) : guidance.country ? (
            <p className="mt-2 text-sm text-[var(--aipify-text-muted)]">{labels.fallback}</p>
          ) : null}
          <p className="mt-2 text-sm text-[var(--aipify-text-muted)]">{labels.disclaimer}</p>
          <button
            type="button"
            onClick={() => dispatchOpenKompis(countryGuidanceKompisQuery(guidance.country))}
            className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
          >
            {labels.askKompis}
          </button>
        </div>
      </div>
    </section>
  );
}
