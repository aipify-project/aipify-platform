"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { getCustomerActiveLocaleDefinitions } from "@/lib/i18n/customer-active-locale-registry";
import { fetchClientActiveLocales } from "@/lib/global-language-center/fetch-active-locales-client";
import {
  defaultSalesPartnerWhiteLabel,
  validateSalesPartnerWhiteLabel,
} from "@/lib/sales-partner-commercial-product/white-label";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { AipifyLoader } from "@/components/ui/aipify-loader";

function bootstrapProgramLocales(): string[] {
  return getCustomerActiveLocaleDefinitions().map((def) => def.locale);
}

type Props = {
  labels: SalesPartnerCommercialLabels;
};

export function SalesPartnerBrandingSettingsPanel({ labels }: Props) {
  const defaults = useMemo(() => defaultSalesPartnerWhiteLabel(), []);
  const [loading, setLoading] = useState(true);
  const [companyName, setCompanyName] = useState(defaults.companyName);
  const [programName, setProgramName] = useState(defaults.programName);
  const [primaryColor, setPrimaryColor] = useState(defaults.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(defaults.secondaryColor);
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [supportContact, setSupportContact] = useState("");
  const [replyToEmail, setReplyToEmail] = useState("");
  const [termsUrl, setTermsUrl] = useState("");
  const [privacyUrl, setPrivacyUrl] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [persisted, setPersisted] = useState(false);
  const [writesActivated, setWritesActivated] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [saving, setSaving] = useState(false);
  const [programLocales, setProgramLocales] = useState<string[]>(() => bootstrapProgramLocales());
  const [defaultLocale, setDefaultLocale] = useState(defaults.defaultLocale);
  const persistedLocalesRef = useRef(false);

  async function loadBranding(opts?: { keepSavedNotice?: boolean }) {
    setLoading(true);
    try {
      const res = await fetch("/api/app/sales-partner/branding", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as {
        branding?: {
          companyName?: string;
          programName?: string;
          primaryColor?: string;
          secondaryColor?: string;
          websiteUrl?: string | null;
          supportContact?: string | null;
          replyToEmail?: string | null;
          termsUrl?: string | null;
          privacyUrl?: string | null;
          programLocales?: string[];
          defaultLocale?: string;
        };
        persisted?: boolean;
        writesActivated?: boolean;
        notice?: string;
      } | null;
      if (!data?.branding) {
        setNotice(labels.retry);
        return;
      }
      setCompanyName(data.branding.companyName ?? defaults.companyName);
      setProgramName(data.branding.programName ?? defaults.programName);
      setPrimaryColor(data.branding.primaryColor ?? defaults.primaryColor);
      setSecondaryColor(data.branding.secondaryColor ?? defaults.secondaryColor);
      setWebsiteUrl(data.branding.websiteUrl ?? "");
      setSupportContact(data.branding.supportContact ?? "");
      setReplyToEmail(data.branding.replyToEmail ?? "");
      setTermsUrl(data.branding.termsUrl ?? "");
      setPrivacyUrl(data.branding.privacyUrl ?? "");
      const loadedLocales = Array.isArray(data.branding.programLocales)
        ? data.branding.programLocales.map((value) => value.trim()).filter(Boolean)
        : [];
      persistedLocalesRef.current = data.persisted === true && loadedLocales.length > 0;
      if (persistedLocalesRef.current) setProgramLocales(loadedLocales);
      if (data.branding.defaultLocale?.trim()) {
        setDefaultLocale(data.branding.defaultLocale.trim());
      }
      setPersisted(data.persisted === true);
      setWritesActivated(data.writesActivated === true);
      if (data.writesActivated === false || data.notice === "branding_writer_not_activated") {
        setNotice(labels.brandingSaveBlocked);
        setSavedFlash(false);
      } else if (opts?.keepSavedNotice) {
        setNotice(labels.brandingPersisted);
        setSavedFlash(true);
      } else {
        setNotice(null);
        setSavedFlash(false);
      }
    } catch {
      setNotice(labels.retry);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadBranding();
    // Initial load only — reload is explicit via button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchClientActiveLocales().then((locales) => {
      if (cancelled || !locales) return;
      if (!persistedLocalesRef.current) {
        setProgramLocales(locales.map((row) => row.id));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSave() {
    if (saving || !writesActivated) return;
    const result = validateSalesPartnerWhiteLabel({
      companyName,
      programName,
      primaryColor,
      secondaryColor,
      websiteUrl: websiteUrl || null,
      supportContact: supportContact || null,
      replyToEmail: replyToEmail || null,
      termsUrl: termsUrl || null,
      privacyUrl: privacyUrl || null,
      customFromAllowed: false,
      domainVerified: false,
      programLocales,
      defaultLocale: programLocales.includes(defaultLocale)
        ? defaultLocale
        : programLocales[0] ?? defaultLocale,
      allowRemoveVendorAttribution: false,
    });
    if (!result.ok) {
      setNotice(
        result.issues
          .map((issue) => labels.brandingIssues[issue] ?? labels.brandingSaveBlocked)
          .join(" "),
      );
      return;
    }

    setSaving(true);
    setSavedFlash(false);
    try {
      const res = await fetch("/api/app/sales-partner/branding", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.value),
      });
      const data = (await res.json().catch(() => null)) as {
        saved?: boolean;
        persisted?: boolean;
        error?: string;
      } | null;

      if (data?.saved === true && data?.persisted === true) {
        setPersisted(true);
        // Re-read authoritative Core snapshot after save — never trust client body alone.
        await loadBranding({ keepSavedNotice: true });
        return;
      }
      setPersisted(false);
      setSavedFlash(false);
      const reason = data?.error?.trim() ?? "";
      if (!writesActivated || reason === "branding_writer_not_activated") {
        setNotice(labels.brandingSaveBlocked);
        return;
      }
      const mapped = labels.brandingIssues[reason as keyof typeof labels.brandingIssues];
      // Never collapse unknown Core reasons into "not available" — that hid live RPC failures.
      setNotice(mapped ?? (reason ? `${labels.retry} (${reason})` : labels.retry));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  return (
    <div className={AppLayoutClasses.sectionGap}>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{labels.brandingTitle}</h1>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.brandingSubtitle}</p>
        <p className="text-xs text-[color:var(--aipify-text-muted)]" role="status">
          {persisted ? labels.brandingPersisted : labels.brandingNotPersisted}
        </p>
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
          <div className="mt-1 flex gap-2">
            <input
              type="color"
              aria-label={labels.fieldPrimary}
              className="h-10 w-12 cursor-pointer rounded-lg border bg-white p-1"
              value={/^#[0-9A-Fa-f]{6}$/.test(primaryColor) ? primaryColor : "#7C3AED"}
              onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
            />
            <input
              className="w-full rounded-xl border px-3 py-2 font-mono text-sm"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        </label>
        <label className="text-sm">
          <span className="text-[color:var(--aipify-text-secondary)]">{labels.fieldSecondary}</span>
          <div className="mt-1 flex gap-2">
            <input
              type="color"
              aria-label={labels.fieldSecondary}
              className="h-10 w-12 cursor-pointer rounded-lg border bg-white p-1"
              value={/^#[0-9A-Fa-f]{6}$/.test(secondaryColor) ? secondaryColor : "#6366F1"}
              onChange={(e) => setSecondaryColor(e.target.value.toUpperCase())}
            />
            <input
              className="w-full rounded-xl border px-3 py-2 font-mono text-sm"
              value={secondaryColor}
              onChange={(e) => setSecondaryColor(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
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
        <label className="text-sm">
          <span className="text-[color:var(--aipify-text-secondary)]">{labels.fieldTerms}</span>
          <input
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={termsUrl}
            placeholder="https://"
            onChange={(e) => setTermsUrl(e.target.value)}
          />
        </label>
        <label className="text-sm">
          <span className="text-[color:var(--aipify-text-secondary)]">{labels.fieldPrivacy}</span>
          <input
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={privacyUrl}
            placeholder="https://"
            onChange={(e) => setPrivacyUrl(e.target.value)}
          />
        </label>
      </div>

      <div
        className="rounded-2xl border border-[color:var(--aipify-border)] p-5"
        style={{
          background: "#fff",
          borderTop: `4px solid ${primaryColor}`,
          boxShadow: `inset 0 -3px 0 0 ${secondaryColor}`,
        }}
      >
        <p className="text-xs uppercase tracking-wide" style={{ color: secondaryColor }}>
          {programName}
        </p>
        <p className="mt-1 text-lg font-semibold" style={{ color: primaryColor }}>
          {companyName}
        </p>
        {websiteUrl ? (
          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{websiteUrl}</p>
        ) : null}
        <ProductOfAipifyFooter module="sales_partner" contentKey="branding_preview" className="mt-4" />
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void onSave()}
          disabled={saving || !writesActivated}
          aria-busy={saving}
          className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {labels.save}
        </button>
        <button
          type="button"
          onClick={() => void loadBranding()}
          disabled={saving || loading}
          className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {labels.retry}
        </button>
      </div>
      {notice ? (
        <p
          className="text-sm text-[color:var(--aipify-text-secondary)]"
          role="status"
          aria-live="polite"
        >
          {notice}
        </p>
      ) : null}
    </div>
  );
}
