"use client";

import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";

type Props = {
  title: string;
  body: string;
  questions: string[];
};

/** Opens the existing Kompis dock with a first-question example. */
export function BedriftKompisHelpToday({ title, body, questions }: Props) {
  return (
    <section
      className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] px-4 py-4"
      aria-label={title}
    >
      <h2 className="text-sm font-semibold text-[var(--app-text)]">{title}</h2>
      <p className="mt-1 text-sm text-[var(--app-text-muted)]">{body}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {questions.map((question) => (
          <button
            key={question}
            type="button"
            onClick={() => dispatchOpenKompis(question)}
            className="rounded-xl border border-[var(--app-border-accent)] bg-[var(--app-primary-soft)] px-3 py-2 text-left text-sm font-medium text-[var(--app-text)] hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-aipify-focus"
          >
            {question}
          </button>
        ))}
      </div>
    </section>
  );
}
