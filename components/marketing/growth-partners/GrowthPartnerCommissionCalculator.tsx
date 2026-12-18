"use client";

import { useMemo, useState } from "react";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  calculator: GrowthPartnersPageRedesignLabels["commission"]["calculator"];
  locale: string;
  currency: string;
  invalidLabel: string;
};

function parseInput(raw: string): number {
  const normalized = raw.trim().replace(",", ".");
  if (!normalized) return Number.NaN;
  return Number(normalized);
}

function formatMoney(value: number, locale: string, currency: string): string {
  try {
    return new Intl.NumberFormat(locale === "no" ? "nb-NO" : locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return value.toFixed(2);
  }
}

export default function GrowthPartnerCommissionCalculator({
  calculator,
  locale,
  currency,
  invalidLabel,
}: Props) {
  const [sales, setSales] = useState("");
  const [amount, setAmount] = useState("");

  const totals = useMemo(() => {
    const salesN = parseInput(sales);
    const amountN = parseInput(amount);
    if (!Number.isFinite(salesN) || !Number.isFinite(amountN) || salesN < 0 || amountN < 0) {
      return null;
    }
    const monthly = salesN * amountN;
    return { monthly, annual: monthly * 12 };
  }, [sales, amount]);

  const amountLabel = calculator.amountLabel.replace("{currency}", currency);

  return (
    <div className="rounded-2xl border border-aipify-border bg-white p-5 shadow-sm sm:p-6">
      <h3 className="text-lg font-semibold text-aipify-text">{calculator.title}</h3>
      <p className="mt-2 text-sm text-aipify-text-muted">{calculator.computeHint}</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium text-aipify-text">
          {calculator.salesLabel}
          <input
            type="text"
            inputMode="decimal"
            value={sales}
            onChange={(e) => setSales(e.target.value)}
            placeholder="0"
            className="rounded-xl border border-aipify-border bg-aipify-surface px-3 py-2.5 text-base font-normal outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/30"
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-aipify-text">
          {amountLabel}
          <input
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className="rounded-xl border border-aipify-border bg-aipify-surface px-3 py-2.5 text-base font-normal outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/30"
          />
        </label>
      </div>
      {totals ? (
        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#EDE9FE] bg-[#F5F3FF] px-4 py-4">
            <dt className="text-xs font-medium text-aipify-text-muted">{calculator.monthlyTotal}</dt>
            <dd className="mt-1 text-2xl font-bold tracking-tight text-[#7C3AED]">
              {formatMoney(totals.monthly, locale, currency)}
            </dd>
          </div>
          <div className="rounded-xl border border-[#EDE9FE] bg-[#F5F3FF] px-4 py-4">
            <dt className="text-xs font-medium text-aipify-text-muted">{calculator.annualTotal}</dt>
            <dd className="mt-1 text-2xl font-bold tracking-tight text-[#7C3AED]">
              {formatMoney(totals.annual, locale, currency)}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="mt-5 text-sm text-aipify-text-secondary" role="status">
          {invalidLabel}
        </p>
      )}
      <p className="mt-4 text-xs leading-relaxed text-aipify-text-muted">{calculator.disclaimer}</p>
    </div>
  );
}
