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
  /** Accessible group label (localized). */
  groupLabel?: string;
};

/**
 * Compact equal channel tiles — green outline when selected.
 * One visible name label; brand mark is decorative (aria-hidden via empty alt).
 * Desktop 3 cols; tablet 3; mobile 2. No native dropdown.
 */
export function SharedMarketingChannelTiles({
  selected,
  onToggle,
  disabled = false,
  nameFor,
  groupLabel = "Channels",
}: Props) {
  const selectedSet = new Set(selected);
  return (
    <div
      className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
      role="group"
      aria-label={groupLabel}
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
            aria-label={name}
            onClick={() => onToggle(channel.key)}
            className={`flex min-h-[72px] items-center gap-3 rounded-xl border-2 bg-white px-3 py-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-60 ${
              isOn
                ? "border-[#16A34A] ring-1 ring-[#16A34A]/25"
                : "border-[color:var(--aipify-border)] hover:border-slate-300"
            }`}
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#F4F5F8]">
              <Image
                src={SHARED_MARKETING_CHANNEL_BRAND_SRC[channel.key]}
                alt=""
                width={40}
                height={40}
                className="h-10 w-10 object-cover"
                unoptimized
              />
            </span>
            <span className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
              {name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
