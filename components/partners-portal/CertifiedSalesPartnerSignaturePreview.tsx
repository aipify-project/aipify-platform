"use client";

import { useMemo, useState } from "react";
import {
  buildCertifiedSellerBadge,
  buildCertifiedSellerBadges,
} from "@/lib/certified-sales-partner/signature-badge";

export type CspSignaturePreviewLabels = {
  title: string;
  intro: string;
  lockedNote: string;
  badgeActive: string;
  badgeInactive: string;
  copyHtml: string;
  copied: string;
  copyText?: string;
  copyLink?: string;
  previewTab?: string;
  missingRequirements?: string;
  aipifySite?: string;
  nameMissing?: string;
  companyMissing?: string;
  verifyLabel?: string;
  salesPageLabel?: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sameDisplayName(left: string, right: string): boolean {
  const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  return Boolean(left.trim()) && normalize(left) === normalize(right);
}

/**
 * Professional seller signature — photo, Aipify branding, personal link.
 * Never claims certification without server-backed gates.
 */
export function CertifiedSalesPartnerSignaturePreview({
  labels,
  certificationActive,
  partnerActive,
  partnerName,
  companyName,
  productLabel = "",
  certifiedProductKeys = null,
  issuerByProductKey = null,
  productLabelByKey = null,
  verifyUrlByProductKey = null,
  locale = "en",
  avatarUrl = null,
  salesLink = null,
}: {
  labels: CspSignaturePreviewLabels;
  certificationActive: boolean;
  partnerActive: boolean;
  partnerName: string;
  companyName: string;
  productLabel?: string;
  /** When set, all valid product certifications appear (same Core records). */
  certifiedProductKeys?: readonly string[] | null;
  issuerByProductKey?: Readonly<
    Record<string, { kind: "platform" | "company"; name: string }>
  > | null;
  productLabelByKey?: Readonly<Record<string, string>> | null;
  verifyUrlByProductKey?: Readonly<Record<string, string>> | null;
  locale?: string;
  avatarUrl?: string | null;
  salesLink?: string | null;
}) {
  const [notice, setNotice] = useState<string | null>(null);
  const verifyLabel = labels.verifyLabel?.trim() || "";
  const salesPageLabel = labels.salesPageLabel?.trim() || labels.copyLink || "";
  const badges =
    certifiedProductKeys && certifiedProductKeys.length > 0
      ? buildCertifiedSellerBadges({
          partnerActive,
          certifiedProductKeys,
          locale,
          issuerByProductKey: issuerByProductKey ?? undefined,
          productLabelByKey: productLabelByKey ?? undefined,
          verifyUrlByProductKey: verifyUrlByProductKey ?? undefined,
          verifyLabel: verifyLabel || null,
        })
      : [
          buildCertifiedSellerBadge({
            certificationActive,
            partnerActive,
            productLabel,
            locale,
            verifyLabel: verifyLabel || null,
          }),
        ].filter((b) => b.show);
  const verifyLinks = Object.values(verifyUrlByProductKey ?? {}).filter(Boolean);
  const companyOnly =
    Boolean(certifiedProductKeys?.length) &&
    (certifiedProductKeys ?? []).every((key) => issuerByProductKey?.[key]?.kind === "company");
  const shareLink = salesLink || verifyLinks[0] || null;
  const shareLabel = salesLink ? salesPageLabel : verifyLabel || salesPageLabel;
  const canOfferLiveSignature = badges.length > 0 && Boolean(shareLink);
  const badgeTextBlock = badges.map((b) => b.text).filter(Boolean).join("\n");
  const badgeHtmlBlock = badges.map((b) => b.html).filter(Boolean).join("");
  const displayName = partnerName.trim() || labels.nameMissing || labels.badgeInactive;
  const displayCompany = companyName.trim();
  const showCompany = Boolean(displayCompany) && !sameDisplayName(displayCompany, partnerName);
  const siteLabel = labels.aipifySite ?? "aipify.ai";

  const plainText = useMemo(() => {
    const lines = [
      partnerName.trim(),
      ...badgeTextBlock.split("\n").filter(Boolean),
      showCompany ? displayCompany : "",
      companyOnly ? "" : siteLabel,
      shareLink ? `${shareLabel}: ${shareLink}` : "",
    ].filter(Boolean);
    return lines.join("\n");
  }, [badgeTextBlock, companyOnly, displayCompany, partnerName, shareLabel, shareLink, showCompany, siteLabel]);

  const html = useMemo(() => {
    if (!canOfferLiveSignature) return "";
    const photo = avatarUrl
      ? `<img src="${escapeHtml(avatarUrl)}" alt="" width="56" height="56" style="border-radius:12px;object-fit:cover;display:block;" />`
      : "";
    const logo = companyOnly
      ? ""
      : `<img src="https://aipify.ai/website-kompis/design-v1/brand/aipify-logo-dark.png" alt="Aipify" width="110" height="32" style="display:block;border:0;" />`;
    return (
      `<table role="presentation" cellpadding="0" cellspacing="0" style="font-family:Arial,Helvetica,sans-serif;color:#1E293B;font-size:14px;line-height:1.45;">` +
      `<tr>` +
      (photo ? `<td style="padding-right:14px;vertical-align:top;">${photo}</td>` : "") +
      `<td style="vertical-align:top;">` +
      `<div style="font-weight:700;font-size:15px;">${escapeHtml(partnerName.trim())}</div>` +
      (badgeHtmlBlock ? `<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px;">${badgeHtmlBlock}</div>` : "") +
      (showCompany ? `<div style="margin-top:6px;color:#64748B;">${escapeHtml(displayCompany)}</div>` : "") +
      (logo ? `<div style="margin-top:10px;">${logo}</div>` : "") +
      (companyOnly
        ? ""
        : `<div style="margin-top:8px;"><a href="https://aipify.ai" style="color:#7C3AED;text-decoration:none;">${escapeHtml(siteLabel)}</a></div>`) +
      (shareLink
        ? `<div style="margin-top:6px;"><a href="${escapeHtml(shareLink)}" style="color:#7C3AED;text-decoration:none;">${escapeHtml(shareLabel)}</a></div>`
        : "") +
      `</td></tr></table>`
    );
  }, [
    avatarUrl,
    badgeHtmlBlock,
    canOfferLiveSignature,
    companyOnly,
    displayCompany,
    partnerName,
    shareLabel,
    shareLink,
    showCompany,
    siteLabel,
  ]);

  async function copy(value: string, okLabel: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(okLabel);
    } catch {
      setNotice(labels.lockedNote);
    }
  }

  return (
    <section
      className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-6 shadow-sm"
      aria-labelledby="csp-signature-preview-title"
    >
      <h2 id="csp-signature-preview-title" className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
        {labels.title}
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-[color:var(--aipify-text-secondary)]">{labels.intro}</p>
      <p className="mt-3 rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-canvas)] px-3 py-2 text-xs text-[color:var(--aipify-text-secondary)]">
        {labels.lockedNote}
      </p>

      {!canOfferLiveSignature ? (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950" role="status">
          {labels.missingRequirements ?? labels.badgeInactive}
        </p>
      ) : (
        <p className="mt-4 text-sm font-medium text-[#167A53]">{labels.badgeActive}</p>
      )}

      <div className="mt-5 rounded-xl border border-[color:var(--aipify-border)] bg-white p-5 text-sm text-[color:var(--aipify-text-primary)]">
        <div className="flex items-start gap-4">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- partner avatar pointer
            <img src={avatarUrl} alt="" className="h-14 w-14 rounded-xl object-cover" />
          ) : (
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-xl bg-[#F3EDFF] text-lg font-semibold text-[#7C3AED]">
              {(partnerName.trim() || labels.nameMissing || "?").slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{displayName}</p>
            {badges.length > 0 ? (
              <div className="mt-1 space-y-1">
                {badges.map((b) => (
                  <p key={b.text} className="font-semibold text-[#167A53]">
                    {b.text}
                  </p>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-[color:var(--aipify-text-secondary)]">{labels.badgeInactive}</p>
            )}
            {showCompany ? (
              <p className="mt-2 text-[color:var(--aipify-text-secondary)]">{displayCompany}</p>
            ) : null}
            {companyOnly ? null : (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- official brand mark */}
                <img
                  src="/website-kompis/design-v1/brand/aipify-logo-dark.png"
                  alt="Aipify"
                  className="mt-3 h-8 w-auto"
                />
                <p className="mt-2 text-sm text-[#7C3AED]">{siteLabel}</p>
              </>
            )}
            {shareLink ? (
              <p className="mt-1">
                <a
                  href={shareLink}
                  className="text-sm font-semibold text-[#7C3AED]"
                  rel="noreferrer"
                  target="_blank"
                >
                  {shareLabel}
                </a>
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!canOfferLiveSignature}
          onClick={() => void copy(plainText, labels.copied)}
          className="inline-flex min-h-11 items-center rounded-xl border border-[color:var(--aipify-border-strong)] px-3 py-2 text-sm font-semibold disabled:opacity-50"
        >
          {labels.copyText ?? labels.copyHtml}
        </button>
        <button
          type="button"
          disabled={!canOfferLiveSignature || !html}
          onClick={() => void copy(html, labels.copied)}
          className="inline-flex min-h-11 items-center rounded-xl border border-[color:var(--aipify-border-strong)] px-3 py-2 text-sm font-semibold disabled:opacity-50"
        >
          {labels.copyHtml}
        </button>
        <button
          type="button"
          disabled={!shareLink || !canOfferLiveSignature}
          onClick={() => void copy(shareLink || "", labels.copied)}
          className="inline-flex min-h-11 items-center rounded-xl bg-[#7C3AED] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {labels.copyLink ?? labels.copyHtml}
        </button>
      </div>
      {notice ? (
        <p className="mt-3 text-sm text-[#167A53]" role="status">
          {notice}
        </p>
      ) : null}
    </section>
  );
}
