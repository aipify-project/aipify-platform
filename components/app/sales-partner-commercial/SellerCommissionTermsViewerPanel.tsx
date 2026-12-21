"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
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
 * Acceptance requires an unchecked consent box and the current published version.
 */
export function SellerCommissionTermsViewerPanel({ labels, locale = "en" }: Props) {
  const params = useSearchParams();
  const companyId = params.get("company")?.trim() || "";
  const productKey = params.get("product")?.trim() || "";

  const [current, setCurrent] = useState<SellerCommissionTermsDocument | null>(null);
  const [accepted, setAccepted] = useState<SellerCommissionTermsDocument | null>(null);
  const [reacceptanceRequired, setReacceptanceRequired] = useState(false);
  const [consent, setConsent] = useState(false);
  const [accepting, setAccepting] = useState(false);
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
          notice?: string;
        } | null;
        if (cancelled) return;
        const nextCurrent = parseSellerCommissionTermsDocument(data?.current);
        const nextAccepted = parseSellerCommissionTermsDocument(data?.accepted);
        setCurrent(nextCurrent);
        setAccepted(nextAccepted);
        setReacceptanceRequired(
          data?.reacceptanceRequired === true ||
            Boolean(nextCurrent && (!nextAccepted || nextAccepted.version !== nextCurrent.version)),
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
    reloadToken,
    labels.retry,
    labels.sellerCommissionTermsViewerEmpty,
  ]);

  async function onAcceptCurrent() {
    if (!consent) {
      setNotice(labels.sellerCommissionTermsConsentRequired);
      return;
    }
    if (!companyId || !current?.versionId || current.version == null) {
      setNotice(labels.sellerCommissionTermsStaleVersion);
      return;
    }
    setAccepting(true);
    setNotice(null);
    try {
      const res = await fetch("/api/app/sales-partner/seller-commission-terms/reaccept", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: companyId,
          organizationId: companyId,
          termsAccepted: true,
          acceptedTermsVersionId: current.versionId,
          acceptedTermsVersionNumber: current.version,
          acceptedTermsLocale: current.language || locale,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        persisted?: boolean;
        error?: string;
      } | null;
      if (!res.ok || data?.ok !== true || data?.persisted !== true) {
        setNotice(
          data?.error === "stale_or_invalid_version"
            ? labels.sellerCommissionTermsStaleVersion
            : data?.error === "consent_required"
              ? labels.sellerCommissionTermsConsentRequired
              : labels.sellerCommissionTermsViewerReacceptFailed,
        );
        return;
      }
      setNotice(labels.sellerCommissionTermsViewerReacceptSaved);
      setReloadToken((value) => value + 1);
    } catch {
      setNotice(labels.sellerCommissionTermsViewerReacceptFailed);
    } finally {
      setAccepting(false);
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
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.futurePurchaseKeepExisting}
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

      {current && reacceptanceRequired ? (
        <section className="space-y-3 rounded-xl border border-[color:var(--aipify-border)] bg-white p-4">
          <AipifyStatusBadge
            kind="needs_attention"
            label={labels.sellerCommissionTermsViewerReacceptRequired}
          />
          <label className="flex items-start gap-2 text-sm text-[color:var(--aipify-text-primary)]">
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
            className="inline-flex h-10 items-center rounded-lg bg-[#7C3AED] px-4 text-sm font-medium text-white disabled:opacity-50"
            disabled={!consent || accepting}
            onClick={() => void onAcceptCurrent()}
          >
            {accepting
              ? labels.sellerCommissionTermsAcceptBusy
              : labels.sellerCommissionTermsViewerReacceptSubmit}
          </button>
        </section>
      ) : null}

      <ProductOfAipifyFooter module="sales_partner" contentKey="seller_commission_terms_viewer" />
    </div>
  );
}
