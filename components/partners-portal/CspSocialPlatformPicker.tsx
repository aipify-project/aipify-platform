"use client";

import Image from "next/image";
import { Check } from "lucide-react";
import { CSP_SOCIAL_PLATFORMS, type CspSocialPlatform } from "@/lib/certified-sales-partner/social-share";
import { SHARED_MARKETING_CHANNEL_BRAND_SRC } from "@/lib/shared-marketing/channel-brand-assets";

export type CspSocialPickerLabels = {
  legend: string;
  hint: string;
  selected: string;
  notSelected: string;
  /** platform id -> display name (platform names are not translated, but kept in i18n for consistency). */
  platforms: Record<CspSocialPlatform, string>;
};

/**
 * Multi-select visual platform picker (replaces a dropdown).
 * Uses shared marketing channel marks (temporary geometric brand marks — not official kits).
 * Selected = green outline + check + localized Selected text.
 */
export function CspSocialPlatformPicker({
  labels,
  value,
  onChange,
  disabled = false,
}: {
  labels: CspSocialPickerLabels;
  value: readonly CspSocialPlatform[];
  onChange: (next: CspSocialPlatform[]) => void;
  disabled?: boolean;
}) {
  const selected = new Set(value);

  function toggle(platform: CspSocialPlatform) {
    const next = new Set(selected);
    if (next.has(platform)) next.delete(platform);
    else next.add(platform);
    onChange(CSP_SOCIAL_PLATFORMS.filter((p) => next.has(p)));
  }

  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <legend className="text-sm font-medium text-[color:var(--aipify-text-primary)]">{labels.legend}</legend>
      <p className="mt-1 text-xs text-[color:var(--aipify-text-secondary)]">{labels.hint}</p>
      <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
        {CSP_SOCIAL_PLATFORMS.map((platform) => {
          const isSelected = selected.has(platform);
          const name = labels.platforms[platform];
          return (
            <li key={platform}>
              <button
                type="button"
                aria-pressed={isSelected}
                aria-label={name}
                onClick={() => toggle(platform)}
                className={`relative flex h-full w-full min-h-[72px] items-center gap-3 rounded-xl border-2 px-3 py-3 text-left text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-focus-ring)] focus-visible:ring-offset-2 disabled:opacity-60 ${
                  isSelected
                    ? "border-[#16A34A] bg-emerald-50 text-emerald-900"
                    : "border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] text-[color:var(--aipify-text-primary)] hover:border-[color:var(--aipify-border-strong)] hover:bg-[color:var(--aipify-surface-muted)]"
                }`}
              >
                {isSelected ? (
                  <span className="absolute right-2 top-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#16A34A] text-white">
                    <Check className="h-3.5 w-3.5" aria-hidden />
                    <span className="sr-only">{labels.selected}</span>
                  </span>
                ) : null}
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#F4F5F8]">
                  <Image
                    src={SHARED_MARKETING_CHANNEL_BRAND_SRC[platform]}
                    alt=""
                    width={40}
                    height={40}
                    className="h-10 w-10 object-cover"
                    unoptimized
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{name}</span>
                  <span className="mt-0.5 block text-xs font-medium text-[color:var(--aipify-text-secondary)]">
                    {isSelected ? labels.selected : labels.notSelected}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
