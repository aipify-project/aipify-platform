"use client";

import { useMemo, useState } from "react";
import { computePublicSalesPartnerIllustration } from "@/lib/marketing/public-platform/calculator";
import type { SalesPartnerLandingLabels } from "@/lib/marketing/public-platform/labels";
import "@/components/marketing/kompis-web-sales/kompis-web-sales.css";

type Props = {
  labels: SalesPartnerLandingLabels;
  locale: string;
  currency?: string;
};

function formatMoney(value: number, locale: string, currency: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return value.toFixed(0);
  }
}

/** Owner acceptance samples: 10×3×500 = 15 000 · 50×3×500 = 75 000. */
const SAMPLE_SALES = 3;
const SAMPLE_AOV = 500;
const SAMPLE_COMMISSION = 10;

export default function SalesPartnerCalculator({ labels, locale, currency = "NOK" }: Props) {
  const [sellers, setSellers] = useState(10);
  const [sales, setSales] = useState(SAMPLE_SALES);
  const [aov, setAov] = useState(SAMPLE_AOV);
  const [commission, setCommission] = useState(SAMPLE_COMMISSION);

  const result = useMemo(
    () =>
      computePublicSalesPartnerIllustration({
        sellers,
        salesPerSellerPerMonth: sales,
        averageOrderValue: aov,
        commissionPercent: commission,
      }),
    [sellers, sales, aov, commission],
  );

  return (
    <div className="kompis-web-sales-panel" aria-label={labels.calculatorTitle}>
      <div className="kompis-web-sales-demo-grid" style={{ gap: 16 }}>
        <div className="kompis-web-sales-field">
          <label htmlFor="sp-calc-sellers">{labels.calculatorSellers}</label>
          <input
            id="sp-calc-sellers"
            type="number"
            min={0}
            inputMode="decimal"
            value={Number.isFinite(sellers) ? sellers : ""}
            onChange={(e) => setSellers(Number(e.target.value))}
          />
        </div>
        <div className="kompis-web-sales-field">
          <label htmlFor="sp-calc-sales">{labels.calculatorSales}</label>
          <input
            id="sp-calc-sales"
            type="number"
            min={0}
            inputMode="decimal"
            value={Number.isFinite(sales) ? sales : ""}
            onChange={(e) => setSales(Number(e.target.value))}
          />
        </div>
        <div className="kompis-web-sales-field">
          <label htmlFor="sp-calc-aov">{labels.calculatorAov}</label>
          <input
            id="sp-calc-aov"
            type="number"
            min={0}
            inputMode="decimal"
            value={Number.isFinite(aov) ? aov : ""}
            onChange={(e) => setAov(Number(e.target.value))}
          />
        </div>
        <div className="kompis-web-sales-field">
          <label htmlFor="sp-calc-commission">{labels.calculatorCommission}</label>
          <input
            id="sp-calc-commission"
            type="number"
            min={0}
            max={100}
            inputMode="decimal"
            value={Number.isFinite(commission) ? commission : ""}
            onChange={(e) => setCommission(Number(e.target.value))}
          />
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        {result.ok ? (
          <>
            <p className="kompis-web-sales-plan-price-main">
              {labels.calculatorGross}: {formatMoney(result.grossTurnover, locale, currency)}
            </p>
            {result.commissionCost != null ? (
              <p className="kompis-web-sales-plan-price-alt">
                {labels.calculatorCommissionCost}:{" "}
                {formatMoney(result.commissionCost, locale, currency)}
              </p>
            ) : null}
          </>
        ) : (
          <p className="kompis-web-sales-alert" role="alert">
            {labels.calculatorDisclaimer}
          </p>
        )}
        <p className="kompis-web-sales-hint">{labels.calculatorDisclaimer}</p>
        <div className="kompis-web-sales-cta-row" style={{ marginTop: 12 }}>
          <button
            type="button"
            className="kompis-web-sales-secondary"
            onClick={() => {
              setSellers(10);
              setSales(SAMPLE_SALES);
              setAov(SAMPLE_AOV);
              setCommission(SAMPLE_COMMISSION);
            }}
          >
            {labels.calculatorExample10}
          </button>
          <button
            type="button"
            className="kompis-web-sales-secondary"
            onClick={() => {
              setSellers(50);
              setSales(SAMPLE_SALES);
              setAov(SAMPLE_AOV);
              setCommission(SAMPLE_COMMISSION);
            }}
          >
            {labels.calculatorExample50}
          </button>
        </div>
      </div>
    </div>
  );
}
