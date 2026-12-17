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
 */
export function SellerCommissionTermsViewerPanel({ labels, locale = "en" }: Props) {
  const params = useSearchParams();
  const companyId = params.get("company")?.trim() || "";
  const productKey = params.get("product")?.trim() || "";

  const [current, setCurrent] = useState<SellerCommissionTermsDocument | null>(null);
  const [accepted, setAccepted] = useState<SellerCommissionTermsDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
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
          notice?: string;
        } | null;
        if (cancelled) return;
        setCurrent(parseSellerCommissionTermsDocument(data?.current));
        setAccepted(parseSellerCommissionTermsDocument(data?.accepted));
        if (!data?.current && !data?.accepted) {
          setNotice(labels.sellerCommissionTermsViewerEmpty);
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
  }, [companyId, productKey, locale, labels.retry, labels.sellerCommissionTermsViewerEmpty]);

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

      <ProductOfAipifyFooter module="sales_partner" contentKey="seller_commission_terms_viewer" />
    </div>
  );
}
