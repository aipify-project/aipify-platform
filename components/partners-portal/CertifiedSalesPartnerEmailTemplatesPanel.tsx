"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CSP_EMAIL_TEMPLATE_LOCALES,
  CSP_EMAIL_TEMPLATE_PRODUCTS,
  CSP_EMAIL_TEMPLATE_TYPES,
  listPublishedCspEmailTemplates,
  resolveCspEmailTemplate,
  type CspEmailPlaceholderValues,
  type CspEmailTemplateProduct,
  type CspEmailTemplateType,
} from "@/lib/certified-sales-partner/email-templates";
import { cspMarketingProductDescription } from "@/lib/certified-sales-partner/email-templates/product-copy";
import { publicEmailAvatarUrl, buildSalesReferralUrl } from "@/lib/certified-sales-partner/email-crm/signature";
import { LOCALE_LABELS } from "@/lib/i18n/config";
import { mapPartnersHrefToAppHost } from "@/lib/sales-partner-app-migration/phase-c-shared-surfaces";
import { AipifyAlert, AipifyCard, AipifyPageHeader, AipifyTabs } from "./design";
import { useCspPortal } from "./CspPortalSessionProvider";

export type CspEmailTemplatesPanelLabels = {
  title: string;
  intro: string;
  productLabel: string;
  templateTypeLabel: string;
  localeLabel: string;
  localeNote: string;
  localeUnavailable: string;
  recipientLabel: string;
  recipientHint: string;
  previewTitle: string;
  sendCta: string;
  sendLockedTitle: string;
  sendLockedBody: string;
  consentLabel: string;
  certRequired: string;
  noTemplates: string;
  previewSubject: string;
  inboxLink: string;
  copySubject: string;
  copyBody: string;
  copyWithLink: string;
  copied: string;
  copyFailed: string;
  linkUnavailable: string;
  personalLinkLabel: string;
  types: Record<CspEmailTemplateType, string>;
  products: Record<string, string>;
};

function certPassed(portal: ReturnType<typeof useCspPortal>, product: string): boolean {
  if (!portal) return false;
  return portal.overview.products.some(
    (p) => p.productKey === product && p.certificationStatus === "passed",
  );
}

/**
 * Seller Marketing → Email templates.
 * Preview and copy always available for published+locale-complete templates.
 * Send stays fail-closed until transport + owner unlock + consent.
 * Product and language options come from registries — never hardcode future options here.
 */
