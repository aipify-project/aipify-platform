"use client";

import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { sanitizeSellerCommissionTermsHtml } from "@/lib/sales-partner-commercial-product/seller-commission-terms-sanitize";

/** Readable published terms — accepts PublicView or version snapshot shapes. */
export type SellerCommissionTermsReadable = {
  title: string;
  bodyHtml?: string | null;
  bodyHtmlSanitized?: string | null;
  version?: number | null;
  versionNumber?: number | null;
  effectiveAt?: string | null;
  companyDisplayName?: string | null;
};

export type SellerCommissionTermsDocumentCardLabels = {
  versionLabel: string;
  effectiveLabel: string;
  companyFallback: string;
  openFullDocument: string;
  closeDocument: string;
};

type Props = {
  document: SellerCommissionTermsReadable;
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
  const rawHtml = doc.bodyHtmlSanitized ?? doc.bodyHtml ?? "";
  const safeHtml = sanitizeSellerCommissionTermsHtml(rawHtml);
  const company = doc.companyDisplayName?.trim() || labels.companyFallback;
  const versionNumber = doc.versionNumber ?? doc.version ?? null;
  const version =
    versionNumber != null
      ? labels.versionLabel.replace("{version}", String(versionNumber))
      : null;
  const effective = doc.effectiveAt
    ? labels.effectiveLabel.replace("{date}", formatDate(doc.effectiveAt))
    : null;

  return (
    <article
      className={`overflow-hidden rounded-2xl border border-[color:var(--aipify-border)] bg-white shadow-sm ${className}`}
    >
      <header className="border-b border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted,#F7F6F3)] px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          {doc.companyDisplayName ? (
            <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
              {company}
            </p>
          ) : null}
          {version ? (
            <span className="rounded-full border border-[color:var(--aipify-border)] bg-white px-2.5 py-0.5 text-xs text-[color:var(--aipify-text-secondary)]">
              {version}
            </span>
          ) : null}
          {effective ? (
            <span className="text-xs text-[color:var(--aipify-text-muted)]">{effective}</span>
          ) : null}
        </div>
        <h2 className="mt-2 text-lg font-semibold text-[color:var(--aipify-text-primary)]">
          {doc.title}
        </h2>
        {onToggleExpand ? (
          <button
            type="button"
            onClick={onToggleExpand}
            className="mt-3 text-sm font-medium text-[color:var(--aipify-brand)] underline-offset-2 hover:underline"
          >
            {expanded ? labels.closeDocument : labels.openFullDocument}
          </button>
        ) : null}
      </header>
      {expanded ? (
        <div className="px-5 py-5">
          <div
            className="prose prose-sm max-w-none text-[color:var(--aipify-text-primary)]"
            dangerouslySetInnerHTML={{ __html: safeHtml || "<p></p>" }}
          />
          {showFooter ? (
            <div className="mt-6 border-t border-[color:var(--aipify-border)] pt-4">
              <ProductOfAipifyFooter
                module="sales_partner"
                contentKey="commission_terms_document"
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
