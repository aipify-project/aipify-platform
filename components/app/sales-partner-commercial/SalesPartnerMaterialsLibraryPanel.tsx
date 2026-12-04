"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Presentation,
  Upload,
} from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { SALES_PARTNER_PRIVATE_MATERIAL_CATEGORIES } from "@/lib/shared-marketing/private-storage-contract";

export type MaterialsLibraryLabels = {
  title: string;
  body: string;
  empty: string;
  isolated: string;
  uploadCta: string;
  uploadBlocked: string;
  preview: string;
  download: string;
  publish: string;
  withdraw: string;
  statusDraft: string;
  statusPublished: string;
  statusArchived: string;
  categoryLabel: string;
  storagePending: string;
  retry: string;
  categories: Record<(typeof SALES_PARTNER_PRIVATE_MATERIAL_CATEGORIES)[number], string>;
};

type MaterialRow = {
  id?: string;
  title?: string;
  status?: string;
  category?: string;
  original_filename?: string | null;
  mime_type?: string | null;
  byte_size?: number | null;
  updated_at?: string;
};

type Props = {
  labels: MaterialsLibraryLabels;
};

function statusKind(status: string): "waiting" | "completed" | "information" {
  if (status === "published") return "completed";
  if (status === "archived") return "information";
  return "waiting";
}

function CategoryIcon({ category }: { category: string }) {
  if (category === "presentation") return <Presentation className="h-4 w-4" aria-hidden />;
  if (category === "document_pdf" || category === "sales_material") {
    return <FileText className="h-4 w-4" aria-hidden />;
  }
  return <ImageIcon className="h-4 w-4" aria-hidden />;
}

export function SalesPartnerMaterialsLibraryPanel({ labels }: Props) {
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [materials, setMaterials] = useState<MaterialRow[]>([]);
  const [writesActivated, setWritesActivated] = useState(false);
  const [storageActivated, setStorageActivated] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setPhase("loading");
    try {
      const [matRes, regRes] = await Promise.all([
        fetch("/api/app/sales-partner/materials", { credentials: "same-origin", cache: "no-store" }),
        fetch("/api/shared-marketing/registry", { credentials: "same-origin", cache: "no-store" }),
      ]);
      const mat = (await matRes.json().catch(() => null)) as {
        materials?: MaterialRow[];
        writes_activated?: boolean;
      } | null;
      const reg = (await regRes.json().catch(() => null)) as {
        storageActivated?: boolean;
        privateStorageActivated?: boolean;
      } | null;
      setMaterials(Array.isArray(mat?.materials) ? mat.materials : []);
      setWritesActivated(Boolean(mat?.writes_activated));
      setStorageActivated(
        Boolean(reg?.privateStorageActivated ?? reg?.storageActivated),
      );
      setPhase("ready");
    } catch {
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const gated = !writesActivated || !storageActivated;

  const categoryOptions = useMemo(
    () =>
      SALES_PARTNER_PRIVATE_MATERIAL_CATEGORIES.map((key) => ({
        key,
        label: labels.categories[key],
      })),
    [labels.categories],
  );

  async function previewOrDownload(materialId: string, mode: "preview" | "download") {
    setBusyId(materialId);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/app/sales-partner/materials/storage?material_id=${encodeURIComponent(materialId)}`,
        { credentials: "same-origin", cache: "no-store" },
      );
      const body = (await res.json().catch(() => null)) as {
        signed_url?: string;
        error?: string;
      } | null;
      if (!res.ok || !body?.signed_url) {
        setNotice(body?.error === "storage_not_activated" ? labels.storagePending : labels.retry);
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <h2 className="font-semibold">{labels.title}</h2>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.body}</p>
        </div>
        <button
          type="button"
          disabled={gated}
          title={gated ? labels.uploadBlocked : labels.uploadCta}
          className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Upload className="h-4 w-4" aria-hidden />
          {labels.uploadCta}
        </button>
      </div>

      {gated ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          {labels.uploadBlocked}
        </p>
      ) : null}

      {phase === "loading" ? (
        <div className="flex min-h-[80px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      ) : null}

      {phase === "error" ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.retry}</p>
      ) : null}

      {phase === "ready" && materials.length === 0 ? (
        <div className="space-y-2 rounded-xl border border-dashed border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/30 px-4 py-4">
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.empty}</p>
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.isolated}</p>
        </div>
      ) : null}

      {phase === "ready" && materials.length > 0 ? (
        <ul className="space-y-3">
          {materials.map((row) => {
            const id = String(row.id ?? "");
            const status = String(row.status ?? "draft");
            const category = String(row.category ?? "sales_material");
            const statusLabel =
              status === "published"
                ? labels.statusPublished
                : status === "archived"
                  ? labels.statusArchived
                  : labels.statusDraft;
            return (
              <li
                key={id || row.title}
                className={`${AppLayoutClasses.card} flex flex-wrap items-center justify-between gap-3`}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[color:var(--aipify-companion-purple)]/10 text-[color:var(--aipify-companion-purple)]">
                    <CategoryIcon category={category} />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-medium">{row.title || "—"}</p>
                    <p className="text-xs text-[color:var(--aipify-text-muted)]">
                      {labels.categoryLabel}:{" "}
                      {labels.categories[
                        category as (typeof SALES_PARTNER_PRIVATE_MATERIAL_CATEGORIES)[number]
                      ] ?? category}
                      {row.original_filename ? ` · ${row.original_filename}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <AipifyStatusBadge kind={statusKind(status)} label={statusLabel} />
                  <button
                    type="button"
                    disabled={!id || busyId === id || gated}
                    onClick={() => void previewOrDownload(id, "preview")}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[color:var(--aipify-border)] bg-white px-2.5 text-xs font-medium disabled:opacity-50"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden />
                    {labels.preview}
                  </button>
                  <button
                    type="button"
                    disabled={!id || busyId === id || gated || status !== "published"}
                    onClick={() => void previewOrDownload(id, "download")}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[color:var(--aipify-border)] bg-white px-2.5 text-xs font-medium disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden />
                    {labels.download}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      {notice ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
          {notice}
        </p>
      ) : null}

      <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.isolated}</p>
      {/* Category options reserved for upload dialog once storage YES unlocks writes */}
      <span className="sr-only">{categoryOptions.map((c) => c.label).join(", ")}</span>
    </div>
  );
}
