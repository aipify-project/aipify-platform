"use client";

import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";
import { buildSalesPartnerCommissionPolicyRules } from "@/lib/sales-partner-commercial-product/commission-policy";

type Props = {
  labels: SalesPartnerCommercialLabels;
  licenseActive: boolean;
};

/**
 * Commission policy from Core qualification rules — no hardcoded amounts.
 * Ledger balances appear only when Core returns them (never invented here).
 */
export function SalesPartnerCommercialCommissionPanel({ labels, licenseActive }: Props) {
  const rules = buildSalesPartnerCommissionPolicyRules();

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <p className="text-sm text-[color:var(--aipify-text-muted)]">
          <Link href={SALES_PARTNER_COMMERCIAL_SURFACE_BASE} className="underline">
            {labels.opsDashboardTitle}
          </Link>
        </p>
        <h1 className="text-2xl font-semibold">{labels.opsSurfaces.commissions}</h1>
        <p className="max-w-2xl text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.opsSurfaceBodies.commissions}
        </p>
        <AipifyStatusBadge
          kind={licenseActive ? "completed" : "needs_attention"}
          label={licenseActive ? labels.licenseActive : labels.licenseUnavailable}
        />
      </header>

      <section className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4 space-y-3">
        <p className="text-sm font-semibold">{labels.commissionPolicyTitle}</p>
        <ul className="space-y-2 text-sm text-[color:var(--aipify-text-secondary)]">
          {rules.map((rule) => (
            <li key={rule.id}>{labels.commissionPolicyRules[rule.id] ?? rule.decision}</li>
          ))}
        </ul>
        <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.commissionNoHardcodedRates}</p>
      </section>

      <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-5 space-y-2">
        <p className="text-sm font-semibold">{labels.opsEmptyTitle}</p>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.commissionLedgerWaiting}</p>
      </div>

      <ProductOfAipifyFooter module="sales_partner" contentKey="commissions" />
    </div>
  );
}
