"use client";

import type { CspExamOptionId } from "@/lib/certified-sales-partner/academy/types";

const OPTION_LABEL: Record<CspExamOptionId, string> = {
  a: "A",
  b: "B",
  c: "C",
  d: "D",
};

export type InteractiveAnswerState = "idle" | "selected" | "correct" | "incorrect" | "locked";

type Option = {
  readonly id: string;
  readonly text: string;
};

/**
 * Full-width vertical answer cards — shared by practice quiz and official exam.
 * Correctness styling is only applied when the parent passes revealed states.
 */
export function InteractiveAnswerCards({
  name,
  options,
  selectedId,
  correctOptionId = null,
  revealed = false,
  disabled = false,
  onSelect,
}: {
  name: string;
  options: readonly Option[];
  selectedId: string | null;
  /** When revealed, marks the official correct option. */
  correctOptionId?: string | null;
  revealed?: boolean;
  disabled?: boolean;
  onSelect: (optionId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3" role="radiogroup" aria-label={name}>
      {options.map((option) => {
        const optionId = option.id as CspExamOptionId;
        const selected = selectedId === option.id;
        const isCorrect = revealed && correctOptionId === option.id;
        const isWrongSelection = revealed && selected && correctOptionId !== option.id;

        let cardClass =
          "border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-primary)] hover:border-[#C4B5FD]";
        if (isCorrect) {
          cardClass = "border-emerald-500 bg-emerald-50 text-emerald-950";
        } else if (isWrongSelection) {
          cardClass = "border-rose-400 bg-rose-50 text-rose-950";
        } else if (selected && !revealed) {
          cardClass = "border-[#7938ED] bg-[#F1EAFF] text-[color:var(--aipify-text-primary)]";
        }

        return (
          <label
            key={option.id}
            className={`flex min-h-12 w-full cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm transition-colors focus-within:outline-none focus-within:ring-2 focus-within:ring-[color:var(--aipify-focus-ring)] ${cardClass} ${
              disabled ? "cursor-not-allowed opacity-80" : ""
            }`}
          >
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={selected}
              disabled={disabled}
              onChange={() => {
                if (!disabled) onSelect(option.id);
              }}
              className="sr-only"
            />
            <span
              className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                isCorrect
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : isWrongSelection
                    ? "border-rose-500 bg-rose-500 text-white"
                    : selected
                      ? "border-[#7938ED] bg-[#7938ED] text-white"
                      : "border-[#D8D0F5] bg-[#F8F6FF] text-[#5538D3]"
              }`}
              aria-hidden
            >
              {OPTION_LABEL[optionId] ?? option.id.toUpperCase()}
            </span>
            <span className="min-w-0 flex-1 leading-relaxed">{option.text}</span>
            {isCorrect ? (
              <span className="mt-0.5 shrink-0 text-emerald-700" aria-hidden>
                ✓
              </span>
            ) : null}
            {isWrongSelection ? (
              <span className="mt-0.5 shrink-0 text-rose-600" aria-hidden>
                ✕
              </span>
            ) : null}
          </label>
        );
      })}
    </div>
  );
}
