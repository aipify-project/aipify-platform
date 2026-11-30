"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { SalesPartnerCommissionRulesPanel } from "./SalesPartnerCommissionRulesPanel";
import { SalesPartnerProductCommissionPanel } from "./SalesPartnerProductCommissionPanel";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import type { MerchantLedgerStatusKind } from "@/lib/sales-partner-commercial-product/merchant-ledger-status";

type SalesSubTab = "sales" | "commissions" | "settlements" | "rules" | "products";

type Props = {
  labels: SalesPartnerCommercialLabels;
  licenseActive: boolean;
  locale?: string;
};

export function SalesPartnerSalesCommissionHubPanel({
  labels,
  licenseActive,
  locale = "en",
}: Props) {
  const params = useSearchParams();
  const tab = useMemo((): SalesSubTab => {
    const raw = params.get("tab");
    if (
      raw === "commissions" ||
      raw === "settlements" ||
      raw === "rules" ||
      raw === "products"
    ) {
      return raw;
    }
    return "sales";
  }, [params]);

  const [ledgerKind, setLedgerKind] = useState<MerchantLedgerStatusKind | null>(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  useEffect(() => {
    if (!licenseActive || tab === "rules" || tab === "products") {
      setLedgerKind(null);
      return;
    }
    let cancelled = false;
    setLedgerLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/app/sales-partner/ledger?surface=${tab}`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          status?: { kind?: MerchantLedgerStatusKind };
        } | null;
        if (cancelled) return;
        setLedgerKind(data?.status?.kind ?? "error");
      } catch {
        if (!cancelled) setLedgerKind("error");
      } finally {
        if (!cancelled) setLedgerLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [licenseActive, tab]);

  const tiles: Array<{ id: SalesSubTab; label: string; href: string }> = [
    { id: "sales", label: labels.salesHubTabSales, href: "/app/sales-partner/sales?tab=sales" },
    {
      id: "commissions",
      label: labels.salesHubTabCommissions,
      href: "/app/sales-partner/sales?tab=commissions",
    },
    {
      id: "products",
      label: labels.salesHubTabProducts,
      href: "/app/sales-partner/sales?tab=products",
    },
    {
      id: "settlements",
      label: labels.salesHubTabSettlements,
      href: "/app/sales-partner/sales?tab=settlements",
    },
  ];

  function ledgerBody() {
    if (ledgerLoading || ledgerKind == null) {
      return (
        <div className="flex min-h-[120px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      );
    }
    if (ledgerKind === "error") {
      return <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.retry}</p>;
    }
    if (ledgerKind === "core_writer_pending") {
      return (
        <>
          <AipifyStatusBadge kind="needs_attention" label={labels.opsSalesUnavailable} />
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.salesHubEmptyBody}
          </p>
          <p className="text-xs text-[color:var(--aipify-text-muted)]">
            {labels.salesHubMerchantOnly}
          </p>
        </>
      );
    }
    if (ledgerKind === "empty") {
      return (
        <>
          <AipifyStatusBadge kind="completed" label={labels.commissionLedgerWaiting} />
          <p className="text-xs text-[color:var(--aipify-text-muted)]">
            {labels.salesHubMerchantOnly}
          </p>
        </>
      );
    }
    return (
      <p className="text-sm text-[color:var(--aipify-text-secondary)]">
        {labels.commissionLedgerWaiting}
      </p>
    );
  }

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
      ) : tab === "products" ? (
        <SalesPartnerProductCommissionPanel labels={labels} locale={locale} />
      ) : tab === "rules" ? (
        <SalesPartnerCommissionRulesPanel labels={labels} locale={locale} />
      ) : (
        <section className={`${AppLayoutClasses.card} space-y-3`}>
          <h2 className="font-semibold">
            {tab === "sales"
              ? labels.salesHubTabSales
              : tab === "settlements"
                ? labels.salesHubTabSettlements
                : labels.salesHubTabCommissions}
          </h2>
          {ledgerBody()}
        </section>
      )}

      <ProductOfAipifyFooter module="sales_partner" contentKey="sales_commission_hub" />
    </div>
  );
}
