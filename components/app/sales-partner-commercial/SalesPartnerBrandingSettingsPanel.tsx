"use client";

import { useMemo, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import {
  defaultSalesPartnerWhiteLabel,
  validateSalesPartnerWhiteLabel,
} from "@/lib/sales-partner-commercial-product";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = {
  labels: SalesPartnerCommercialLabels;
};

export function SalesPartnerBrandingSettingsPanel({ labels }: Props) {
  const defaults = useMemo(() => defaultSalesPartnerWhiteLabel(), []);
  const [companyName, setCompanyName] = useState(defaults.companyName);
  const [programName, setProgramName] = useState(defaults.programName);
  const [primaryColor, setPrimaryColor] = useState(defaults.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(defaults.secondaryColor);
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [supportContact, setSupportContact] = useState("");
  const [replyToEmail, setReplyToEmail] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  async function onSave() {
    const result = validateSalesPartnerWhiteLabel({
      companyName,
      programName,
      primaryColor,
      secondaryColor,
      websiteUrl: websiteUrl || null,
      supportContact: supportContact || null,
      replyToEmail: replyToEmail || null,
      customFromAllowed: false,
      domainVerified: false,
      programLocales: ["en", "no"],
      defaultLocale: "en",
      allowRemoveVendorAttribution: false,
    });
    if (!result.ok) {
      setNotice(result.issues.join(", "));
      return;
    }
    try {
      const response = await fetch("/api/app/sales-partner/branding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.value),
      });
      const payload = (await response.json().catch(() => null)) as {
        saved?: boolean;
        error?: string;
      } | null;
      if (payload?.saved === true) {
        setNotice(labels.save);
        return;
      }
      setNotice(labels.brandingSaveBlocked);
    } catch {
      setNotice(labels.brandingSaveBlocked);
    }
  }

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{labels.brandingTitle}</h1>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.brandingSubtitle}</p>
      </header>

      <div className={`${AppLayoutClasses.card} grid gap-3 md:grid-cols-2`}>
        <label className="text-sm">
          <span className="text-[color:var(--aipify-text-secondary)]">{labels.fieldCompany}</span>
          <input
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
          />
        </label>
        <label className="text-sm">
          <span className="text-[color:var(--aipify-text-secondary)]">{labels.fieldProgram}</span>
          <input
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={programName}
            onChange={(e) => setProgramName(e.target.value)}
          />
        </label>
        <label className="text-sm">
          <span className="text-[color:var(--aipify-text-secondary)]">{labels.fieldPrimary}</span>
          <input
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={primaryColor}
            onChange={(e) => setPrimaryColor(e.target.value)}
          />
        </label>
        <label className="text-sm">
          <span className="text-[color:var(--aipify-text-secondary)]">{labels.fieldSecondary}</span>
          <input
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={secondaryColor}
            onChange={(e) => setSecondaryColor(e.target.value)}
          />
        </label>
        <label className="text-sm md:col-span-2">
          <span className="text-[color:var(--aipify-text-secondary)]">{labels.fieldWebsite}</span>
          <input
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={websiteUrl}
            placeholder="https://"
            onChange={(e) => setWebsiteUrl(e.target.value)}
          />
        </label>
        <label className="text-sm">
          <span className="text-[color:var(--aipify-text-secondary)]">{labels.fieldSupport}</span>
          <input
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={supportContact}
            onChange={(e) => setSupportContact(e.target.value)}
          />
        </label>
        <label className="text-sm">
          <span className="text-[color:var(--aipify-text-secondary)]">{labels.fieldReplyTo}</span>
          <input
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={replyToEmail}
            onChange={(e) => setReplyToEmail(e.target.value)}
          />
        </label>
      </div>

      <div
        className="rounded-2xl border border-[color:var(--aipify-border)] p-5"
        style={{ background: "#fff", borderTop: `4px solid ${primaryColor}` }}
      >
        <p className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
          {programName}
        </p>
        <p className="mt-1 text-lg font-semibold">{companyName}</p>
        <ProductOfAipifyFooter module="sales_partner" contentKey="branding_preview" className="mt-4" />
      </div>

      <button
        type="button"
        onClick={onSave}
        className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-2 text-sm font-semibold text-white"
      >
        {labels.save}
      </button>
      {notice ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
