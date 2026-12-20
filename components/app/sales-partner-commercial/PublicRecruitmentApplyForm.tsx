"use client";

import { useEffect, useState } from "react";
import { SellerCommissionTermsDocumentCard } from "@/components/app/sales-partner-commercial/SellerCommissionTermsDocumentCard";
import {
  parseSellerCommissionTermsDocument,
  validateTermsAcceptancePayload,
  type SellerCommissionTermsDocument,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";
import {
  parseSharedSellerOptionalFields,
  SELLER_SALES_BACKGROUND_MAX,
} from "@/lib/growth-partner-signup/shared-application-fields";

type Labels = {
  fullName: string;
  email: string;
  company: string;
  phone: string;
  country: string;
  address: string;
  website: string;
  salesBackground: string;
  salesBackgroundHelp: string;
  salesBackgroundOptional: string;
  gender: string;
  genderOptional: string;
  genderNone: string;
  genderFemale: string;
  genderMale: string;
  genderOther: string;
  genderPreferNot: string;
  genderUseNote: string;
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

export function PublicRecruitmentApplyForm({
  slug,
  labels,
  applyActivated,
  language = "en",
}: Props) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [address, setAddress] = useState("");
  const [website, setWebsite] = useState("");
  const [salesBackground, setSalesBackground] = useState("");
  const [gender, setGender] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [terms, setTerms] = useState<SellerCommissionTermsDocument | null>(null);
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
        setTerms(parseSellerCommissionTermsDocument(data?.published));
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
    if (!terms || terms.version == null) {
      setNotice(labels.termsMissing);
      return;
    }
    const consent = validateTermsAcceptancePayload({
      accepted,
      termsVersion: terms.version,
      language: terms.language || language,
      expectedPublishedVersion: terms.version,
      versionId: terms.versionId,
      contentHash: terms.contentHash,
    });
    if (!consent.ok) {
      setNotice(
        consent.reason === "consent_required"
          ? labels.consentRequired
          : consent.reason === "stale_terms_version"
            ? labels.staleVersion
            : labels.invalid,
      );
      return;
    }
    if (!consent.versionId) {
      setNotice(labels.staleVersion);
      return;
    }
    if (!fullName.trim() || !email.trim() || !email.includes("@") || !phone.trim() || !country.trim() || !address.trim()) {
      setNotice(labels.invalid);
      return;
    }
    const optional = parseSharedSellerOptionalFields({
      sales_background: salesBackground,
      gender,
    });
    if (!optional.ok) {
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
          phone: phone.trim(),
          country: country.trim(),
          address: address.trim(),
          website: website.trim(),
          salesBackground: optional.fields.sales_background,
          gender: optional.fields.gender,
          honeypot,
          idempotencyKey: crypto.randomUUID(),
          termsAccepted: true,
          acceptedTermsVersionId: consent.versionId,
          acceptedTermsVersionNumber: consent.termsVersion,
          acceptedTermsLocale: consent.language,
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
      if (data?.reason === "missing_published_terms" || data?.reason === "terms_required") {
        setNotice(labels.termsMissing);
        return;
      }
      if (data?.reason === "stale_terms_version") {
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
        setPhone("");
        setCountry("");
        setAddress("");
        setWebsite("");
        setSalesBackground("");
        setGender("");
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
    Boolean(terms?.version) &&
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
            name="full_name"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 w-full min-h-[48px] rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface,#fff)] px-4 py-3 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">{labels.email}</span>
          <input
            required
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full min-h-[48px] rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface,#fff)] px-4 py-3 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">{labels.phone}</span>
          <input
            required
            name="phone"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1 w-full min-h-[48px] rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface,#fff)] px-4 py-3 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">{labels.country}</span>
          <input
            required
            name="country"
            autoComplete="country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="mt-1 w-full min-h-[48px] rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface,#fff)] px-4 py-3 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">{labels.address}</span>
          <input
            required
            name="address"
            autoComplete="street-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="mt-1 w-full min-h-[48px] rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface,#fff)] px-4 py-3 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">{labels.company}</span>
          <input
            name="company_name"
            autoComplete="organization"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="mt-1 w-full min-h-[48px] rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface,#fff)] px-4 py-3 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">{labels.website}</span>
          <input
            name="website"
            type="url"
            autoComplete="url"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="mt-1 w-full min-h-[48px] rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface,#fff)] px-4 py-3 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">
            {labels.salesBackground}{" "}
            <span className="font-normal text-[color:var(--aipify-text-secondary)]">({labels.salesBackgroundOptional})</span>
          </span>
          <textarea
            name="sales_background"
            rows={4}
            maxLength={SELLER_SALES_BACKGROUND_MAX}
            value={salesBackground}
            onChange={(e) => setSalesBackground(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface,#fff)] px-4 py-3 text-sm"
          />
          <span className="text-xs text-[color:var(--aipify-text-secondary)]">{labels.salesBackgroundHelp}</span>
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">
            {labels.gender}{" "}
            <span className="font-normal text-[color:var(--aipify-text-secondary)]">({labels.genderOptional})</span>
          </span>
          <select
            name="gender"
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            className="mt-1 w-full min-h-[48px] rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface,#fff)] px-4 py-3 text-sm"
          >
            <option value="">{labels.genderNone}</option>
            <option value="female">{labels.genderFemale}</option>
            <option value="male">{labels.genderMale}</option>
            <option value="other">{labels.genderOther}</option>
            <option value="prefer_not_to_say">{labels.genderPreferNot}</option>
          </select>
          <span className="text-xs text-[color:var(--aipify-text-secondary)]">{labels.genderUseNote}</span>
        </label>

        <label className="flex items-start gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted,#F7F6F3)] px-3 py-3">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-[color:var(--aipify-border)]"
            required
          />
          <span className="text-sm text-[color:var(--aipify-text-primary)]">{labels.consentLabel}</span>
        </label>

        {notice ? (
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{notice}</p>
        ) : null}
        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#7950DF] px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          {labels.submit}
        </button>
      </form>
    </div>
  );
}
