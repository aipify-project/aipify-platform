"use client";

import { formatCatalogPrice } from "@/lib/app-portal/customer-catalog/presentation";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";

type Props = {
  quantity: number;
  min?: number;
  max?: number;
  unitAmount: number;
  currency: string;
  intervalLabel: string;
  locale: string;
  quantityLabel: string;
  subtotalTemplate: string;
  taxExclusive: string;
  onChange: (next: number) => void;
};

/**
 * Quantity purchase control for capacity add-ons (extra employee / domain).
 * Client totals are display-only — server validates quantity and canonical price.
 */
export function CatalogQuantitySelector({
  quantity,
  min = 1,
  max = 50,
  unitAmount,
  currency,
  intervalLabel,
  locale,
  quantityLabel,
  subtotalTemplate,
  taxExclusive,
  onChange,
}: Props) {
  const clamped = Math.min(max, Math.max(min, quantity));
  const subtotal = unitAmount * clamped;
  const unitText = formatCatalogPrice(unitAmount, currency, locale) ?? "";
  const subtotalText = formatCatalogPrice(subtotal, currency, locale) ?? "";
  const summary = subtotalTemplate
    .replace("{qty}", String(clamped))
    .replace("{unit}", unitText)
    .replace("{subtotal}", subtotalText)
    .replace("{interval}", intervalLabel);

  return (
    <div
      className="space-y-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-soft-surface)] p-4"
      data-catalog-quantity-selector
    >
      <p className="text-sm font-semibold">{quantityLabel}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-label="−"
          disabled={clamped <= min}
          onClick={() => onChange(clamped - 1)}
          className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] text-lg font-semibold disabled:opacity-40 ${AppPremiumShell.focusRing}`}
        >
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={clamped}
          onChange={(event) => {
            const next = Number.parseInt(event.target.value, 10);
            if (!Number.isFinite(next)) return;
            onChange(Math.min(max, Math.max(min, next)));
          }}
          className={`h-11 w-20 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 text-center text-base font-semibold tabular-nums ${AppPremiumShell.focusRing}`}
        />
        <button
          type="button"
          aria-label="+"
          disabled={clamped >= max}
          onClick={() => onChange(clamped + 1)}
          className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] text-lg font-semibold disabled:opacity-40 ${AppPremiumShell.focusRing}`}
        >
          +
        </button>
      </div>
      <p className="text-sm text-[var(--app-text-muted)]">
        {summary}
        {taxExclusive ? ` · ${taxExclusive}` : ""}
      </p>
    </div>
  );
}
