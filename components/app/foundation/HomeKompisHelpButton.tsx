"use client";

import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";

export function HomeKompisHelpButton({
  label,
  query,
}: {
  label: string;
  query?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => dispatchOpenKompis(query)}
      className="inline-flex rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-medium text-[var(--app-text)] transition hover:bg-[var(--app-soft-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
    >
      {label}
    </button>
  );
}
