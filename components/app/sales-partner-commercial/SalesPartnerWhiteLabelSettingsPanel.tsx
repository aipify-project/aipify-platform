"use client";

import { useMemo, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import {
  defaultSalesPartnerWhiteLabel,
  validateSalesPartnerWhiteLabel,
} from "@/lib/sales-partner-commercial-product/white-label";

export function SalesPartnerWhiteLabelSettingsPanel({
  labels,
}: {
  labels: SalesPartnerCommercialLabels;
}) {
  const [draft, setDraft] = useState(() => defaultSalesPartnerWhiteLabel("", ""));
  const issues = useMemo(() => validateSalesPartnerWhiteLabel(draft), [draft]);

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{labels.brandingTitle}</h1>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.brandingSubtitle}</p>
      </header>

      <p
        className="rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-canvas,#F7F6F3)] px-3 py-2 text-sm"
        role="status"
      >
        {labels.brandingSaveBlocked}
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <article className={AppLayoutClasses.card}>
          <div className="grid gap-3">
            {(
              [
                ["companyName", "company"],
                ["programName", "program"],
                ["websiteUrl", "website"],
                ["supportContact", "support"],
                ["replyToEmail", "reply-to"],
                ["termsUrl", "terms"],
                ["privacyUrl", "privacy"],
              ] as const
            ).map(([key]) => (
              <label key={key} className="text-sm">
                <span className="text-[color:var(--aipify-text-secondary)]">{key}</span>
                <input
                  className="mt-1 w-full rounded-xl border px-3 py-2"
                  value={(draft[key] as string | null) ?? ""}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      [key]: e.target.value,
                    }))
                  }
                />
              </label>
            ))}
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm">
                <span className="text-[color:var(--aipify-text-secondary)]">primaryColor</span>
                <input
                  className="mt-1 w-full rounded-xl border px-3 py-2"
                  value={draft.primaryColor}
                  onChange={(e) => setDraft((p) => ({ ...p, primaryColor: e.target.value }))}
                />
              </label>
              <label className="text-sm">
                <span className="text-[color:var(--aipify-text-secondary)]">secondaryColor</span>
                <input
                  className="mt-1 w-full rounded-xl border px-3 py-2"
                  value={draft.secondaryColor}
                  onChange={(e) => setDraft((p) => ({ ...p, secondaryColor: e.target.value }))}
                />
              </label>
            </div>
            <button
              type="button"
              disabled
              className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-2 text-sm font-semibold text-white opacity-50"
            >
              Save
            </button>
            {issues.length ? (
              <ul className="text-xs text-amber-800">
                {issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            ) : null}
          </div>
        </article>

        <article className={AppLayoutClasses.card}>
          <div
            className="rounded-2xl border p-6"
            style={{ borderColor: draft.primaryColor, background: "#FFFFFF" }}
          >
            <p className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
              {draft.programName || "Program"}
            </p>
            <p className="mt-2 text-xl font-semibold" style={{ color: draft.primaryColor }}>
              {draft.companyName || "Company"}
            </p>
            <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">
              {draft.supportContact || draft.websiteUrl || "—"}
            </p>
            <div className="mt-6">
              <ProductOfAipifyFooter module="sales_partner" channel="portal" placement="footer" />
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
