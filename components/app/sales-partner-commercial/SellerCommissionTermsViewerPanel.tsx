"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SellerCommissionTermsDocumentCard } from "@/components/app/sales-partner-commercial/SellerCommissionTermsDocumentCard";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import type { SellerCommissionTermsPublicView } from "@/lib/sales-partner-commercial-product/seller-commission-terms";

type Props = { labels: SalesPartnerCommercialLabels; locale?: string };

function parsePublicView(raw: unknown): SellerCommissionTermsPublicView | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const versionId =
    typeof row.versionId === "string"
      ? row.versionId
      : typeof row.version_id === "string"
        ? row.version_id
        : "";
  if (!versionId) return null;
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
    versionId,
    versionNumber:
      typeof row.versionNumber === "number"
        ? row.versionNumber
        : typeof row.version_number === "number"
          ? row.version_number
          : 0,
    locale: typeof row.locale === "string" ? row.locale : "en",
    title: typeof row.title === "string" ? row.title : "",
    bodyHtmlSanitized:
      typeof row.bodyHtmlSanitized === "string"
        ? row.bodyHtmlSanitized
        : typeof row.body_html_sanitized === "string"
          ? row.body_html_sanitized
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

/**
 * Seller panel — current published company terms + accepted version.
 * Core-scoped by product company ownership when company/product query present.
 */
export function SellerCommissionTermsViewerPanel({ labels, locale = "en" }: Props) {
  const search = useSearchParams();
  const company = search.get("company");
  const product = search.get("product");
  const [loading, setLoading] = useState(true);
  const [current, setCurrent] = useState<SellerCommissionTermsPublicView | null>(null);
  const [accepted, setAccepted] = useState<SellerCommissionTermsPublicView | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const qs = new URLSearchParams({ language: locale });
        if (company) qs.set("company", company);
        if (product) qs.set("product", product);
        const res = await fetch(
          `/api/app/sales-partner/seller-commission-terms/seller-view?${qs.toString()}`,
          { credentials: "same-origin", cache: "no-store" },
        );
        const data = (await res.json().catch(() => null)) as {
          current?: unknown;
          accepted?: unknown;
        } | null;
        if (cancelled) return;
        setCurrent(parsePublicView(data?.current));
        setAccepted(parsePublicView(data?.accepted));
      } catch {
        if (!cancelled) setNotice(labels.retry);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [company, product, locale, labels.retry]);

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

      {!current && !accepted ? (
        <div className="rounded-2xl border border-[color:var(--aipify-border)] bg-white px-5 py-8 text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.sellerCommissionTermsViewerEmpty}
        </div>
      ) : null}
    </div>
  );
}