export function CertifiedSalesPartnerEmailTemplatesPanel({
  labels,
  portalLocale,
  companyName,
  contactEmail,
  avatarUrl,
  hideHeader = false,
}: {
  labels: CspEmailTemplatesPanelLabels;
  portalLocale: string;
  companyName: string;
  contactEmail: string;
  avatarUrl: string | null;
  hideHeader?: boolean;
}) {
  const portal = useCspPortal();
  const [product, setProduct] = useState<CspEmailTemplateProduct>("kompis_web");
  const [type, setType] = useState<CspEmailTemplateType>("product_introduction");
  const [availableLocales, setAvailableLocales] = useState<
    Array<{ id: string; nativeName: string }>
  >(
    CSP_EMAIL_TEMPLATE_LOCALES.map((id) => ({
      id,
      nativeName: LOCALE_LABELS[id] ?? id.toUpperCase(),
    })),
  );
  const [marketingLocale, setMarketingLocale] = useState<string>(
    (CSP_EMAIL_TEMPLATE_LOCALES as readonly string[]).includes(portalLocale) ? portalLocale : "en",
  );
  const [recipient, setRecipient] = useState("");
  const [consent, setConsent] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/global-language-center/active-locales")
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { locales?: Array<{ id?: string; nativeName?: string }> } | null) => {
        if (cancelled || !payload || !Array.isArray(payload.locales) || payload.locales.length === 0) {
          return;
        }
        const next = payload.locales
          .filter((row) => typeof row.id === "string" && row.id.trim())
          .map((row) => ({
            id: row.id!.trim().toLowerCase(),
            nativeName:
              (typeof row.nativeName === "string" && row.nativeName.trim()) ||
              LOCALE_LABELS[row.id as keyof typeof LOCALE_LABELS] ||
              row.id!.toUpperCase(),
          }));
        if (next.length === 0) return;
        setAvailableLocales(next);
        setMarketingLocale((current) =>
          next.some((row) => row.id === current) ? current : next[0]!.id,
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const templates = useMemo(
    () => listPublishedCspEmailTemplates({ productKey: product, type }),
    [product, type],
  );
  const template = templates[0] ?? null;
  const sellable = certPassed(portal, product);
  const activeLink = portal?.links.find((l) => l.active && l.code) ?? null;
  const referralUrl = buildSalesReferralUrl({
    code: activeLink?.code,
    productKey: product,
    locale: marketingLocale,
  });

  const values: CspEmailPlaceholderValues = {
    seller_display_name: portal?.overview.displayName || "",
    seller_avatar_url: publicEmailAvatarUrl(avatarUrl),
    seller_company: companyName.trim(),
    seller_contact: contactEmail.trim(),
    product_name: labels.products[product] || product,
    product_description: cspMarketingProductDescription(product, marketingLocale),
    referral_url: referralUrl,
    company_branding: "Aipify",
  };

  const resolved = template
    ? resolveCspEmailTemplate({
        templateId: template.id,
        locale: marketingLocale,
        values,
        purpose: "preview",
      })
    : null;
  const sendResolved = template
    ? resolveCspEmailTemplate({
        templateId: template.id,
        locale: marketingLocale,
        values,
        purpose: "send",
      })
    : null;

  async function copyValue(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(labels.copied);
    } catch {
      setNotice(labels.copyFailed);
    }
  }

  async function onSend() {
    setNotice(null);
    const res = await fetch("/api/certified-sales-partner/email/marketing-send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        template_id: template?.id,
        product_key: product,
        marketing_locale: marketingLocale,
        recipient,
        consent_confirmed: consent,
        idempotency_key: `csp-mkt-${Date.now()}`,
      }),
    });
    const body = (await res.json().catch(() => null)) as {
      status?: string;
      gate_reason?: string;
      message?: string;
    } | null;
    if (!res.ok) {
      setNotice(body?.message || labels.sendLockedTitle);
      return;
    }
    setNotice(body?.message || body?.status || labels.sendLockedBody);
  }

  return (
    <div className="w-full space-y-5">
      {hideHeader ? null : (
        <AipifyPageHeader title={labels.title} description={labels.intro} eyebrow="Aipify" />
      )}

      <AipifyCard padding="sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#94A3B8]">{labels.productLabel}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {CSP_EMAIL_TEMPLATE_PRODUCTS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setProduct(key)}
              className={`inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-semibold ${
                product === key
                  ? "bg-[#F3EDFF] text-[#7C3AED] ring-1 ring-[#D3C7FF]"
                  : "border border-[#E8E4F2] text-[#475569]"
              }`}
            >
              {labels.products[key] ?? key}
            </button>
          ))}
        </div>
        {!sellable ? <p className="mt-3 text-sm text-[#64748B]">{labels.certRequired}</p> : null}
      </AipifyCard>

      <AipifyTabs
        ariaLabel={labels.templateTypeLabel}
        activeId={type}
        onChange={(id) => setType(id as CspEmailTemplateType)}
        items={CSP_EMAIL_TEMPLATE_TYPES.map((id) => ({ id, label: labels.types[id] }))}
      />

      <AipifyCard padding="sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#94A3B8]">{labels.localeLabel}</p>
        <p className="mt-1 text-xs text-[#64748B]">{labels.localeNote}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {availableLocales.map((locale) => (
            <button
              key={locale.id}
              type="button"
              onClick={() => setMarketingLocale(locale.id)}
              className={`inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-semibold ${
                marketingLocale === locale.id
                  ? "bg-[#F3EDFF] text-[#7C3AED] ring-1 ring-[#D3C7FF]"
                  : "border border-[#E8E4F2] text-[#475569]"
              }`}
            >
              {locale.nativeName}
            </button>
          ))}
        </div>
      </AipifyCard>

      {!template ? (
        <AipifyAlert tone="info" title={labels.noTemplates}>
          {labels.noTemplates}
        </AipifyAlert>
      ) : resolved && !resolved.ok && resolved.reason === "locale_unavailable" ? (
        <AipifyAlert tone="warning" title={labels.localeUnavailable}>
          {labels.localeUnavailable}
        </AipifyAlert>
      ) : resolved && resolved.ok ? (
        <AipifyCard>
          <h2 className="text-base font-semibold text-[#1E293B]">{labels.previewTitle}</h2>
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-[#94A3B8]">
            {labels.previewSubject}
          </p>
          <p className="mt-1 text-sm font-medium text-[#1E293B]">{resolved.subject}</p>
          <pre className="mt-4 whitespace-pre-wrap rounded-xl bg-[#F8F7FC] p-4 text-sm text-[#475569]">
            {resolved.textBody}
          </pre>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-[#94A3B8]">
            {labels.personalLinkLabel}
          </p>
          <p className="mt-1 break-all text-sm text-[#475569]">
            {referralUrl || labels.linkUnavailable}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copyValue(resolved.subject)}
              className="inline-flex min-h-11 items-center rounded-xl border border-[#E8E4F2] px-3 text-sm font-semibold text-[#1E293B]"
            >
              {labels.copySubject}
            </button>
            <button
              type="button"
              onClick={() => void copyValue(resolved.textBody)}
              className="inline-flex min-h-11 items-center rounded-xl border border-[#E8E4F2] px-3 text-sm font-semibold text-[#1E293B]"
            >
              {labels.copyBody}
            </button>
            <button
              type="button"
              disabled={!referralUrl}
              onClick={() => void copyValue(`${resolved.textBody}\n\n${referralUrl}`)}
              className="inline-flex min-h-11 items-center rounded-xl border border-[#E8E4F2] px-3 text-sm font-semibold text-[#1E293B] disabled:opacity-40"
            >
              {labels.copyWithLink}
            </button>
          </div>
        </AipifyCard>
      ) : (
        <AipifyAlert tone="info" title={labels.localeUnavailable}>
          {labels.localeUnavailable}
        </AipifyAlert>
      )}
      {template && !referralUrl ? (
        <AipifyAlert tone="info" title={labels.linkUnavailable}>
          <Link
            href={mapPartnersHrefToAppHost("/partners/referrals/links")}
            className="font-semibold text-[#7C3AED]"
          >
            {labels.certRequired}
          </Link>
        </AipifyAlert>
      ) : null}

      <AipifyCard>
        <label className="block text-sm font-semibold text-[#1E293B]" htmlFor="csp-email-recipient">
          {labels.recipientLabel}
        </label>
        <p className="mt-1 text-xs text-[#64748B]">{labels.recipientHint}</p>
        <input
          id="csp-email-recipient"
          type="email"
          value={recipient}
          onChange={(e) => setRecipient(e.target.value)}
          className="mt-2 w-full max-w-md rounded-xl border border-[#E8E4F2] px-3 py-2.5 text-sm"
          autoComplete="email"
        />
        <label className="mt-4 flex items-start gap-2 text-sm text-[#475569]">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-1"
          />
          <span>{labels.consentLabel}</span>
        </label>
        <button
          type="button"
          disabled={!sellable || !sendResolved || !sendResolved.ok || !recipient.trim() || !consent}
          onClick={() => void onSend()}
          className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white disabled:opacity-40"
        >
          {labels.sendCta}
        </button>
        <div className="mt-4">
          <AipifyAlert tone="neutral" title={labels.sendLockedTitle}>
            {labels.sendLockedBody}
          </AipifyAlert>
        </div>
        {notice ? <p className="mt-3 text-sm text-[#64748B]">{notice}</p> : null}
        <p className="mt-4">
          <Link
            href={mapPartnersHrefToAppHost("/partners/marketing/email-inbox")}
            className="text-sm font-semibold text-[#7C3AED]"
          >
            {labels.inboxLink}
          </Link>
        </p>
      </AipifyCard>
    </div>
  );
}
