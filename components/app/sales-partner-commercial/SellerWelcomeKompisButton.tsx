"use client";

import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";

export function SellerWelcomeKompisButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => dispatchOpenKompis()}
      className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)]"
    >
      {label}
    </button>
  );
}
