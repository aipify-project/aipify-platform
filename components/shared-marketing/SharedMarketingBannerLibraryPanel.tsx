"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, Upload } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  SHARED_MARKETING_FORMATS,
  getSharedMarketingFormat,
  type SharedMarketingChannelKey,
  type SharedMarketingFormatKey,
} from "@/lib/shared-marketing";
import {
  programKindDisplayKey,
  resolveSharedMarketingCustomerNotice,
  type SharedMarketingPackageRow,
  type SharedMarketingPackagesResponse,
} from "@/lib/shared-marketing/packages";
import { SharedMarketingChannelTiles } from "@/components/shared-marketing/SharedMarketingChannelTiles";
import { SharedMarketingFormatTiles } from "@/components/shared-marketing/SharedMarketingFormatTiles";
import {
  SharedMarketingSellerCampaignShelf,
  type SharedMarketingSellerCampaign,
} from "@/components/shared-marketing/SharedMarketingSellerCampaignShelf";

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
  programTenant: string;
  programGrowth: string;
  programAipify: string;
  noticeCorePending: string;
  noticeWriterClosed: string;
  noticeStorageClosed: string;
  noticePublishClosed: string;
  noticeEmptyVerified: string;
  noticeUnavailable: string;
  dimensionMismatch: string;
  dimensionOk: string;
  campaignsTitle: string;
  statusDraft: string;
  statusPublished: string;
  statusWithdrawn: string;
  shelf: {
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
};

type RegistryPayload = {
  writesActivated?: boolean;
  publishActivated?: boolean;
  storageActivated?: boolean;
};

type Props = {
  labels: SharedMarketingBannerLibraryLabels;
  /** tenant_commercial | growth_partners_csp | aipify_owned */
  programKind: string;
};

function readImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      URL.revokeObjectURL(url);
      resolve(width > 0 && height > 0 ? { width, height } : null);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function packageToCampaign(row: SharedMarketingPackageRow): SharedMarketingSellerCampaign {
  const asset = row.assets[0];
  const channels = (asset?.channels?.length
    ? asset.channels
    : (["website"] as SharedMarketingChannelKey[])) as SharedMarketingChannelKey[];
  const readyEntry = channels
    .map((ch) => row.channelReady?.[ch])
    .find((r) => r?.ready);
  return {
    id: row.id,
    title: row.title,
    productName: row.productKey || row.title,
    message: row.description || row.title,
    salesCopy:
      row.locales.find((l) => l.locale === row.defaultLocale)?.approvedBody ||
      row.description ||
      row.title,
    personalLink: null,
    imageUrl: asset?.downloadUrl || asset?.previewHint || null,
    language: row.defaultLocale || "—",
    channels,
    channelReady: Boolean(readyEntry?.ready) && row.status === "published",
  };
}

/**
 * Reusable banner library for Platform / merchant admin.
 * Reads packages from Core contract; writers stay fail-closed until Agent 4 YES.
 */
