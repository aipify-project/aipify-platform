"use client";

import { useMemo, useState } from "react";
import { Building2 } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  ESTABLISHMENT_COUNTRY_CODES,
  establishmentCountryLabel,
} from "@/lib/app/company-guidance/countries";
import {
  companyGuidanceCoverage,
  companyGuidanceKompisQuery,
} from "@/lib/app/company-guidance/sources";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";

export type CompanyEstablishmentGuidanceLabels = {
  title: string;
  body: string;
  chooseCountry: string;
  askKompis: string;
  seePublicInfo: string;
  countryLabel: string;
  saveCountry: string;
  saved: string;
  saveFailed: string;
  noCountry: string;
  fallback: string;
  norwayHint: string;
  coveredHint: string;
  sourceChecked: string;
  disclaimer: string;
  legalCountryNote: string;
  hasCompany: string;
};

export function CompanyEstablishmentGuidance({
  labels,
  locale,
  initialCountry,
  hasRegisteredCompany,
}: {
  labels: CompanyEstablishmentGuidanceLabels;
  locale: string;
  initialCountry: string | null;
  hasRegisteredCompany: boolean;
}) {
  const [country, setCountry] = useState(initialCountry ?? "");
  const [savedCountry, setSavedCountry] = useState(initialCountry);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const coverage = useMemo(() => companyGuidanceCoverage(savedCountry), [savedCountry]);

  async function saveCountry() {
    setSaving(true);
    setStatus(null);
    try {
      const response = await fetch("/api/app/company-guidance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ country }),
      });
      const payload = (await response.json()) as { ok?: boolean; establishmentCountry?: string | null };
      if (!response.ok || !payload.ok || !payload.establishmentCountry) {
        setStatus(labels.saveFailed);
        return;
      }
      setSavedCountry(payload.establishmentCountry);
      setCountry(payload.establishmentCountry);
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
          <h2 className="text-lg font-semibold text-[var(--aipify-text-primary)]">{labels.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--aipify-text-secondary)]">{labels.body}</p>
          {hasRegisteredCompany ? (
            <p className="mt-2 text-sm text-[var(--aipify-text-muted)]">{labels.hasCompany}</p>
          ) : null}
          <p className="mt-2 text-sm text-[var(--aipify-text-muted)]">{labels.legalCountryNote}</p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <label className="block text-sm font-medium text-[var(--aipify-text-primary)]">
          {labels.countryLabel}
          <select
            className="mt-1.5 w-full rounded-xl border border-[var(--aipify-border)] bg-white px-3 py-2.5 text-sm"
            value={country}
            onChange={(event) => setCountry(event.target.value)}
          >
            <option value="">{labels.chooseCountry}</option>
            {ESTABLISHMENT_COUNTRY_CODES.map((code) => (
              <option key={code} value={code}>
                {establishmentCountryLabel(code, locale)}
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

      <div className="mt-4 space-y-2 text-sm text-[var(--aipify-text-secondary)]">
        {!savedCountry ? <p>{labels.noCountry}</p> : null}
        {savedCountry === "NO" ? <p>{labels.norwayHint}</p> : null}
        {savedCountry && savedCountry !== "NO" && coverage.covered ? <p>{labels.coveredHint}</p> : null}
        {savedCountry && !coverage.covered ? <p>{labels.fallback}</p> : null}
        {coverage.sources.length > 0 ? (
          <ul className="space-y-1">
            {coverage.sources.map((source) => (
              <li key={source.href}>
                <a
                  href={source.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#7C3AED] underline-offset-2 hover:underline"
                >
                  {labels.seePublicInfo}: {source.name}
                </a>
                <span className="text-[var(--aipify-text-muted)]">
                  {" "}
                  · {source.jurisdiction} · {labels.sourceChecked.replace("{date}", source.lastChecked)}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="text-[var(--aipify-text-muted)]">{labels.disclaimer}</p>
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={() =>
            dispatchOpenKompis(
              companyGuidanceKompisQuery({
                country: savedCountry,
                locale,
                companionName: locale === "no" || locale === "sv" || locale === "da" ? "Kompis" : "Buddy",
              }),
            )
          }
          className="inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
        >
          {labels.askKompis}
        </button>
      </div>
    </section>
  );
}
