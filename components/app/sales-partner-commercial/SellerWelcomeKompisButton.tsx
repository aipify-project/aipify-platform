"use client";

import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";

export function SellerWelcomeKompisButton({
  label,
  query,
}: {
  label: string;
  query?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => dispatchOpenKompis(query ?? label)}
      className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)]"
    >
      {label}
    </button>
  );
}
