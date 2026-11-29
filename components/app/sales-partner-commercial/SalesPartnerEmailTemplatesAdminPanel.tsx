"use client";

import { useMemo, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import {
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
  const [selected, setSelected] = useState(SALES_PARTNER_EMAIL_TEMPLATES[0]?.key ?? "");
  const branding = useMemo(() => defaultSalesPartnerWhiteLabel("Example Company", "Partner Program"), []);
  const template = useMemo(
    () => SALES_PARTNER_EMAIL_TEMPLATES.find((row) => row.key === selected) ?? null,
    [selected],
  );
  const preview = useMemo(() => {
    return renderSalesPartnerSystemEmail({
      templateKey: selected,
      locale,
      branding,
      variables: { seller_name: "Alex" },
      ctaHref: "/app/sales-partner",
    });
  }, [selected, locale, branding]);
  const gates = salesPartnerEmailSendGates();

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{labels.emailAdminTitle}</h1>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.emailAdminSubtitle}</p>
      </header>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className={`${AppLayoutClasses.card} xl:col-span-5`}>
          <ul className="space-y-2 text-sm">
            {SALES_PARTNER_EMAIL_TEMPLATES.map((row) => {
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
              <pre className="mt-3 max-h-40 overflow-auto rounded-xl bg-[color:var(--aipify-canvas,#F7F6F3)] p-3 text-xs whitespace-pre-wrap">
                {preview.plainText}
              </pre>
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
          <button
            type="button"
            disabled
            className="mt-2 rounded-xl border px-3 py-2 text-sm font-semibold opacity-50"
          >
            {labels.emailPreview}
          </button>
        </div>
      </div>

      <ProductOfAipifyFooter module="sales_partner" contentKey="email_templates_admin" />
    </div>
  );
}
