"use client";

import { useEffect, useState } from "react";
import { SellerCommissionTermsDocumentCard } from "@/components/app/sales-partner-commercial/SellerCommissionTermsDocumentCard";
import type { SellerCommissionTermsPublicView } from "@/lib/sales-partner-commercial-product/seller-commission-terms";

type Labels = {
  fullName: string;
  email: string;
  company: string;
  submit: string;
  success: string;
  blocked: string;
  invalid: string;
  duplicate: string;
  retry: string;
  consentRequired: string;
  consentLabel: string;
  termsMissing: string;
  termsUnavailable: string;
  staleVersion: string;
  versionLabel: string;
  effectiveLabel: string;
  companyFallback: string;
  openFullDocument: string;
  closeDocument: string;
};

type Props = {
  slug: string;
  labels: Labels;
  applyActivated: boolean;
  language?: string;
};

function parsePublicView(raw: unknown): SellerCommissionTermsPublicView | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  if (typeof row.versionId !== "string" && typeof row.version_id !== "string") return null;
  return {
    organizationId:
      typeof row.organizationId === "string"
        ? row.organizationId
        : typeof row.organization_id === "string"
          ? row.organization_id
          : "",
    programId:
      typeof row.programId === "string"
        ? row.programId
        : typeof row.program_id === "string"
          ? row.program_id
          : "",
    companyDisplayName:
      typeof row.companyDisplayName === "string"
        ? row.companyDisplayName
        : typeof row.company_display_name === "string"
          ? row.company_display_name
          : "",
    companyLogoPath:
      typeof row.companyLogoPath === "string"
        ? row.companyLogoPath
        : typeof row.company_logo_path === "string"
          ? row.company_logo_path
          : null,
    versionId:
      typeof row.versionId === "string"
        ? row.versionId
        : typeof row.version_id === "string"
          ? row.version_id
          : "",
    versionNumber:
      typeof row.versionNumber === "number"
        ? row.versionNumber
        : typeof row.version_number === "number"
          ? row.version_number
          : 0,
    locale:
      typeof row.locale === "string"
        ? row.locale
        : typeof row.language === "string"
          ? row.language
          : "en",
    title: typeof row.title === "string" ? row.title : "",
    bodyHtmlSanitized:
      typeof row.bodyHtmlSanitized === "string"
        ? row.bodyHtmlSanitized
        : typeof row.body_html_sanitized === "string"
          ? row.body_html_sanitized
          : typeof row.bodyHtml === "string"
            ? row.bodyHtml
            : "",
    contentHash:
      typeof row.contentHash === "string"
        ? row.contentHash
        : typeof row.content_hash === "string"
          ? row.content_hash
          : "",
    publishedAt:
      typeof row.publishedAt === "string"
        ? row.publishedAt
        : typeof row.published_at === "string"
          ? row.published_at
          : "",
    effectiveAt:
      typeof row.effectiveAt === "string"
        ? row.effectiveAt
        : typeof row.effective_at === "string"
          ? row.effective_at
          : "",
  };
}

export function PublicRecruitmentApplyForm({
  slug,
  labels,
  applyActivated,
  language = "en",
}: Props) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [terms, setTerms] = useState<SellerCommissionTermsPublicView | null>(null);
  const [termsExpanded, setTermsExpanded] = useState(false);
  const [termsLoading, setTermsLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setTermsLoading(true);
    (async () => {
      try {
        const res = await fetch(
          `/api/public/sales-partner/seller-commission-terms?slug=${encodeURIComponent(slug)}&language=${encodeURIComponent(language)}`,
          { cache: "no-store" },
        );
        const data = (await res.json().catch(() => null)) as {
          published?: unknown;
        } | null;
        if (cancelled) return;
        setTerms(parsePublicView(data?.published));
      } catch {
        if (!cancelled) setTerms(null);
      } finally {
        if (!cancelled) setTermsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, language]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!applyActivated) {
      setNotice(labels.blocked);
      return;
    }
    if (!terms?.versionId || !terms.versionNumber) {
      setNotice(labels.termsMissing);
      return;
    }
    if (!accepted) {
      setNotice(labels.consentRequired);
      return;
    }
    if (!fullName.trim() || !email.trim() || !email.includes("@")) {
      setNotice(labels.invalid);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/sales-partner/recruitment/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          fullName: fullName.trim(),
          email: email.trim(),
          companyName: companyName.trim(),
          honeypot,
          idempotencyKey: crypto.randomUUID(),
          termsAccepted: true,
          acceptedTermsVersionId: terms.versionId,
          acceptedTermsVersionNumber: terms.versionNumber,
          acceptedTermsLocale: terms.locale || language,
          // Agent 1 apply also accepts Agent 7 alias fields; Core resolves version_id.
          termsVersion: terms.versionNumber,
          termsLanguage: terms.locale || language,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        persisted?: boolean;
        notice?: string;
        reason?: string;
      } | null;
      if (data?.notice === "public_recruitment_apply_not_activated") {
        setNotice(labels.blocked);
        return;
      }
      if (
        data?.reason === "missing_published_terms" ||
        data?.reason === "terms_required" ||
        data?.reason === "terms_missing"
      ) {
        setNotice(labels.termsMissing);
        return;
      }
      if (
        data?.reason === "stale_terms_version" ||
        data?.reason === "stale_or_invalid_version"
      ) {
        setNotice(labels.staleVersion);
        return;
      }
      if (data?.reason === "consent_required") {
        setNotice(labels.consentRequired);
        return;
      }
      if (data?.reason === "duplicate_pending" || data?.reason === "idempotent_replay") {
        setNotice(labels.duplicate);
        return;
      }
      if (data?.ok && (data.persisted || data.reason === "ignored")) {
        setNotice(labels.success);
        setFullName("");
        setEmail("");
        setCompanyName("");
        setAccepted(false);
        return;
      }
      setNotice(labels.retry);
    } catch {
      setNotice(labels.retry);
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmit =
    applyActivated &&
    Boolean(terms?.versionId) &&
    accepted &&
    !submitting &&
    !termsLoading;

  return (
    <div className="space-y-4">
      {termsLoading ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.termsUnavailable}</p>
      ) : terms ? (
        <SellerCommissionTermsDocumentCard
          document={terms}
          expanded={termsExpanded}
          onToggleExpand={() => setTermsExpanded((v) => !v)}
          labels={{
            versionLabel: labels.versionLabel,
            effectiveLabel: labels.effectiveLabel,
            companyFallback: labels.companyFallback,
            openFullDocument: labels.openFullDocument,
            closeDocument: labels.closeDocument,
          }}
        />
      ) : (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.termsMissing}
        </div>
      )}

      <form
        onSubmit={(e) => void onSubmit(e)}
        className="space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white px-4 py-5"
        noValidate
      >
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          className="pointer-events-none absolute left-[-9999px] h-0 w-0 opacity-0"
          name="_honeypot"
        />
        <label className="block space-y-1">
          <span className="text-sm font-medium">{labels.fullName}</span>
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">{labels.email}</span>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">{labels.company}</span>
          <input
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
          />
        </label>

        <label className="flex items-start gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted,#F7F6F3)] px-3 py-3 text-sm">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-[color:var(--aipify-border)]"
            disabled={!terms}
          />
          <span>{labels.consentLabel}</span>
        </label>

        {notice ? (
          <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
            {notice}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[color:var(--aipify-brand)] px-4 text-sm font-medium text-white disabled:opacity-50"
        >
          {labels.submit}
        </button>
      </form>
    </div>
  );
}
