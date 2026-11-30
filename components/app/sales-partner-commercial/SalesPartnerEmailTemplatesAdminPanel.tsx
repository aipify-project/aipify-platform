"use client";

import { useMemo, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import {
  listMerchantProgramEmailTemplates,
  SALES_PARTNER_EMAIL_TEMPLATES,
  defaultSalesPartnerWhiteLabel,
  renderSalesPartnerSystemEmail,
  salesPartnerEmailSendGates,
} from "@/lib/sales-partner-commercial-product";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = {
  labels: SalesPartnerCommercialLabels;
  locale: string;
};

export function SalesPartnerEmailTemplatesAdminPanel({ labels, locale }: Props) {
  const merchantTemplates = useMemo(() => listMerchantProgramEmailTemplates(), []);
  const [selected, setSelected] = useState(merchantTemplates[0]?.key ?? "");
  const [showPlainText, setShowPlainText] = useState(false);
  // Clearly labelled synthetic preview branding — never "Example Company" in customer UI.
  const branding = useMemo(
    () => defaultSalesPartnerWhiteLabel("Sample Company (preview)", "Seller Program (preview)"),
    [],
  );
  const template = useMemo(
    () => SALES_PARTNER_EMAIL_TEMPLATES.find((row) => row.key === selected) ?? null,
    [selected],
  );
  const preview = useMemo(() => {
    return renderSalesPartnerSystemEmail({
      templateKey: selected,
      locale,
      branding,
      variables: { seller_name: "Alex (preview)" },
      ctaHref: "/app/sales-partner",
    });
  }, [selected, locale, branding]);
  const gates = salesPartnerEmailSendGates();

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold">{labels.emailAdminTitle}</h1>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.emailAdminSubtitle}</p>
          </div>
          <span className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-1 text-xs font-medium uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
            {locale}
          </span>
        </div>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.emailPreviewSyntheticNote}</p>
      </header>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className={`${AppLayoutClasses.card} xl:col-span-5`}>
          <ul className="space-y-2 text-sm">
            {merchantTemplates.map((row) => {
              const active = row.key === selected;
              return (
                <li key={row.key}>
                  <button
                    type="button"
                    onClick={() => setSelected(row.key)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left ${
                      active
                        ? "border-emerald-500 ring-1 ring-emerald-500/40"
                        : "border-[color:var(--aipify-border)]"
                    }`}
                  >
                    <span className="font-medium">
                      {row.defaultSubject[locale] ??
                        row.defaultSubject.en ??
                        labels.emailPreview}
                    </span>
                    <span className="text-xs text-[color:var(--aipify-text-muted)]">
                      {row.required ? labels.emailRequired : labels.emailOptional}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className={`${AppLayoutClasses.card} xl:col-span-7`}>
          <h2 className="font-semibold">{labels.emailPreview}</h2>
          {template ? (
            <dl className="mt-2 grid gap-1 text-sm text-[color:var(--aipify-text-secondary)] sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-wide">{labels.emailCategory}</dt>
                <dd>
                  {labels.emailCategoryLabels[template.category] ?? template.category}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide">{labels.emailStatus}</dt>
                <dd>
                  {labels.emailAudienceLabels[template.audience] ?? template.audience}
                  {" · "}
                  {template.required ? labels.emailRequired : labels.emailOptional}
                </dd>
              </div>
            </dl>
          ) : null}
          {preview.ok ? (
            <>
              <p className="mt-2 text-sm font-semibold">{preview.subject}</p>
              <iframe
                title={labels.emailPreview}
                className="mt-3 h-[28rem] w-full rounded-xl border border-[color:var(--aipify-border)] bg-white"
                srcDoc={preview.html}
              />
              <button
                type="button"
                className="mt-3 text-sm font-medium text-[color:var(--aipify-companion-purple)] underline"
                onClick={() => setShowPlainText((v) => !v)}
              >
                {showPlainText ? labels.emailHidePlainText : labels.emailShowPlainText}
              </button>
              {showPlainText ? (
                <pre className="mt-2 max-h-40 overflow-auto rounded-xl bg-[color:var(--aipify-canvas,#F7F6F3)] p-3 text-xs whitespace-pre-wrap">
                  {preview.plainText}
                </pre>
              ) : null}
            </>
          ) : (
            <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.retry}</p>
          )}
          <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]" role="status">
            {labels.emailDeliveryPreviewOnly}
          </p>
          <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{labels.emailSendBlocked}</p>
          <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
            {gates.stagingSend ? labels.emailSendBlocked : labels.emailStagingSendBlocked}
          </p>
          {selected === "commission_paid" ? (
            <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.emailCommissionPaidRule}
            </p>
          ) : null}
          {selected === "invoice_receipt" ? (
            <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.emailInvoiceRule}
            </p>
          ) : null}
        </div>
      </div>

      <ProductOfAipifyFooter module="sales_partner" contentKey="email_templates_admin" />
    </div>
  );
}
