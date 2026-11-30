"use client";

import Image from "next/image";
import {
  SHARED_MARKETING_CHANNELS,
  type SharedMarketingChannelKey,
} from "@/lib/shared-marketing";
import { SHARED_MARKETING_CHANNEL_BRAND_SRC } from "@/lib/shared-marketing/channel-brand-assets";

type Props = {
  selected: readonly SharedMarketingChannelKey[];
  onToggle: (key: SharedMarketingChannelKey) => void;
  disabled?: boolean;
  /** Optional localized display names override. */
  nameFor?: (key: SharedMarketingChannelKey, fallback: string) => string;
};

/**
 * Equal channel tiles — green outline when selected. No native dropdown.
 * Desktop ~3×3; tablet 2 cols; mobile 1–2.
 */
export function SharedMarketingChannelTiles({
  selected,
  onToggle,
  disabled = false,
  nameFor,
}: Props) {
  const selectedSet = new Set(selected);
  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3"
      role="group"
      aria-label="Channels"
    >
      {SHARED_MARKETING_CHANNELS.map((channel) => {
        const isOn = selectedSet.has(channel.key);
        const name = nameFor?.(channel.key, channel.displayName) ?? channel.displayName;
        return (
          <button
            key={channel.key}
            type="button"
            disabled={disabled}
            aria-pressed={isOn}
            onClick={() => onToggle(channel.key)}
            className={`flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-xl border-2 bg-white px-3 py-3 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-60 ${
              isOn
                ? "border-[#16954B] ring-1 ring-[#16954B]/20"
                : "border-[color:var(--aipify-border)] hover:border-slate-300"
            }`}
          >
            <Image
              src={SHARED_MARKETING_CHANNEL_BRAND_SRC[channel.key]}
              alt=""
              width={140}
              height={40}
              className="h-10 w-auto max-w-full object-contain"
              unoptimized
            />
            <span className="text-xs font-medium text-[color:var(--aipify-text-primary)]">
              {name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
