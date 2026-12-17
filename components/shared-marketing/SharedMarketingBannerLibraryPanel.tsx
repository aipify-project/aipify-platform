"use client";

import { useEffect, useState } from "react";
import { ImagePlus, Upload } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  SHARED_MARKETING_FORMATS,
  type SharedMarketingChannelKey,
  type SharedMarketingFormatKey,
} from "@/lib/shared-marketing";
import { SharedMarketingChannelTiles } from "@/components/shared-marketing/SharedMarketingChannelTiles";
import { SharedMarketingFormatTiles } from "@/components/shared-marketing/SharedMarketingFormatTiles";

export type SharedMarketingBannerLibraryLabels = {
  title: string;
  subtitle: string;
  channelsTitle: string;
  formatsTitle: string;
  uploadTitle: string;
  uploadHint: string;
  createPackage: string;
  writesBlocked: string;
  formatReadyNote: string;
  emptyCampaigns: string;
  programKindLabel: string;
};

type RegistryPayload = {
  writesActivated?: boolean;
  publishActivated?: boolean;
  storageActivated?: boolean;
  notes?: { formatReadyIsNotExternalApproval?: boolean };
};

type Props = {
  labels: SharedMarketingBannerLibraryLabels;
  /** tenant_commercial | growth_partners_csp | aipify_owned — display only */
  programKind: string;
};

/**
 * Reusable banner library shell for Platform / merchant / (admin half of) seller flows.
 * Writers stay fail-closed until Agent 4 YES flips SHARED_MARKETING_* flags.
 */
export function SharedMarketingBannerLibraryPanel({ labels, programKind }: Props) {
  const [channels, setChannels] = useState<SharedMarketingChannelKey[]>([]);
  const [format, setFormat] = useState<SharedMarketingFormatKey | null>(
    SHARED_MARKETING_FORMATS[0]?.key ?? null,
  );
  const [writesActivated, setWritesActivated] = useState(false);
  const [storageActivated, setStorageActivated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/shared-marketing/registry", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as RegistryPayload | null;
        if (cancelled || !data) return;
        setWritesActivated(Boolean(data.writesActivated));
        setStorageActivated(Boolean(data.storageActivated));
      } catch {
        /* fail-closed UI defaults */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const gated = !writesActivated || !storageActivated;

  function toggleChannel(key: SharedMarketingChannelKey) {
    setChannels((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      if (format && next.length > 0) {
        const stillValid = SHARED_MARKETING_FORMATS.some(
          (entry) =>
            entry.key === format &&
            entry.recommendedChannels.some((channel) => next.includes(channel)),
        );
        if (!stillValid) {
          const first = SHARED_MARKETING_FORMATS.find((entry) =>
            entry.recommendedChannels.some((channel) => next.includes(channel)),
          );
          setFormat(first?.key ?? null);
        }
      }
      return next;
    });
  }

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[color:var(--aipify-companion-purple)]/10 text-[color:var(--aipify-companion-purple)]">
            <ImagePlus className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-xl font-semibold text-[color:var(--aipify-text-primary)]">
              {labels.title}
            </h2>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.subtitle}</p>
          </div>
          <AipifyStatusBadge
            kind={gated ? "waiting" : "completed"}
            label={gated ? labels.writesBlocked : labels.createPackage}
          />
        </div>
        <p className="text-xs text-[color:var(--aipify-text-muted)]">
          {labels.programKindLabel}
          <span className="sr-only"> ({programKind})</span>
        </p>
      </header>

      <section className="space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-4">
        <h3 className="text-sm font-semibold">{labels.channelsTitle}</h3>
        <SharedMarketingChannelTiles
          selected={channels}
          onToggle={toggleChannel}
          disabled={false}
          groupLabel={labels.channelsTitle}
        />
      </section>

      <section className="space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-4">
        <h3 className="text-sm font-semibold">{labels.formatsTitle}</h3>
        <SharedMarketingFormatTiles
          selected={format}
          onSelect={setFormat}
          disabled={false}
          channels={channels}
          groupLabel={labels.formatsTitle}
        />
        <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.formatReadyNote}</p>
      </section>

      <section
        className={`rounded-2xl border-2 border-dashed px-4 py-8 text-center ${
          gated
            ? "border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/40"
            : "border-[color:var(--aipify-companion-purple)]/40 bg-white"
        }`}
      >
        <Upload
          className="mx-auto h-8 w-8 text-[color:var(--aipify-companion-purple)]"
          aria-hidden
        />
        <p className="mt-3 text-sm font-medium">{labels.uploadTitle}</p>
        <p className="mt-1 text-xs text-[color:var(--aipify-text-muted)]">{labels.uploadHint}</p>
        <button
          type="button"
          disabled={gated}
          title={gated ? labels.writesBlocked : labels.createPackage}
          className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          <ImagePlus className="h-4 w-4" aria-hidden />
          {labels.createPackage}
        </button>
        {gated ? (
          <p className="mt-3 text-xs text-amber-800" role="status">
            {labels.writesBlocked}
          </p>
        ) : null}
      </section>

      <section className="rounded-2xl border border-[color:var(--aipify-border)] bg-white px-4 py-6">
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.emptyCampaigns}</p>
      </section>
    </div>
  );
}
