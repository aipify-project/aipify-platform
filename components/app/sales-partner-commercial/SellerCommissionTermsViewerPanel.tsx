"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SellerCommissionTermsDocumentCard } from "@/components/app/sales-partner-commercial/SellerCommissionTermsDocumentCard";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import {
  parseSellerCommissionTermsDocument,
  type SellerCommissionTermsDocument,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms-ui";

type Props = { labels: SalesPartnerCommercialLabels; locale?: string };

/**
 * Seller panel — current published company terms + accepted version.
 * Requires ?company=<organization_id> (product company ownership).
 */
export function SellerCommissionTermsViewerPanel({ labels, locale = "en" }: Props) {
  const search = useSearchParams();
  const company = search.get("company");
  const [loading, setLoading] = useState(true);
  const [current, setCurrent] = useState<SellerCommissionTermsDocument | null>(null);
  const [accepted, setAccepted] = useState<SellerCommissionTermsDocument | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!company) {
          if (!cancelled) {
            setCurrent(null);
            setAccepted(null);
            setNotice(labels.sellerCommissionTermsViewerEmpty);
            setLoading(false);
          }
          return;
        }
        const qs = new URLSearchParams({ language: locale, company });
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
        if (data?.notice === "organization_required") {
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
  }, [company, locale, labels.retry, labels.sellerCommissionTermsViewerEmpty]);

  const cardLabels = {
    versionLabel: labels.sellerCommissionTermsVersionLabel,
    effectiveLabel: labels.sellerCommissionTermsEffectiveLabel,
    companyFallback: labels.sellerCommissionTermsCompanyFallback,
    openFullDocument: labels.sellerCommissionTermsOpenDocument,
    closeDocument: labels.sellerCommissionTermsCloseDocument,
  };

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <AipifyLoader centered />
        <span className="sr-only">{labels.sellerCommissionTermsViewerTitle}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.sellerCommissionTermsViewerTitle}
        </h1>
        <p className="text-sm text-[color:var(--aipify-text-muted)]">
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
          <SellerCommissionTermsDocumentCard
            document={{
              title: current.title,
              bodyHtml: current.bodyHtml,
              version: current.version,
              versionNumber: current.version,
              effectiveAt: current.effectiveAt ?? current.publishedAt,
              companyDisplayName: current.companyDisplayName,
            }}
            labels={cardLabels}
          />
        </section>
      ) : null}

      {accepted ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.sellerCommissionTermsViewerAccepted}
          </h2>
          <SellerCommissionTermsDocumentCard
            document={{
              title: accepted.title,
              bodyHtml: accepted.bodyHtml,
              version: accepted.version,
              versionNumber: accepted.version,
              effectiveAt: accepted.effectiveAt ?? accepted.publishedAt,
              companyDisplayName: accepted.companyDisplayName,
            }}
            labels={cardLabels}
          />
        </section>
      ) : null}

      {!current && !accepted && !notice ? (
        <div className="rounded-2xl border border-[color:var(--aipify-border)] bg-white px-5 py-8 text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.sellerCommissionTermsViewerEmpty}
        </div>
      ) : null}
    </div>
  );
}
