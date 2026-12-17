"use client";

import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { sanitizeSellerCommissionTermsHtml } from "@/lib/sales-partner-commercial-product/seller-commission-terms-sanitize";
import type { SellerCommissionTermsDocument } from "@/lib/sales-partner-commercial-product/seller-commission-terms";

export type SellerCommissionTermsDocumentCardLabels = {
  versionLabel: string;
  effectiveLabel: string;
  companyFallback: string;
  openFullDocument: string;
  closeDocument: string;
};

type Props = {
  document: SellerCommissionTermsDocument;
  labels: SellerCommissionTermsDocumentCardLabels;
  /** Compact summary with open control; full expands body. */
  expanded?: boolean;
  onToggleExpand?: () => void;
  showFooter?: boolean;
  className?: string;
};

/**
 * Professional published seller/commission terms reader.
 * Never render drafts — callers must pass published documents only.
 */
export function SellerCommissionTermsDocumentCard({
  document: doc,
  labels,
  expanded = true,
  onToggleExpand,
  showFooter = true,
  className = "",
}: Props) {
  const safeHtml = sanitizeSellerCommissionTermsHtml(doc.bodyHtml);
  const company = doc.companyDisplayName?.trim() || labels.companyFallback;
  const version =
    doc.version != null ? labels.versionLabel.replace("{version}", String(doc.version)) : null;
  const effective = doc.effectiveAt
    ? labels.effectiveLabel.replace("{date}", formatDate(doc.effectiveAt))
    : null;

  return (
    <article
      className={`overflow-hidden rounded-2xl border border-[color:var(--aipify-border)] bg-white shadow-sm ${className}`}
    >
      <header className="border-b border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted,#F7F6F3)] px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          {doc.companyLogoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- Core-hosted company logo URL
            <img
              src={doc.companyLogoUrl}
              alt=""
              className="h-10 w-10 rounded-lg object-contain bg-white"
            />
          ) : (
            <div
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F0EAFE] text-sm font-semibold text-[#7C3AED]"
              aria-hidden
            >
              {company.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--aipify-text-secondary)]">
              {company}
            </p>
            <h2 className="truncate text-base font-semibold text-[color:var(--aipify-text-primary)]">
              {doc.title}
            </h2>
            <p className="mt-0.5 text-xs text-[color:var(--aipify-text-secondary)]">
              {[version, effective].filter(Boolean).join(" · ")}
            </p>
          </div>
          {onToggleExpand ? (
            <button
              type="button"
              onClick={onToggleExpand}
              className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium text-[color:var(--aipify-text-primary)]"
            >
              {expanded ? labels.closeDocument : labels.openFullDocument}
            </button>
          ) : null}
        </div>
      </header>
      {expanded ? (
        <div
          className="prose prose-slate max-w-none px-5 py-5 text-sm leading-relaxed text-[color:var(--aipify-text-primary)] prose-headings:text-[color:var(--aipify-text-primary)] prose-a:text-[#6366F1]"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />
      ) : null}
      {showFooter ? (
        <div className="border-t border-[color:var(--aipify-border)] px-5 py-3">
          <ProductOfAipifyFooter module="sales_partner" contentKey="seller_commission_terms" />
        </div>
      ) : null}
    </article>
  );
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(d);
  } catch {
    return iso;
  }
}
