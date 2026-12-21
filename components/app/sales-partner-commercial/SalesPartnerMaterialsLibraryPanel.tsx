"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

async function fileSha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function fileMagicPrefixB64(file: File): Promise<string> {
  const prefix = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  let binary = "";
  for (const byte of prefix) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function guessCategory(file: File): (typeof SALES_PARTNER_PRIVATE_MATERIAL_CATEGORIES)[number] {
  const mime = (file.type || "").toLowerCase();
  const name = file.name.toLowerCase();
  if (mime === "application/pdf" || name.endsWith(".pdf")) return "document_pdf";
  if (
    mime.includes("presentation") ||
    name.endsWith(".ppt") ||
    name.endsWith(".pptx") ||
    name.endsWith(".key")
  ) {
    return "presentation";
  }
  if (mime.startsWith("image/")) return "campaign_image";
  return "sales_material";
}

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
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    setPhase("loading");
    try {
      const [matRes, regRes] = await Promise.all([
        fetch("/api/app/sales-partner/materials", { credentials: "same-origin", cache: "no-store" }),
        fetch("/api/shared-marketing/registry", { credentials: "same-origin", cache: "no-store" }),
      ]);
      if (!matRes.ok) {
        setPhase("error");
        return;
      }
      const mat = (await matRes.json().catch(() => null)) as {
        found?: boolean;
        materials?: MaterialRow[];
        writes_activated?: boolean;
      } | null;
      if (mat?.found === false) {
        setPhase("error");
        return;
      }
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

  async function publishMaterial(materialId: string) {
    if (!materialId || gated) return;
    setBusyId(materialId);
    setNotice(null);
    try {
      const res = await fetch("/api/app/sales-partner/materials", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish",
          material_id: materialId,
          confirmation: true,
          idempotency_key: `publish:${materialId}:${Date.now()}`,
        }),
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !body?.ok) {
        setNotice(labels.retry);
        return;
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function uploadFile(file: File) {
    if (gated || uploading) return;
    setUploading(true);
    setNotice(null);
    try {
      const title = file.name.replace(/\.[^.]+$/, "").slice(0, 200) || file.name.slice(0, 200);
      const category = guessCategory(file);
      const upsertRes = await fetch("/api/app/sales-partner/materials", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert",
          title,
          body: "",
          external_url: null,
          idempotency_key: `upsert:${file.name}:${file.size}:${Date.now()}`,
        }),
      });
      const upsertBody = (await upsertRes.json().catch(() => null)) as {
        ok?: boolean;
        material_id?: string | null;
        error?: string;
      } | null;
      const materialId = upsertBody?.material_id ?? null;
      if (!upsertRes.ok || !upsertBody?.ok || !materialId) {
        setNotice(
          upsertBody?.error === "materials_writes_not_activated"
            ? labels.storagePending
            : labels.uploadBlocked,
        );
        return;
      }

      const magic = await fileMagicPrefixB64(file);
      const intent = await fetch("/api/app/sales-partner/materials/storage", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          material_id: materialId,
          category,
          filename: file.name,
          mime: file.type || "application/octet-stream",
          byte_length: file.size,
          magic_prefix_b64: magic,
        }),
      });
      const intentBody = (await intent.json().catch(() => null)) as {
        signed_url?: string;
        path?: string;
        error?: string;
      } | null;
      if (!intent.ok || !intentBody?.signed_url || !intentBody.path) {
        setNotice(
          intentBody?.error === "storage_not_activated" || intentBody?.error === "materials_writes_not_activated"
            ? labels.storagePending
            : labels.uploadBlocked,
        );
        return;
      }

      const put = await fetch(intentBody.signed_url, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!put.ok) {
        setNotice(labels.retry);
        return;
      }

      const checksum = await fileSha256Hex(file);
      const attach = await fetch("/api/app/sales-partner/materials", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "attach_file",
          material_id: materialId,
          category,
          storage_path: intentBody.path,
          original_filename: file.name.slice(0, 240),
          mime_type: file.type || "application/octet-stream",
          byte_size: file.size,
          checksum_sha256: checksum,
          idempotency_key: `attach:${materialId}:${checksum}`,
        }),
      });
      const attachBody = (await attach.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!attach.ok || !attachBody?.ok) {
        setNotice(labels.retry);
        return;
      }

      await load();
    } catch {
      setNotice(labels.retry);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <h2 className="font-semibold">{labels.title}</h2>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.body}</p>
        </div>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            className="sr-only"
            disabled={gated || uploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void uploadFile(file);
            }}
          />
          <button
            type="button"
            disabled={gated || uploading}
            title={gated ? labels.uploadBlocked : labels.uploadCta}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Upload className="h-4 w-4" aria-hidden />
            {labels.uploadCta}
          </button>
        </div>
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
        <div className="space-y-3">
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.retry}</p>
          <button
            type="button"
            className="inline-flex min-h-10 items-center rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm font-medium"
            onClick={() => void load()}
          >
            {labels.retry}
          </button>
        </div>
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
                  {status === "draft" ? (
                    <button
                      type="button"
                      disabled={!id || busyId === id || gated}
                      onClick={() => void publishMaterial(id)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-emerald-500 bg-white px-2.5 text-xs font-medium text-emerald-700 disabled:opacity-50"
                    >
                      {labels.publish}
                    </button>
                  ) : null}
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
