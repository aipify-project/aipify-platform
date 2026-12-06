"use client";

import {
  SHARED_MARKETING_FORMATS,
  type SharedMarketingChannelKey,
  type SharedMarketingFormatKey,
} from "@/lib/shared-marketing";

type Props = {
  selected: SharedMarketingFormatKey | null;
  onSelect: (key: SharedMarketingFormatKey) => void;
  disabled?: boolean;
  /** When set, only formats recommended for at least one selected channel are shown. */
  channels?: readonly SharedMarketingChannelKey[];
  groupLabel?: string;
};

/**
 * Equal format buttons from Agent 4 registry.
 * Selected channel list narrows recommended formats — format-ready ≠ automatic posting.
 */
export function SharedMarketingFormatTiles({
  selected,
  onSelect,
  disabled = false,
  channels,
  groupLabel = "Formats",
}: Props) {
  const formats =
    channels && channels.length > 0
      ? SHARED_MARKETING_FORMATS.filter((format) =>
          format.recommendedChannels.some((channel) => channels.includes(channel)),
        )
      : SHARED_MARKETING_FORMATS;

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={groupLabel}>
      {formats.map((format) => {
        const isOn = selected === format.key;
        return (
          <button
            key={format.key}
            type="button"
            disabled={disabled}
            aria-pressed={isOn}
            aria-label={`${format.widthPx} by ${format.heightPx} pixels`}
            onClick={() => onSelect(format.key)}
            className={`inline-flex min-h-10 items-center rounded-[10px] px-3 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-60 ${
              isOn
                ? "border-2 border-[#16A34A] bg-white text-[color:var(--aipify-text-primary)]"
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
