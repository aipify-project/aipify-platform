"use client";

import { Building2 } from "lucide-react";
import { useEffect, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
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
};

export function AppCountryStartGuidance({
  labels,
  initialCountry,
}: {
  labels: AppCountryStartGuidanceLabels;
  initialCountry?: string | null;
}) {
  const [guidance, setGuidance] = useState<CountryGuidance>(
    resolveCountryGuidance(initialCountry ?? null),
  );

  useEffect(() => {
    if (initialCountry) return;
    let cancelled = false;
    void fetch("/api/app/growth-recommendations", { cache: "no-store" })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((payload: { country?: CountryGuidance } | null) => {
        if (!cancelled && payload?.country) setGuidance(payload.country);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [initialCountry]);

  return (
    <section className={AppLayoutClasses.card}>
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
          <Building2 aria-hidden className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-[var(--aipify-text-primary)]">{labels.title}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--aipify-text-secondary)]">
            {labels.body}
          </p>
          {!guidance.country ? (
            <p className="mt-2 text-sm text-[var(--aipify-text-muted)]">{labels.missingCountry}</p>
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
          ) : (
            <p className="mt-2 text-sm text-[var(--aipify-text-muted)]">{labels.fallback}</p>
          )}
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
