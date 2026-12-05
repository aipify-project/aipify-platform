"use client";

import { useMemo, useState } from "react";
import {
  computePublicSalesPartnerIllustration,
} from "@/lib/marketing/public-platform/calculator";
import type { SalesPartnerLandingLabels } from "@/lib/marketing/public-platform/labels";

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

export default function SalesPartnerCalculator({ labels, locale, currency = "NOK" }: Props) {
  const [sellers, setSellers] = useState(10);
  const [sales, setSales] = useState(20);
  const [aov, setAov] = useState(1200);
  const [commission, setCommission] = useState(10);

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
    <div className="public-platform-calc" aria-label={labels.calculatorTitle}>
      <label>
        {labels.calculatorSellers}
        <input
          type="number"
          min={0}
          inputMode="decimal"
          value={sellers}
          onChange={(e) => setSellers(Number(e.target.value))}
        />
      </label>
      <label>
        {labels.calculatorSales}
        <input
          type="number"
          min={0}
          inputMode="decimal"
          value={sales}
          onChange={(e) => setSales(Number(e.target.value))}
        />
      </label>
      <label>
        {labels.calculatorAov}
        <input
          type="number"
          min={0}
          inputMode="decimal"
          value={aov}
          onChange={(e) => setAov(Number(e.target.value))}
        />
      </label>
      <label>
        {labels.calculatorCommission}
        <input
          type="number"
          min={0}
          max={100}
          inputMode="decimal"
          value={commission}
          onChange={(e) => setCommission(Number(e.target.value))}
        />
      </label>
      <div className="public-platform-calc-result">
        {result.ok ? (
          <>
            <p>
              <strong>{labels.calculatorGross}:</strong>{" "}
              {formatMoney(result.grossTurnover, locale, currency)}
            </p>
            {result.commissionCost != null ? (
              <p>
                <strong>{labels.calculatorCommissionCost}:</strong>{" "}
                {formatMoney(result.commissionCost, locale, currency)}
              </p>
            ) : null}
          </>
        ) : (
          <p className="public-platform-note">{labels.calculatorDisclaimer}</p>
        )}
        <p className="public-platform-note">{labels.calculatorDisclaimer}</p>
        <div className="public-platform-cta-row">
          <button
            type="button"
            className="public-platform-secondary"
            onClick={() => {
              setSellers(10);
              setSales(20);
              setAov(1200);
              setCommission(10);
            }}
          >
            {labels.calculatorExample10}
          </button>
          <button
            type="button"
            className="public-platform-secondary"
            onClick={() => {
              setSellers(50);
              setSales(20);
              setAov(1200);
              setCommission(10);
            }}
          >
            {labels.calculatorExample50}
          </button>
        </div>
      </div>
    </div>
  );
}
