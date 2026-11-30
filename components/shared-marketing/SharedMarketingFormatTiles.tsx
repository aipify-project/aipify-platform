"use client";

import {
  SHARED_MARKETING_FORMATS,
  type SharedMarketingFormatKey,
} from "@/lib/shared-marketing";

type Props = {
  selected: SharedMarketingFormatKey | null;
  onSelect: (key: SharedMarketingFormatKey) => void;
  disabled?: boolean;
};

/** Nine equal format buttons from Agent 4 registry. */
export function SharedMarketingFormatTiles({
  selected,
  onSelect,
  disabled = false,
}: Props) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Formats">
      {SHARED_MARKETING_FORMATS.map((format) => {
        const isOn = selected === format.key;
        return (
          <button
            key={format.key}
            type="button"
            disabled={disabled}
            aria-pressed={isOn}
            onClick={() => onSelect(format.key)}
            className={`inline-flex min-h-10 items-center rounded-[10px] px-3 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-60 ${
              isOn
                ? "border-2 border-[#16954B] bg-white text-[color:var(--aipify-text-primary)]"
                : "border border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-secondary)]"
            }`}
          >
            {format.widthPx}×{format.heightPx}
          </button>
        );
      })}
    </div>
  );
}
