"use client";

import { useMemo, useState } from "react";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  calculator: GrowthPartnersPageRedesignLabels["commission"]["calculator"];
  locale: string;
};

function formatMoney(value: number, locale: string): string {
  try {
    return new Intl.NumberFormat(locale === "no" ? "nb-NO" : locale, {
      style: "currency",
      currency: "NOK",
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `NOK ${Math.round(value)}`;
  }
}

export default function GrowthPartnerCommissionCalculator({ calculator, locale }: Props) {
  const [sales, setSales] = useState("");
  const [amount, setAmount] = useState("");

  const totals = useMemo(() => {
    const salesN = Math.max(0, Number.parseFloat(sales.replace(",", ".")) || 0);
    const amountN = Math.max(0, Number.parseFloat(amount.replace(",", ".")) || 0);
    const monthly = salesN * amountN;
    return { monthly, annual: monthly * 12 };
  }, [sales, amount]);

  return (
    <div className="rounded-2xl border border-aipify-border bg-white p-5 shadow-sm sm:p-6">
      <h3 className="text-lg font-semibold text-aipify-text">{calculator.title}</h3>
      <p className="mt-2 text-sm text-aipify-text-muted">{calculator.computeHint}</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium text-aipify-text">
          {calculator.salesLabel}
          <input
            type="number"
            min={0}
            inputMode="decimal"
            value={sales}
            onChange={(e) => setSales(e.target.value)}
            placeholder="0"
            className="rounded-xl border border-aipify-border bg-aipify-surface px-3 py-2.5 text-base font-normal outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/30"
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-aipify-text">
          {calculator.amountLabel}
          <input
            type="number"
            min={0}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className="rounded-xl border border-aipify-border bg-aipify-surface px-3 py-2.5 text-base font-normal outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/30"
          />
        </label>
      </div>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-[#EDE9FE] bg-[#F5F3FF] px-4 py-4">
          <dt className="text-xs font-medium text-aipify-text-muted">{calculator.monthlyTotal}</dt>
          <dd className="mt-1 text-2xl font-bold tracking-tight text-[#7C3AED]">
            {formatMoney(totals.monthly, locale)}
          </dd>
        </div>
        <div className="rounded-xl border border-[#EDE9FE] bg-[#F5F3FF] px-4 py-4">
          <dt className="text-xs font-medium text-aipify-text-muted">{calculator.annualTotal}</dt>
          <dd className="mt-1 text-2xl font-bold tracking-tight text-[#7C3AED]">
            {formatMoney(totals.annual, locale)}
          </dd>
        </div>
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-aipify-text-muted">{calculator.disclaimer}</p>
    </div>
  );
}
