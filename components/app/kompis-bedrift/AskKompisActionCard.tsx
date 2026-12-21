"use client";

import type { ReactNode } from "react";
import { AppVisualClasses } from "@/lib/design/app-visual-system";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";

type Props = {
  title: string;
  description: string;
  icon: ReactNode;
};

/**
 * Opens the existing floating Kompis panel — never a second assistant.
 */
export function AskKompisActionCard({ title, description, icon }: Props) {
  return (
    <button
      type="button"
      onClick={() => dispatchOpenKompis(`${title}: ${description}`)}
      className={`${AppVisualClasses.cardInteractive} group relative z-[1] flex h-full w-full flex-col gap-5 !p-6 text-left sm:!p-7`}
    >
      <div className="flex items-start gap-4">
        <span
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--app-primary-soft)] text-[var(--app-primary)] ring-1 ring-[var(--app-border-accent)]"
          aria-hidden
        >
          {icon}
        </span>
        <span className="min-w-0 space-y-1">
          <span className="block text-base font-semibold text-[var(--app-text)]">{title}</span>
          <span className="block text-sm text-[var(--app-text-muted)]">{description}</span>
        </span>
      </div>
    </button>
  );
}