export function SharedMarketingBannerLibraryPanel({ labels, programKind }: Props) {
  const [channels, setChannels] = useState<SharedMarketingChannelKey[]>([]);
  const [format, setFormat] = useState<SharedMarketingFormatKey | null>(
    SHARED_MARKETING_FORMATS[0]?.key ?? null,
  );
  const [writesActivated, setWritesActivated] = useState(false);
  const [publishActivated, setPublishActivated] = useState(false);
  const [storageActivated, setStorageActivated] = useState(false);
  const [packages, setPackages] = useState<SharedMarketingPackageRow[]>([]);
  const [persisted, setPersisted] = useState(false);
  const [noticeCode, setNoticeCode] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [dimensionMessage, setDimensionMessage] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadState("loading");
      try {
        const [regRes, pkgRes] = await Promise.all([
          fetch("/api/shared-marketing/registry", {
            credentials: "same-origin",
            cache: "no-store",
          }),
          fetch(
            `/api/shared-marketing/packages?programKind=${encodeURIComponent(programKind)}`,
            { credentials: "same-origin", cache: "no-store" },
          ),
        ]);
        const reg = (await regRes.json().catch(() => null)) as RegistryPayload | null;
        const pkg = (await pkgRes.json().catch(() => null)) as SharedMarketingPackagesResponse | null;
        if (cancelled) return;
        if (reg) {
          setWritesActivated(Boolean(reg.writesActivated));
          setPublishActivated(Boolean(reg.publishActivated));
          setStorageActivated(Boolean(reg.storageActivated));
        }
        if (!pkgRes.ok || !pkg) {
          setLoadError(pkg?.error || "unavailable");
          setPackages([]);
          setLoadState("unavailable");
          return;
        }
        setWritesActivated(Boolean(pkg.writesActivated ?? reg?.writesActivated));
        setPublishActivated(Boolean(pkg.publishActivated));
        setStorageActivated(Boolean(pkg.storageActivated));
        setPersisted(Boolean(pkg.persisted));
        setNoticeCode(pkg.notice ?? null);
        setPackages(Array.isArray(pkg.packages) ? pkg.packages : []);
        setLoadError(null);
        setLoadState("ready");
      } catch {
        if (!cancelled) {
          setLoadError("unavailable");
          setLoadState("unavailable");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [programKind]);

  const gated = !writesActivated || !storageActivated;

  const customerNotice = resolveSharedMarketingCustomerNotice({
    notice: noticeCode,
    error: loadError,
    persisted,
    writesActivated,
    storageActivated,
    publishActivated,
    packageCount: packages.length,
  });

  const noticeText = useMemo(() => {
    switch (customerNotice) {
      case "core_pending":
        return labels.noticeCorePending;
      case "writer_closed":
        return labels.noticeWriterClosed;
      case "storage_closed":
        return labels.noticeStorageClosed;
      case "publish_closed":
        return labels.noticePublishClosed;
      case "unavailable":
        return labels.noticeUnavailable;
      default:
        return labels.noticeEmptyVerified;
    }
  }, [customerNotice, labels]);

  const programDisplay = useMemo(() => {
    const key = programKindDisplayKey(programKind);
    if (key === "tenant") return labels.programTenant;
    if (key === "growth") return labels.programGrowth;
    if (key === "aipify") return labels.programAipify;
    return labels.programKindLabel;
  }, [programKind, labels]);

  const publishedCampaigns = useMemo(
    () =>
      packages
        .filter((p) => p.status === "published")
        .map(packageToCampaign),
    [packages],
  );

  const draftCount = packages.filter((p) => p.status === "draft").length;

  function toggleChannel(key: SharedMarketingChannelKey) {
    setChannels((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  async function onFilesSelected(files: FileList | null) {
    setDimensionMessage(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    if (!files?.length || !format) return;
    const file = files[0];
    const dims = await readImageDimensions(file);
    const expected = getSharedMarketingFormat(format);
    if (!dims || !expected) {
      setDimensionMessage(labels.dimensionMismatch);
      return;
    }
    if (dims.width !== expected.widthPx || dims.height !== expected.heightPx) {
      setDimensionMessage(
        `${labels.dimensionMismatch} (${dims.width}×${dims.height} ≠ ${expected.widthPx}×${expected.heightPx})`,
      );
      return;
    }
    setDimensionMessage(labels.dimensionOk);
    setPreviewUrl(URL.createObjectURL(file));
    // Upload stays gated — local preview only until writers/storage YES.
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
          {labels.programKindLabel}: {programDisplay}
        </p>
      </header>

      <p className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3 text-sm text-[color:var(--aipify-text-secondary)]" role="status">
        {noticeText}
      </p>

      <section className="space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-4">
        <h3 className="text-sm font-semibold">{labels.channelsTitle}</h3>
        <SharedMarketingChannelTiles
          selected={channels}
          onToggle={toggleChannel}
          disabled={false}
        />
      </section>

      <section className="space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-4">
        <h3 className="text-sm font-semibold">{labels.formatsTitle}</h3>
        <SharedMarketingFormatTiles
          selected={format}
          onSelect={(key) => {
            setFormat(key);
            setDimensionMessage(null);
          }}
          disabled={false}
        />
        <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.formatReadyNote}</p>
      </section>

      <section
        className={`rounded-2xl border-2 border-dashed px-4 py-8 text-center ${
          gated
            ? "border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/40"
            : "border-[color:var(--aipify-companion-purple)]/40 bg-white"
        }`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void onFilesSelected(e.dataTransfer.files);
        }}
      >
        <Upload
          className="mx-auto h-8 w-8 text-[color:var(--aipify-companion-purple)]"
          aria-hidden
        />
        <p className="mt-3 text-sm font-medium">{labels.uploadTitle}</p>
        <p className="mt-1 text-xs text-[color:var(--aipify-text-muted)]">{labels.uploadHint}</p>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(e) => void onFilesSelected(e.target.files)}
        />
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium"
          >
            {labels.uploadTitle}
          </button>
          <button
            type="button"
            disabled={gated}
            title={gated ? labels.writesBlocked : labels.createPackage}
            className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            <ImagePlus className="h-4 w-4" aria-hidden />
            {labels.createPackage}
          </button>
        </div>
        {dimensionMessage ? (
          <p className="mt-3 text-xs text-[color:var(--aipify-text-secondary)]" role="status">
            {dimensionMessage}
          </p>
        ) : null}
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
          <img
            src={previewUrl}
            alt=""
            className="mx-auto mt-4 max-h-40 rounded-lg border border-[color:var(--aipify-border)] object-contain"
          />
        ) : null}
        {gated ? (
          <p className="mt-3 text-xs text-amber-800" role="status">
            {labels.writesBlocked}
          </p>
        ) : null}
      </section>

      <section className="space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">{labels.campaignsTitle}</h3>
          {draftCount > 0 ? (
            <AipifyStatusBadge kind="waiting" label={`${labels.statusDraft}: ${draftCount}`} />
          ) : null}
        </div>
        {packages.length === 0 ? (
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.emptyCampaigns}</p>
        ) : (
          <ul className="space-y-2">
            {packages.map((pkg) => (
              <li
                key={pkg.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{pkg.title}</p>
                  <p className="text-xs text-[color:var(--aipify-text-muted)]">
                    {pkg.productKey} · {pkg.defaultLocale}
                  </p>
                </div>
                <AipifyStatusBadge
                  kind={
                    pkg.status === "published"
                      ? "completed"
                      : pkg.status === "withdrawn"
                        ? "needs_attention"
                        : "waiting"
                  }
                  label={
                    pkg.status === "published"
                      ? labels.statusPublished
                      : pkg.status === "withdrawn"
                        ? labels.statusWithdrawn
                        : labels.statusDraft
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <SharedMarketingSellerCampaignShelf
        loadState={loadState}
        campaigns={publishedCampaigns}
        labels={labels.shelf}
      />
    </div>
  );
}
