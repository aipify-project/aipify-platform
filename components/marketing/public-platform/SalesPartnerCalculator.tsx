"use client";

import { useMemo, useState } from "react";
import { computePublicSalesPartnerIllustration } from "@/lib/marketing/public-platform/calculator";
import type { SalesPartnerLandingLabels } from "@/lib/marketing/public-platform/labels";
import "@/components/marketing/kompis-web-sales/kompis-web-sales.css";
import "./sales-partner-landing.css";

type Props = {
  labels: SalesPartnerLandingLabels;
  locale: string;
  currency?: string;
};

function parseInput(raw: string): number {
  const normalized = raw.trim().replace(",", ".");
  if (!normalized) return Number.NaN;
  return Number(normalized);
}

function formatMoney(value: number, locale: string, currency: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return value.toFixed(2);
  }
}

const SAMPLE_SALES = 3;
const SAMPLE_AOV = 500;
const SAMPLE_COMMISSION = 10;

export default function SalesPartnerCalculator({ labels, locale, currency = "NOK" }: Props) {
  const [sellers, setSellers] = useState("10");
  const [sales, setSales] = useState(String(SAMPLE_SALES));
  const [aov, setAov] = useState(String(SAMPLE_AOV));
  const [commission, setCommission] = useState(String(SAMPLE_COMMISSION));

  const result = useMemo(
    () =>
      computePublicSalesPartnerIllustration({
        sellers: parseInput(sellers),
        salesPerSellerPerMonth: parseInput(sales),
        averageOrderValue: parseInput(aov),
        commissionPercent: commission.trim() ? parseInput(commission) : null,
      }),
    [sellers, sales, aov, commission],
  );

  return (
    <div className="kompis-web-sales-panel" aria-label={labels.calculatorTitle}>
      <div className="sp-calc-grid">
        <div className="kompis-web-sales-field">
          <label htmlFor="sp-calc-sellers">{labels.calculatorSellers}</label>
          <input
            id="sp-calc-sellers"
            type="text"
            inputMode="numeric"
            value={sellers}
            onChange={(e) => setSellers(e.target.value)}
          />
        </div>
        <div className="kompis-web-sales-field">
          <label htmlFor="sp-calc-sales">{labels.calculatorSales}</label>
          <input
            id="sp-calc-sales"
            type="text"
            inputMode="decimal"
            value={sales}
            onChange={(e) => setSales(e.target.value)}
          />
        </div>
        <div className="kompis-web-sales-field">
          <label htmlFor="sp-calc-aov">{labels.calculatorAov} ({currency})</label>
          <input
            id="sp-calc-aov"
            type="text"
            inputMode="decimal"
            value={aov}
            onChange={(e) => setAov(e.target.value)}
          />
        </div>
        <div className="kompis-web-sales-field">
          <label htmlFor="sp-calc-commission">{labels.calculatorCommission}</label>
          <input
            id="sp-calc-commission"
            type="text"
            inputMode="decimal"
            value={commission}
            onChange={(e) => setCommission(e.target.value)}
          />
        </div>
      </div>

      <div className="sp-calc-result">
        {result.ok ? (
          <>
            <p className="kompis-web-sales-plan-price-main">
              {labels.calculatorGross}: {formatMoney(result.grossTurnover, locale, currency)}
            </p>
            <p className="kompis-web-sales-plan-price-alt">
              {labels.calculatorAnnual}: {formatMoney(result.annualTurnover, locale, currency)}
            </p>
            {result.commissionCost != null ? (
              <p className="kompis-web-sales-plan-price-alt">
                {labels.calculatorCommissionCost}:{" "}
                {formatMoney(result.commissionCost, locale, currency)}
              </p>
            ) : null}
            {result.afterCommission != null ? (
              <p className="kompis-web-sales-plan-price-alt">
                {labels.calculatorAfterCommission}:{" "}
                {formatMoney(result.afterCommission, locale, currency)}
              </p>
            ) : null}
          </>
        ) : (
          <p className="kompis-web-sales-alert" role="alert">
            {labels.calculatorInvalid}
          </p>
        )}
        <p className="kompis-web-sales-hint">{labels.calculatorDisclaimer}</p>
        <div className="kompis-web-sales-cta-row" style={{ marginTop: 12, marginBottom: 0 }}>
          <button
            type="button"
            className="kompis-web-sales-secondary"
            onClick={() => {
              setSellers("10");
              setSales(String(SAMPLE_SALES));
              setAov(String(SAMPLE_AOV));
              setCommission(String(SAMPLE_COMMISSION));
            }}
          >
            {labels.calculatorExample10}
          </button>
          <button
            type="button"
            className="kompis-web-sales-secondary"
            onClick={() => {
              setSellers("50");
              setSales(String(SAMPLE_SALES));
              setAov(String(SAMPLE_AOV));
              setCommission(String(SAMPLE_COMMISSION));
            }}
          >
            {labels.calculatorExample50}
          </button>
        </div>
      </div>
    </div>
  );
}
