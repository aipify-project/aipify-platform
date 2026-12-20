"use client";

import { useEffect, useState } from "react";
import { Download, Eye, ImagePlus, Upload } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyLoader } from "@/components/ui/aipify-loader";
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
  preview: string;
  download: string;
  retry: string;
  unavailable: string;
  statusPublished: string;
  statusDraft: string;
};

type BannerRow = {
  id: string;
  title: string;
  status: string;
  assetPath: string | null;
};

type Props = {
  labels: SharedMarketingBannerLibraryLabels;
  /** tenant_commercial | growth_partners_csp | aipify_owned */
  programKind: string;
};

function isMerchantProgram(programKind: string): boolean {
  return programKind === "tenant_commercial";
}

function isBannerLike(row: Record<string, unknown>, merchant: boolean): boolean {
  const category = String(row.category ?? "").toLowerCase();
  const type = String(row.material_type ?? row.materialType ?? row.type ?? "").toLowerCase();
  const mime = String(row.mime_type ?? row.mime_hint ?? row.mimeHint ?? "").toLowerCase();
  if (merchant) {
    return category === "campaign_image" || category === "product_image" || mime.startsWith("image/");
  }
  return (
    type === "banner" ||
    category === "banner" ||
    category === "banners" ||
    category === "social" ||
    category === "product_images" ||
    mime.startsWith("image/")
  );
}

function mapBannerRows(raw: unknown, merchant: boolean): BannerRow[] {
  if (!Array.isArray(raw)) return [];
  const out: BannerRow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (!isBannerLike(row, merchant)) continue;
    const id = typeof row.id === "string" ? row.id : "";
    const title = typeof row.title === "string" ? row.title.trim() : "";
    if (!id || !title) continue;
    out.push({
      id,
      title,
      status: typeof row.status === "string" ? row.status : row.published === true ? "published" : "draft",
      assetPath: typeof row.original_filename === "string" ? row.original_filename : null,
    });
  }
  return out;
}

/**
 * Banner library for Platform / merchant.
 * Lists the existing Core catalog. Writers stay fail-closed until authorized.
 */
export function SharedMarketingBannerLibraryPanel({ labels, programKind }: Props) {
  const merchant = isMerchantProgram(programKind);
  const [channels, setChannels] = useState<SharedMarketingChannelKey[]>([]);
  const [format, setFormat] = useState<SharedMarketingFormatKey | null>(
    SHARED_MARKETING_FORMATS[0]?.key ?? null,
  );
  const [writesActivated, setWritesActivated] = useState(false);
  const [storageActivated, setStorageActivated] = useState(false);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [rows, setRows] = useState<BannerRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadCatalog() {
    setPhase("loading");
    setNotice(null);
    try {
      const endpoint = merchant
        ? "/api/app/sales-partner/materials"
        : "/api/platform/sellers/materials";
      const res = await fetch(endpoint, { credentials: "same-origin", cache: "no-store" });
      const data = (await res.json().catch(() => null)) as {
        found?: boolean;
        materials?: unknown[];
        writes_activated?: boolean;
        storage_activated?: boolean;
        notice?: string;
      } | null;
      if (
        !res.ok ||
        data?.found === false ||
        data?.notice === "tenant_materials_unconfigured"
      ) {
        setPhase("error");
        setRows([]);
        return;
      }
      setRows(mapBannerRows(data?.materials, merchant));
      setWritesActivated(data?.writes_activated === true);
      if (!merchant && typeof data?.storage_activated === "boolean") {
        setStorageActivated(data.storage_activated);
      }
      setPhase("ready");
    } catch {
      setPhase("error");
      setRows([]);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/shared-marketing/registry", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          storageActivated?: boolean;
          privateStorageActivated?: boolean;
        } | null;
        if (cancelled || !data) return;
        if (merchant) {
          setStorageActivated(Boolean(data.privateStorageActivated));
        }
      } catch {
        /* fail-closed UI defaults */
      }
    })();
    void loadCatalog();
    return () => {
      cancelled = true;
    };
    // Load once per program surface.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [programKind]);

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

  async function previewOrDownload(row: BannerRow, mode: "preview" | "download") {
    setBusyId(row.id);
    setNotice(null);
    try {
      const endpoint = merchant
        ? `/api/app/sales-partner/materials/storage?material_id=${encodeURIComponent(row.id)}`
        : `/api/platform/sellers/materials/storage?material_id=${encodeURIComponent(row.id)}`;
      const res = await fetch(endpoint, { credentials: "same-origin", cache: "no-store" });
      const body = (await res.json().catch(() => null)) as { signed_url?: string; error?: string } | null;
      if (!res.ok || !body?.signed_url) {
        setNotice(body?.error === "storage_not_activated" ? labels.writesBlocked : labels.retry);
        return;
      }
      if (mode === "preview") {
        window.open(body.signed_url, "_blank", "noopener,noreferrer");
      } else {
        const a = document.createElement("a");
        a.href = body.signed_url;
        a.rel = "noopener noreferrer";
        a.download = "";
        a.click();
      }
    } finally {
      setBusyId(null);
    }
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

      <section className="space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white px-4 py-6">
        {phase === "loading" ? (
          <div className="flex min-h-[80px] items-center justify-center">
            <AipifyLoader centered />
          </div>
        ) : null}
        {phase === "error" ? (
          <div className="space-y-3">
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.unavailable}</p>
            <button
              type="button"
              className="inline-flex min-h-10 items-center rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm font-medium"
              onClick={() => void loadCatalog()}
            >
              {labels.retry}
            </button>
          </div>
        ) : null}
        {phase === "ready" && rows.length === 0 ? (
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.emptyCampaigns}</p>
        ) : null}
        {phase === "ready" && rows.length > 0 ? (
          <ul className="space-y-3">
            {rows.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color:var(--aipify-border)] px-3 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{row.title}</p>
                  {row.assetPath ? (
                    <p className="truncate text-xs text-[color:var(--aipify-text-muted)]">{row.assetPath}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <AipifyStatusBadge
                    kind={row.status === "published" ? "completed" : "waiting"}
                    label={row.status === "published" ? labels.statusPublished : labels.statusDraft}
                  />
                  <button
                    type="button"
                    disabled={busyId === row.id}
                    onClick={() => void previewOrDownload(row, "preview")}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[color:var(--aipify-border)] bg-white px-2.5 text-xs font-medium disabled:opacity-50"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden />
                    {labels.preview}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === row.id}
                    onClick={() => void previewOrDownload(row, "download")}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[color:var(--aipify-border)] bg-white px-2.5 text-xs font-medium disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden />
                    {labels.download}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        {notice ? (
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{notice}</p>
        ) : null}
      </section>
    </div>
  );
}
