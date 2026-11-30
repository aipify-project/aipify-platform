"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { Check, Copy, Download, Link2, Share2 } from "lucide-react";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  SHARED_MARKETING_CHANNELS,
  type SharedMarketingChannelKey,
} from "@/lib/shared-marketing";
import { SHARED_MARKETING_CHANNEL_BRAND_SRC } from "@/lib/shared-marketing/channel-brand-assets";
import { SharedMarketingChannelTiles } from "@/components/shared-marketing/SharedMarketingChannelTiles";

export type SharedMarketingSellerCampaign = {
  id: string;
  title: string;
  productName: string;
  message: string;
  salesCopy: string;
  personalLink: string | null;
  imageUrl: string | null;
  language: string;
  channels: SharedMarketingChannelKey[];
  /** True only when Core marks format-validated + published for placement. */
  channelReady: boolean;
};

export type SharedMarketingSellerCampaignShelfLabels = {
  title: string;
  subtitle: string;
  emptyTitle: string;
  emptyBody: string;
  download: string;
  copyText: string;
  copyLink: string;
  share: string;
  channelReady: string;
  channelPending: string;
  personalLinkMissing: string;
  copied: string;
  shareUnavailable: string;
};

type Props = {
  labels: SharedMarketingSellerCampaignShelfLabels;
  campaigns: SharedMarketingSellerCampaign[];
  /** When unknown, do not invent zero campaigns as success. */
  loadState: "loading" | "ready" | "unavailable";
};

/**
 * Personal seller campaign shelf — same channel marks as admin library.
 * Never invents published packages; actions operate only on real campaign data.
 */
export function SharedMarketingSellerCampaignShelf({
  labels,
  campaigns,
  loadState,
}: Props) {
  const [filter, setFilter] = useState<SharedMarketingChannelKey[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const visible = useMemo(() => {
    if (filter.length === 0) return campaigns;
    return campaigns.filter((c) => c.channels.some((ch) => filter.includes(ch)));
  }, [campaigns, filter]);

  function toggleChannel(key: SharedMarketingChannelKey) {
    setFilter((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  async function copyValue(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(labels.copied);
      window.setTimeout(() => setNotice(null), 1600);
    } catch {
      setNotice(null);
    }
  }

  async function shareCampaign(campaign: SharedMarketingSellerCampaign) {
    const url = campaign.personalLink;
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      (url || campaign.salesCopy)
    ) {
      try {
        await navigator.share({
          title: campaign.title,
          text: campaign.salesCopy,
          url: url ?? undefined,
        });
        return;
      } catch {
        /* fall through */
      }
    }
    if (url) {
      await copyValue(url);
      return;
    }
    if (campaign.salesCopy) {
      await copyValue(campaign.salesCopy);
      return;
    }
    setNotice(labels.shareUnavailable);
  }

  return (
    <section className="space-y-4 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.title}
        </h2>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.subtitle}</p>
      </div>

      <SharedMarketingChannelTiles
        selected={filter}
        onToggle={toggleChannel}
        disabled={loadState === "loading"}
      />

      {loadState === "loading" ? (
        <p className="text-sm text-[color:var(--aipify-text-muted)]" role="status">
          …
        </p>
      ) : null}

      {loadState === "unavailable" ? (
        <div className="rounded-xl border border-dashed border-[color:var(--aipify-border)] px-4 py-6 text-sm text-[color:var(--aipify-text-secondary)]">
          <p className="font-medium text-[color:var(--aipify-text-primary)]">{labels.emptyTitle}</p>
          <p className="mt-1">{labels.emptyBody}</p>
        </div>
      ) : null}

      {loadState === "ready" && visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[color:var(--aipify-border)] px-4 py-6 text-sm text-[color:var(--aipify-text-secondary)]">
          <p className="font-medium text-[color:var(--aipify-text-primary)]">{labels.emptyTitle}</p>
          <p className="mt-1">{labels.emptyBody}</p>
        </div>
      ) : null}

      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {visible.map((campaign) => {
          const primaryChannel = campaign.channels[0] ?? "website";
          const channelMeta =
            SHARED_MARKETING_CHANNELS.find((c) => c.key === primaryChannel) ??
            SHARED_MARKETING_CHANNELS[SHARED_MARKETING_CHANNELS.length - 1];
          return (
            <li
              key={campaign.id}
              className="flex flex-col gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-white p-3"
            >
              <div className="flex gap-3">
                <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/40">
                  {campaign.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- campaign assets may be signed URLs
                    <img
                      src={campaign.imageUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Image
                      src={SHARED_MARKETING_CHANNEL_BRAND_SRC[primaryChannel]}
                      alt=""
                      width={72}
                      height={24}
                      className="h-5 w-auto object-contain"
                      unoptimized
                    />
                    <span className="text-xs text-[color:var(--aipify-text-muted)]">
                      {channelMeta.displayName} · {campaign.language}
                    </span>
                  </div>
                  <p className="truncate text-sm font-semibold">{campaign.productName}</p>
                  <p className="line-clamp-2 text-xs text-[color:var(--aipify-text-secondary)]">
                    {campaign.message}
                  </p>
                  <AipifyStatusBadge
                    kind={campaign.channelReady ? "completed" : "waiting"}
                    label={
                      campaign.channelReady ? labels.channelReady : labels.channelPending
                    }
                  />
                </div>
              </div>

              <div className="mt-auto flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!campaign.imageUrl}
                  onClick={() => {
                    if (!campaign.imageUrl) return;
                    window.open(campaign.imageUrl, "_blank", "noopener,noreferrer");
                  }}
                  className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download className="h-4 w-4" aria-hidden />
                  {labels.download}
                </button>
                <button
                  type="button"
                  disabled={!campaign.salesCopy}
                  onClick={() => void copyValue(campaign.salesCopy)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Copy className="h-4 w-4" aria-hidden />
                  {labels.copyText}
                </button>
                <button
                  type="button"
                  disabled={!campaign.personalLink}
                  onClick={() => {
                    if (!campaign.personalLink) {
                      setNotice(labels.personalLinkMissing);
                      return;
                    }
                    void copyValue(campaign.personalLink);
                  }}
                  className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Link2 className="h-4 w-4" aria-hidden />
                  {labels.copyLink}
                </button>
                <button
                  type="button"
                  onClick={() => void shareCampaign(campaign)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border-2 border-[#16954B] bg-white px-3 text-sm font-medium"
                >
                  {campaign.channelReady ? (
                    <Check className="h-4 w-4 text-[#16954B]" aria-hidden />
                  ) : (
                    <Share2 className="h-4 w-4" aria-hidden />
                  )}
                  {labels.share}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {notice ? (
        <p className="text-xs text-[color:var(--aipify-text-muted)]" role="status">
          {notice}
        </p>
      ) : null}
    </section>
  );
}
