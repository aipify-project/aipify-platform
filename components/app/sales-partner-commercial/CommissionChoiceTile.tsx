"use client";

import type { ReactNode } from "react";

type Props = {
  selected: boolean;
  label: string;
  description?: string;
  onSelect: () => void;
  disabled?: boolean;
  /** Optional leading mark (e.g. locale flag from customer-active registry). */
  leading?: ReactNode;
};

/**
 * Shared green-outline selection tile for merchant commission / recruitment choices.
 * Selected: 2px green (#16954B) outline; unselected: neutral border. No fill color alone.
 */
export function CommissionChoiceTile({
  selected,
  label,
  description,
  onSelect,
  disabled = false,
  leading,
}: Props) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={onSelect}
      className={`min-h-11 rounded-xl px-4 py-3 text-left text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-50 ${
        selected
          ? "border-2 border-[#16954B] bg-white text-[color:var(--aipify-text-primary)]"
          : "border border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-secondary)] hover:border-[color:var(--aipify-border-accent)]"
      }`}
    >
      <span className="flex items-center gap-2">
        {leading ? <span className="shrink-0" aria-hidden>{leading}</span> : null}
        <span className="block">{label}</span>
      </span>
      {description ? (
        <span className="mt-0.5 block text-xs font-normal text-[color:var(--aipify-text-muted)]">
          {description}
        </span>
      ) : null}
    </button>
  );
}
