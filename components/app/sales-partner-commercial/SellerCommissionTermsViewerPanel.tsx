"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { SellerCommissionTermsDocumentCard } from "@/components/app/sales-partner-commercial/SellerCommissionTermsDocumentCard";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import {
  parseSellerCommissionTermsDocument,
  type SellerCommissionTermsDocument,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms-ui";

type Props = {
  labels: SalesPartnerCommercialLabels;
  locale?: string;
};

/**
 * Seller panel — reopen current company terms and the accepted version when available.
 * Resolves by product company ownership query params — never Aipify terms for another company.
 * Reacceptance requires explicit consent for the current published version.
 */
export function SellerCommissionTermsViewerPanel({ labels, locale = "en" }: Props) {
  const params = useSearchParams();
  const companyId = params.get("company")?.trim() || "";
  const productKey = params.get("product")?.trim() || "";

  const [current, setCurrent] = useState<SellerCommissionTermsDocument | null>(null);
  const [accepted, setAccepted] = useState<SellerCommissionTermsDocument | null>(null);
  const [reacceptanceRequired, setReacceptanceRequired] = useState(false);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [programId, setProgramId] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setConsent(false);
    (async () => {
      try {
        const qs = new URLSearchParams({ language: locale });
        if (companyId) qs.set("company", companyId);
        if (productKey) qs.set("product", productKey);
        const res = await fetch(
          `/api/app/sales-partner/seller-commission-terms/seller-view?${qs.toString()}`,
          { credentials: "same-origin", cache: "no-store" },
        );
        const data = (await res.json().catch(() => null)) as {
          current?: unknown;
          accepted?: unknown;
          reacceptanceRequired?: unknown;
          organizationId?: unknown;
          programId?: unknown;
          notice?: string;
        } | null;
        if (cancelled) return;
        const parsedCurrent = parseSellerCommissionTermsDocument(data?.current);
        setCurrent(parsedCurrent);
        setAccepted(parseSellerCommissionTermsDocument(data?.accepted));
        setReacceptanceRequired(data?.reacceptanceRequired === true);
        setOrganizationId(
          typeof data?.organizationId === "string" && data.organizationId.trim()
            ? data.organizationId.trim()
            : parsedCurrent?.organizationId || companyId || null,
        );
        setProgramId(
          typeof data?.programId === "string" && data.programId.trim()
            ? data.programId.trim()
            : parsedCurrent?.sellerProgramId || null,
        );
        if (!data?.current && !data?.accepted) {
          setNotice(labels.sellerCommissionTermsViewerEmpty);
        } else {
          setNotice(null);
        }
      } catch {
        if (!cancelled) setNotice(labels.retry);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    companyId,
    productKey,
    locale,
    labels.retry,
    labels.sellerCommissionTermsViewerEmpty,
    reloadToken,
  ]);

  async function submitReacceptance() {
    if (!consent) {
      setNotice(labels.sellerCommissionTermsConsentRequired);
      return;
    }
    if (
      !current?.versionId ||
      current.version == null ||
      !organizationId ||
      !programId
    ) {
      setNotice(labels.sellerCommissionTermsStaleVersion);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/app/sales-partner/seller-commission-terms/reaccept", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId,
          programId,
          termsAccepted: true,
          acceptedTermsVersionId: current.versionId,
          acceptedTermsVersionNumber: current.version,
          acceptedTermsLocale: current.language || locale,
          idempotencyKey: `reaccept:${organizationId}:${current.versionId}`,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setNotice(
          data?.error === "stale_or_invalid_version"
            ? labels.sellerCommissionTermsStaleVersion
            : labels.sellerCommissionTermsViewerReacceptFailed,
        );
        return;
      }
      setNotice(labels.sellerCommissionTermsViewerReacceptSaved);
      setReloadToken((value) => value + 1);
    } catch {
      setNotice(labels.sellerCommissionTermsViewerReacceptFailed);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  const cardLabels = {
    versionLabel: labels.sellerCommissionTermsVersionLabel,
    effectiveLabel: labels.sellerCommissionTermsEffectiveLabel,
    companyFallback: labels.sellerCommissionTermsCompanyFallback,
    openFullDocument: labels.sellerCommissionTermsOpenDocument,
    closeDocument: labels.sellerCommissionTermsCloseDocument,
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.sellerCommissionTermsViewerTitle}
        </h1>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.sellerCommissionTermsViewerSubtitle}
        </p>
      </header>

      {notice ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{notice}</p>
      ) : null}

      {current ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.sellerCommissionTermsViewerCurrent}
          </h2>
          <SellerCommissionTermsDocumentCard document={current} labels={cardLabels} />
        </section>
      ) : null}

      {accepted ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.sellerCommissionTermsViewerAccepted}
          </h2>
          <SellerCommissionTermsDocumentCard document={accepted} labels={cardLabels} />
        </section>
      ) : null}

      {reacceptanceRequired && current ? (
        <section className="space-y-3 rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-4">
          <p className="text-sm text-[color:var(--aipify-text-primary)]">
            {labels.sellerCommissionTermsViewerReacceptRequired}
          </p>
          <label className="flex items-start gap-2 text-sm text-[color:var(--aipify-text-secondary)]">
            <input
              type="checkbox"
              className="mt-1"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <span>{labels.sellerCommissionTermsConsentLabel}</span>
          </label>
          <button
            type="button"
            className="inline-flex h-10 items-center rounded-lg bg-[color:var(--aipify-companion-purple)] px-4 text-sm font-medium text-white disabled:opacity-60"
            disabled={submitting}
            onClick={() => void submitReacceptance()}
          >
            {labels.sellerCommissionTermsViewerReacceptSubmit}
          </button>
        </section>
      ) : null}

      <ProductOfAipifyFooter module="sales_partner" contentKey="seller_commission_terms_viewer" />
    </div>
  );
}
