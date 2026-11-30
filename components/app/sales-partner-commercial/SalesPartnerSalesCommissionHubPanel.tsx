"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { SalesPartnerCommissionRulesPanel } from "./SalesPartnerCommissionRulesPanel";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type SalesSubTab = "sales" | "commissions" | "settlements" | "rules";

type Props = {
  labels: SalesPartnerCommercialLabels;
  licenseActive: boolean;
};

export function SalesPartnerSalesCommissionHubPanel({ labels, licenseActive }: Props) {
  const params = useSearchParams();
  const tab = useMemo((): SalesSubTab => {
    const raw = params.get("tab");
    if (raw === "commissions" || raw === "settlements" || raw === "rules") return raw;
    return "sales";
  }, [params]);

  const tiles: Array<{ id: SalesSubTab; label: string; href: string }> = [
    { id: "sales", label: labels.salesHubTabSales, href: "/app/sales-partner/sales?tab=sales" },
    {
      id: "commissions",
      label: labels.salesHubTabCommissions,
      href: "/app/sales-partner/sales?tab=commissions",
    },
    {
      id: "settlements",
      label: labels.salesHubTabSettlements,
      href: "/app/sales-partner/sales?tab=settlements",
    },
    { id: "rules", label: labels.salesHubTabRules, href: "/app/sales-partner/sales?tab=rules" },
  ];

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{labels.salesHubTitle}</h1>
        <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.salesHubSubtitle}
        </p>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label={labels.salesHubTitle}>
        {tiles.map((t) => {
          const selected = t.id === tab;
          return (
            <Link
              key={t.id}
              href={t.href}
              className={`rounded-xl px-3 py-2 text-sm font-medium ${
                selected
                  ? "border-2 border-emerald-500 bg-white"
                  : "border border-[color:var(--aipify-border)] bg-white"
              }`}
              aria-current={selected ? "page" : undefined}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {!licenseActive ? (
        <p className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3 text-sm">
          {labels.licenseUnavailable}
        </p>
      ) : tab === "rules" ? (
        <SalesPartnerCommissionRulesPanel labels={labels} />
      ) : (
        <section className={`${AppLayoutClasses.card} space-y-3`}>
          <h2 className="font-semibold">
            {tab === "sales"
              ? labels.salesHubTabSales
              : tab === "settlements"
                ? labels.salesHubTabSettlements
                : labels.salesHubTabCommissions}
          </h2>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.salesHubEmptyBody}
          </p>
          <p className="text-xs text-[color:var(--aipify-text-muted)]">
            {labels.salesHubMerchantOnly}
          </p>
          <p className="text-sm text-[color:var(--aipify-text-muted)]">{labels.opsSalesUnavailable}</p>
        </section>
      )}

      <ProductOfAipifyFooter module="sales_partner" contentKey="sales_commission_hub" />
    </div>
  );
}
