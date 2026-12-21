"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  isMarketingMaterialsStorageActivated,
  isMarketingMaterialsWritesActivated,
} from "@/lib/marketing-materials/activation-gates";
import {
  MARKETING_BANNER_ALL_PRESETS,
  formatBannerDimensionsLabel,
  matchBannerFormat,
} from "@/lib/marketing-materials/banner-formats";
import {
  buildMarketingBannerPacks,
  isValidHttpsUrl,
  readImageDimensionsFromFile,
} from "@/lib/marketing-materials/banner-packs";
import {
  MARKETING_MATERIALS_ENTERPRISE_PROGRAMS_ACTIVATED,
  MARKETING_MATERIALS_PLATFORM_TABS,
  MARKETING_MATERIALS_SIGNED_URL_TTL_SECONDS,
  type MarketingMaterialType,
  type MarketingMaterialsPlatformTab,
} from "@/lib/marketing-materials/constants";
import { isMarketingMaterialsPublicEmbedActivated } from "@/lib/marketing-materials/embed-delivery";
import type { MarketingMaterialsLabels } from "@/lib/marketing-materials/labels";
import {
  getMarketingMaterialLocaleDefinitions,
  listActiveMarketingMaterialLocales,
} from "@/lib/marketing-materials/material-locales";
import {
  buildOverviewFromMaterials,
  parseMarketingMaterialList,
} from "@/lib/marketing-materials/parse";
import { marketingMaterialsProductDisplayName } from "@/lib/marketing-materials/product-names";
import { MARKETING_MATERIALS_STORAGE } from "@/lib/marketing-materials/storage-contract";
import type { MarketingMaterialRecord } from "@/lib/marketing-materials/types";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";

type Props = {
  labels: MarketingMaterialsLabels;
  locale: string;
};

function statusKind(
  status: MarketingMaterialRecord["status"],
): "completed" | "waiting" | "needs_attention" {
  if (status === "published") return "completed";
  if (status === "withdrawn") return "needs_attention";
  return "waiting";
}

function fileToMagicPrefixB64(file: File): Promise<string> {
  return file.slice(0, 64).arrayBuffer().then((buf) => {
    const bytes = new Uint8Array(buf);
    let binary = "";
    for (const b of bytes) binary += String.fromCharCode(b);
    return btoa(binary);
  });
}

export function PlatformMarketingMaterialsCenter({ labels, locale }: Props) {
  const [tab, setTab] = useState<MarketingMaterialsPlatformTab>("overview");
  const [phase, setPhase] = useState<"loading" | "ready" | "error" | "forbidden">("loading");
  const [materials, setMaterials] = useState<MarketingMaterialRecord[]>([]);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [coreCounts, setCoreCounts] = useState<{
    banners: number;
    links: number;
    files: number;
    emails: number;
  } | null>(null);
  const [categories, setCategories] = useState<Array<{ key: string; title: string; active: boolean }>>(
    [],
  );
  const [categoriesPhase, setCategoriesPhase] = useState<"loading" | "ready" | "error">("loading");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftKey, setDraftKey] = useState("");
  const [draftCategory, setDraftCategory] = useState("links");
  const [draftAsset, setDraftAsset] = useState("https://");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftAudience, setDraftAudience] = useState("");
  const [draftSubject, setDraftSubject] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftLocales, setDraftLocales] = useState<string[]>([locale]);
  const [draftType, setDraftType] = useState<MarketingMaterialType>("link");
  const [draftPresetId, setDraftPresetId] = useState<string>("1200x628");
  const [pendingDims, setPendingDims] = useState<{ width: number; height: number } | null>(null);
  const [dimMismatch, setDimMismatch] = useState(false);
  const [categoryKey, setCategoryKey] = useState("");
  const [categoryTitle, setCategoryTitle] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const writersOn = isMarketingMaterialsWritesActivated();
  const storageOn = isMarketingMaterialsStorageActivated();
  const embedOn = isMarketingMaterialsPublicEmbedActivated();
  const activeLocales = useMemo(() => listActiveMarketingMaterialLocales(), []);

  async function load() {
    setPhase("loading");
    setNotice(null);
    try {
      const res = await fetch("/api/platform/sellers/materials", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        setPhase("forbidden");
        setMaterials([]);
        return;
      }
      const body = (await res.json().catch(() => null)) as {
        found?: boolean;
        materials?: unknown[];
        rows?: unknown[];
        overview?: {
          found?: boolean;
          counts?: { banners?: number; links?: number; files?: number; emails?: number };
        };
      } | null;
      if (!res.ok || !body?.found) {
        setPhase("error");
        setMaterials([]);
        return;
      }
      setMaterials(parseMarketingMaterialList(body.materials ?? body.rows ?? []));
      const c = body.overview?.counts;
      if (body.overview?.found && c) {
        setCoreCounts({
          banners: Number(c.banners) || 0,
          links: Number(c.links) || 0,
          files: Number(c.files) || 0,
          emails: Number(c.emails) || 0,
        });
      } else {
        setCoreCounts(null);
      }
      setPhase("ready");
    } catch {
      setPhase("error");
      setMaterials([]);
    }
  }

  async function loadCategories() {
    setCategoriesPhase("loading");
    try {
      const res = await fetch("/api/platform/sellers/materials/categories", { cache: "no-store" });
      const body = (await res.json().catch(() => null)) as {
        found?: boolean;
        categories?: Array<{ key?: string; title?: string; active?: boolean }>;
      } | null;
      if (!res.ok || !body?.found || !Array.isArray(body.categories)) {
        setCategories([]);
        setCategoriesPhase("error");
        return;
      }
      setCategories(
        body.categories
          .map((row) => ({
            key: String(row.key ?? ""),
            title: String(row.title ?? ""),
            active: row.active !== false,
          }))
          .filter((row) => row.key && row.title),
      );
      setCategoriesPhase("ready");
    } catch {
      setCategories([]);
      setCategoriesPhase("error");
    }
  }

  async function previewOrDownload(item: MarketingMaterialRecord, mode: "preview" | "download") {
    setNotice(null);
    if (item.type === "link" && isValidHttpsUrl(item.assetPath)) {
      if (mode === "preview") {
        window.open(item.assetPath, "_blank", "noopener,noreferrer");
        return;
      }
      try {
        await navigator.clipboard.writeText(item.assetPath);
      } catch {
        setNotice(labels.actions.retry);
      }
      return;
    }
    if (item.type === "email") {
      const text = [item.emailSubject, item.emailBody].filter(Boolean).join("\n\n");
      if (!text) {
        setNotice(labels.unavailable);
        return;
      }
      if (mode === "preview") {
        setNotice(text);
        return;
      }
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        setNotice(labels.actions.retry);
      }
      return;
    }
    const res = await fetch(
      `/api/platform/sellers/materials/storage?material_id=${encodeURIComponent(item.id)}`,
      { cache: "no-store" },
    );
    const body = (await res.json().catch(() => null)) as { signed_url?: string; error?: string } | null;
    if (!res.ok || !body?.signed_url) {
      setNotice(
        body?.error === "storage_not_activated" ? labels.gates.storageOffBody : labels.actions.retry,
      );
      return;
    }
    if (mode === "preview") {
      window.open(body.signed_url, "_blank", "noopener,noreferrer");
      return;
    }
    const a = document.createElement("a");
    a.href = body.signed_url;
    a.rel = "noopener noreferrer";
    a.download = "";
    a.click();
  }

  useEffect(() => {
    void load();
    void loadCategories();
  }, []);

  const overview = useMemo(() => {
    const built = buildOverviewFromMaterials({
      materials,
      backendReady: phase === "ready",
    });
    if (coreCounts) {
      return {
        ...built,
        counts: {
          banners: coreCounts.banners,
          links: coreCounts.links,
          files: coreCounts.files,
          emails: coreCounts.emails,
          measured: true,
        },
      };
    }
    return built;
  }, [materials, phase, coreCounts]);

  const packs = useMemo(() => buildMarketingBannerPacks(materials), [materials]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = materials;
    if (tab === "banners") list = list.filter((m) => m.type === "banner");
    if (tab === "links") list = list.filter((m) => m.type === "link");
    if (tab === "files") list = list.filter((m) => m.type === "file");
    if (tab === "emails") list = list.filter((m) => m.type === "email");
    if (!q) return list;
    return list.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.materialKey.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q),
    );
  }, [materials, search, tab]);

  async function runAction(action: "publish" | "withdraw", materialId: string) {
    if (!writersOn) {
      setNotice(labels.gates.writesOffBody);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/platform/sellers/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, material_id: materialId }),
      });
      if (!res.ok) setNotice(labels.gates.writesOffBody);
      else await load();
    } catch {
      setNotice(labels.gates.writesOffBody);
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft(overrides?: {
    type?: MarketingMaterialType;
    title?: string;
    key?: string;
    category?: string;
    asset?: string;
    mime?: string;
    description?: string;
    dimensions?: string | null;
  }) {
    if (!writersOn) {
      setNotice(labels.gates.writesOffBody);
      return;
    }
    const type = overrides?.type ?? draftType;
    const materialKey = (overrides?.key ?? draftKey).trim();
    const title = (overrides?.title ?? draftTitle).trim();
    const category = (overrides?.category ?? draftCategory).trim() || type;
    const assetPath = (overrides?.asset ?? draftAsset).trim();
    if (!materialKey || !title || !assetPath) {
      setNotice(labels.empty.body);
      return;
    }
    if (type === "link" && !isValidHttpsUrl(assetPath)) {
      setNotice(labels.fields.url);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const description =
        type === "email"
          ? [draftSubject.trim() || overrides?.description, draftBody.trim()]
              .filter(Boolean)
              .join("\n\n")
          : (overrides?.description ?? draftDescription).trim() ||
            (draftAudience.trim() ? `audience:${draftAudience.trim()}` : null);
      const res = await fetch("/api/platform/sellers/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert",
          material_key: materialKey,
          category,
          title,
          asset_path: assetPath,
          product_keys: [],
          locales: draftLocales,
          description,
          mime_hint:
            overrides?.mime ??
            (type === "banner"
              ? "image/png"
              : type === "file"
                ? "application/pdf"
                : type === "email"
                  ? "text/plain"
                  : "text/uri-list"),
          change_note: overrides?.dimensions
            ? `dimensions:${overrides.dimensions}`
            : pendingDims
              ? `dimensions:${formatBannerDimensionsLabel(pendingDims.width, pendingDims.height)}`
              : null,
        }),
      });
      if (!res.ok) {
        setNotice(labels.gates.writesOffBody);
      } else {
        setDraftTitle("");
        setDraftKey("");
        setDraftDescription("");
        setDraftAudience("");
        setDraftSubject("");
        setDraftBody("");
        setPendingDims(null);
        setDimMismatch(false);
        await load();
      }
    } catch {
      setNotice(labels.gates.writesOffBody);
    } finally {
      setBusy(false);
    }
  }

  async function saveCategory() {
    if (!writersOn) {
      setNotice(labels.gates.writesOffBody);
      return;
    }
    const key = categoryKey.trim();
    const title = categoryTitle.trim();
    if (!key || !title) return;
    setBusy(true);
    try {
      const res = await fetch("/api/platform/sellers/materials/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category_key: key, title, active: true }),
      });
      if (res.ok) {
        setCategoryKey("");
        setCategoryTitle("");
        await loadCategories();
      } else {
        setNotice(labels.gates.writesOffBody);
      }
    } catch {
      setNotice(labels.gates.writesOffBody);
    } finally {
      setBusy(false);
    }
  }

  async function upsertMaterialPayload(payload: {
    material_key: string;
    category: string;
    title: string;
    asset_path: string;
    product_keys?: string[];
    locales?: string[];
    description?: string | null;
    mime_hint?: string | null;
    change_note?: string | null;
  }): Promise<boolean> {
    const res = await fetch("/api/platform/sellers/materials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upsert", ...payload }),
    });
    return res.ok;
  }

  async function uploadBannerFiles(files: FileList | File[]) {
    if (!writersOn || !storageOn) {
      setNotice(labels.gates.storageOffBody);
      return;
    }
    const list = Array.from(files).slice(0, 4);
    if (list.length === 0) return;
    setBusy(true);
    setNotice(null);
    let uploaded = 0;
    try {
      for (const file of list) {
        const dims = await readImageDimensionsFromFile(file);
        if (dims) {
          setPendingDims(dims);
          const preset = MARKETING_BANNER_ALL_PRESETS.find((p) => p.id === draftPresetId);
          const mismatch = Boolean(
            preset && (preset.width !== dims.width || preset.height !== dims.height),
          );
          setDimMismatch(mismatch);
          if (mismatch) {
            setNotice(labels.premium.dimensionMismatch);
          }
        }
        const materialId =
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `mm-${Date.now()}`;
        const magic = await fileToMagicPrefixB64(file);
        const intent = await fetch("/api/platform/sellers/materials/storage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            material_type: "banner",
            material_id: materialId,
            filename: file.name,
            mime: file.type || "image/png",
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
          setNotice(intentBody?.error || labels.gates.storageOffBody);
          continue;
        }
        const put = await fetch(intentBody.signed_url, {
          method: "PUT",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        });
        if (!put.ok) {
          setNotice(labels.gates.storageOffBody);
          continue;
        }
        const ok = await upsertMaterialPayload({
          material_key: draftKey.trim() || `banner__${materialId.slice(0, 8)}`,
          category: "banners",
          title: draftTitle.trim() || file.name.replace(/\.[^.]+$/, ""),
          asset_path: intentBody.path,
          product_keys: [],
          locales: draftLocales,
          description: draftAudience.trim() ? `audience:${draftAudience.trim()}` : null,
          mime_hint: file.type || "image/png",
          change_note: dims
            ? `dimensions:${formatBannerDimensionsLabel(dims.width, dims.height)}`
            : null,
        });
        if (ok) uploaded += 1;
        else setNotice(labels.gates.writesOffBody);
      }
      if (uploaded > 0) {
        setDraftTitle("");
        setDraftKey("");
        await load();
      }
    } catch {
      setNotice(labels.gates.storageOffBody);
    } finally {
      setBusy(false);
    }
  }

  function countLabel(value: number | null): string {
    return value == null ? labels.unavailable : String(value);
  }

  function toggleDraftLocale(id: string) {
    setDraftLocales((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.platformTitle}
        </h1>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.platformSubtitle}</p>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label={labels.platformTitle}>
        {MARKETING_MATERIALS_PLATFORM_TABS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            aria-current={tab === id ? "page" : undefined}
            className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${
              tab === id
                ? "bg-[color:var(--aipify-companion-purple)] text-white"
                : "border border-[color:var(--aipify-border)] text-[color:var(--aipify-text-secondary)]"
            }`}
          >
            {labels.platformTabs[id]}
          </button>
        ))}
      </nav>

      {!writersOn || !storageOn ? (
        <p
          className="rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-canvas,#F7F6F3)] px-3 py-2 text-sm text-[color:var(--aipify-text-secondary)]"
          role="status"
        >
          <span className="font-semibold text-[color:var(--aipify-text-primary)]">
            {[!writersOn ? labels.gates.writesOffTitle : null, !storageOn ? labels.gates.storageOffTitle : null]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <span className="mt-0.5 block">
            {!writersOn ? labels.gates.writesOffBody : labels.gates.storageOffBody}
          </span>
        </p>
      ) : null}

      {phase === "loading" ? (
        <div className="flex min-h-[12rem] items-center justify-center" aria-busy="true">
          <span className="sr-only">…</span>
        </div>
      ) : null}

      {phase === "forbidden" || phase === "error" ? (
        <div className={AppLayoutClasses.card} role="alert">
          <p className="font-semibold">{labels.gates.backendOffTitle}</p>
          <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.gates.backendOffBody}
          </p>
          <button
            type="button"
            className="mt-3 rounded-xl border border-[color:var(--aipify-border)] px-3 py-1.5 text-sm font-semibold"
            onClick={() => void load()}
          >
            {labels.actions.retry}
          </button>
        </div>
      ) : null}

      {phase === "ready" ? (
        <>
          {tab === "overview" ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {(
                  [
                    ["banners", overview.counts.banners],
                    ["links", overview.counts.links],
                    ["files", overview.counts.files],
                    ["emails", overview.counts.emails],
                  ] as const
                ).map(([key, value]) => (
                  <button
                    key={key}
                    type="button"
                    className={`${AppLayoutClasses.card} text-left`}
                    onClick={() => setTab(key === "emails" ? "emails" : key)}
                  >
                    <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                      {labels.counts[key]}
                    </p>
                    <p className="mt-2 text-2xl font-semibold">{countLabel(value)}</p>
                    <p className="mt-1 text-xs text-[color:var(--aipify-text-muted)]">
                      {overview.counts.measured ? labels.counts.total : labels.unavailable}
                    </p>
                  </button>
                ))}
              </div>
              <article className={AppLayoutClasses.card}>
                <h2 className="font-semibold">{labels.help.recentTitle}</h2>
                {overview.recent.length === 0 ? (
                  <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
                    {labels.empty.body}
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2 text-sm">
                    {overview.recent.slice(0, 8).map((item) => (
                      <li key={item.id} className="flex justify-between gap-3 border-b border-[color:var(--aipify-border)] py-2">
                        <span className="font-medium">{item.title}</span>
                        <AipifyStatusBadge kind={statusKind(item.status)} label={labels.status[item.status]} />
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            </div>
          ) : null}

          {tab === "banners" ? (
            <div className="space-y-4">
              <div
                className={`${AppLayoutClasses.card} ${dragActive ? "ring-2 ring-[color:var(--aipify-companion-purple)]" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (e.dataTransfer.files?.length) void uploadBannerFiles(e.dataTransfer.files);
                }}
              >
                <h2 className="font-semibold">{labels.actions.upload}</h2>
                <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
                  {storageOn ? labels.platformSubtitle : labels.gates.storageOffBody}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {MARKETING_BANNER_ALL_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setDraftPresetId(preset.id)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                        draftPresetId === preset.id
                          ? "border-emerald-500 ring-1 ring-emerald-500/40"
                          : "border-[color:var(--aipify-border)]"
                      }`}
                    >
                      {preset.width}×{preset.height}
                    </button>
                  ))}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  disabled={!storageOn || !writersOn || busy}
                  multiple
                  accept=".png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg,image/webp,image/gif"
                  className="mt-3 block w-full text-sm disabled:opacity-50"
                  onChange={(e) => {
                    if (e.target.files?.length) void uploadBannerFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!storageOn || !writersOn || busy}
                    className="rounded-xl border px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {labels.actions.selectFiles}
                  </button>
                  <button
                    type="button"
                    disabled={!writersOn || busy}
                    className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                    onClick={() => {
                      setDraftType("banner");
                      setDraftCategory("banners");
                      setDraftKey((k) => k || `pack__${Date.now().toString(36)}`);
                    }}
                  >
                    {labels.actions.createPack}
                  </button>
                </div>
                {dimMismatch ? (
                  <p className="mt-2 text-sm text-amber-800" role="status">
                    {labels.premium.dimensionMismatch}
                  </p>
                ) : null}
                {pendingDims ? (
                  <p className="mt-2 text-xs text-[color:var(--aipify-text-muted)]">
                    {formatBannerDimensionsLabel(pendingDims.width, pendingDims.height)} ·{" "}
                    {matchBannerFormat(pendingDims.width, pendingDims.height).ratioLabel}
                  </p>
                ) : null}
              </div>

              {packs.length > 0 ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {packs.map((pack) => (
                    <article key={pack.packKey} className={AppLayoutClasses.card}>
                      <h3 className="font-semibold">{pack.title}</h3>
                      <p className="mt-1 text-xs text-[color:var(--aipify-text-muted)]">
                        {[
                          pack.productKey
                            ? marketingMaterialsProductDisplayName(
                                pack.productKey,
                                locale,
                                labels.unknownProduct,
                              )
                            : null,
                          `${pack.variants.length}`,
                          `${pack.publishedCount} ${labels.status.published}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <p className="mt-2 text-xs text-[color:var(--aipify-text-secondary)]">
                        {pack.locales.join(", ") || labels.unavailable} ·{" "}
                        {pack.formatIds.join(", ") || labels.formats.custom}
                      </p>
                    </article>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {tab === "links" || tab === "emails" || tab === "files" ? (
            <article className={AppLayoutClasses.card}>
              <h2 className="font-semibold">
                {draftType === "email"
                  ? labels.actions.createEmail
                  : draftType === "file"
                    ? labels.actions.upload
                    : labels.actions.createLink}
              </h2>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <label className="text-sm">
                  <span className="text-[color:var(--aipify-text-secondary)]">{labels.fields.title}</span>
                  <input
                    className="mt-1 w-full rounded-xl border px-3 py-2"
                    value={draftTitle}
                    disabled={!writersOn}
                    onChange={(e) => setDraftTitle(e.target.value)}
                  />
                </label>
                <label className="text-sm">
                  <span className="text-[color:var(--aipify-text-secondary)]">{labels.fields.materialKey}</span>
                  <input
                    className="mt-1 w-full rounded-xl border px-3 py-2"
                    value={draftKey}
                    disabled={!writersOn}
                    onChange={(e) => setDraftKey(e.target.value)}
                  />
                </label>
                <label className="text-sm">
                  <span className="text-[color:var(--aipify-text-secondary)]">{labels.fields.category}</span>
                  <input
                    className="mt-1 w-full rounded-xl border px-3 py-2"
                    value={draftCategory}
                    disabled={!writersOn}
                    onChange={(e) => setDraftCategory(e.target.value)}
                  />
                </label>
                <label className="text-sm">
                  <span className="text-[color:var(--aipify-text-secondary)]">{labels.fields.audience}</span>
                  <input
                    className="mt-1 w-full rounded-xl border px-3 py-2"
                    value={draftAudience}
                    disabled={!writersOn}
                    onChange={(e) => setDraftAudience(e.target.value)}
                  />
                </label>
                {tab === "emails" || draftType === "email" ? (
                  <>
                    <label className="text-sm md:col-span-2">
                      <span className="text-[color:var(--aipify-text-secondary)]">{labels.fields.subject}</span>
                      <input
                        className="mt-1 w-full rounded-xl border px-3 py-2"
                        value={draftSubject}
                        disabled={!writersOn}
                        onChange={(e) => {
                          setDraftType("email");
                          setDraftSubject(e.target.value);
                        }}
                      />
                    </label>
                    <label className="text-sm md:col-span-2">
                      <span className="text-[color:var(--aipify-text-secondary)]">{labels.fields.content}</span>
                      <textarea
                        className="mt-1 min-h-[6rem] w-full rounded-xl border px-3 py-2"
                        value={draftBody}
                        disabled={!writersOn}
                        onChange={(e) => {
                          setDraftType("email");
                          setDraftBody(e.target.value);
                          setDraftAsset(`email://${draftKey || "template"}`);
                        }}
                      />
                    </label>
                  </>
                ) : (
                  <label className="text-sm md:col-span-2">
                    <span className="text-[color:var(--aipify-text-secondary)]">
                      {draftType === "link" ? labels.fields.url : labels.fields.content}
                    </span>
                    <input
                      className="mt-1 w-full rounded-xl border px-3 py-2"
                      value={draftAsset}
                      disabled={!writersOn}
                      onChange={(e) => {
                        setDraftType(tab === "files" ? "file" : "link");
                        setDraftAsset(e.target.value);
                      }}
                      placeholder={draftType === "link" ? "https://" : "marketing/..."}
                    />
                  </label>
                )}
                <div className="md:col-span-2">
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.fields.language}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {activeLocales
                      .filter((row) => row.id !== "und")
                      .slice(0, 12)
                      .map((row) => {
                        const active = draftLocales.includes(String(row.id));
                        return (
                          <button
                            key={String(row.id)}
                            type="button"
                            disabled={!writersOn}
                            onClick={() => toggleDraftLocale(String(row.id))}
                            className={`rounded-full border px-3 py-1 text-xs font-semibold disabled:opacity-50 ${
                              active
                                ? "border-emerald-500 ring-1 ring-emerald-500/40"
                                : "border-[color:var(--aipify-border)]"
                            }`}
                          >
                            {row.displayName}
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!writersOn || busy}
                  onClick={() => {
                    setDraftType(tab === "emails" ? "email" : tab === "files" ? "file" : "link");
                    void saveDraft({
                      type: tab === "emails" ? "email" : tab === "files" ? "file" : "link",
                    });
                  }}
                  className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {labels.actions.saveDraft}
                </button>
              </div>
            </article>
          ) : null}

          {tab === "files" && filtered.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((item) => (
                <article key={item.id} className={AppLayoutClasses.card}>
                  <p className="text-xs uppercase text-[color:var(--aipify-text-muted)]">
                    {item.mimeHint || labels.types.file}
                  </p>
                  <h3 className="mt-1 font-semibold">{item.title}</h3>
                  <p className="mt-1 text-xs text-[color:var(--aipify-text-secondary)]">
                    {[item.formatLabel, item.dimensions, item.locales.join(", ")]
                      .filter(Boolean)
                      .join(" · ") || labels.unavailable}
                  </p>
                  <div className="mt-3">
                    <AipifyStatusBadge kind={statusKind(item.status)} label={labels.status[item.status]} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void previewOrDownload(item, "preview")}
                      className="rounded-lg border px-2 py-1 text-xs font-semibold"
                    >
                      {labels.actions.preview}
                    </button>
                    <button
                      type="button"
                      onClick={() => void previewOrDownload(item, "download")}
                      className="rounded-lg border px-2 py-1 text-xs font-semibold"
                    >
                      {labels.actions.download}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : null}

          {tab === "categories" ? (
            <article className={AppLayoutClasses.card}>
              <h2 className="font-semibold">{labels.platformTabs.categories}</h2>
              {!writersOn ? (
                <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.gates.writesOffBody}
                </p>
              ) : (
                <div className="mt-3 grid gap-3 md:grid-cols-3">
                  <label className="text-sm">
                    <span className="text-[color:var(--aipify-text-secondary)]">{labels.fields.materialKey}</span>
                    <input
                      className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
                      value={categoryKey}
                      onChange={(e) => setCategoryKey(e.target.value)}
                    />
                  </label>
                  <label className="text-sm">
                    <span className="text-[color:var(--aipify-text-secondary)]">{labels.fields.title}</span>
                    <input
                      className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
                      value={categoryTitle}
                      onChange={(e) => setCategoryTitle(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void saveCategory()}
                    className="self-end rounded-xl border px-3 py-2 text-sm font-semibold disabled:opacity-50"
                  >
                    {labels.actions.saveDraft}
                  </button>
                </div>
              )}
              {categoriesPhase === "error" ? (
                <div className="mt-4 space-y-3">
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.gates.backendOffBody}</p>
                  <button
                    type="button"
                    className="rounded-xl border px-3 py-2 text-sm font-semibold"
                    onClick={() => void loadCategories()}
                  >
                    {labels.actions.retry}
                  </button>
                </div>
              ) : null}
              {categoriesPhase === "ready" ? (
              <ul className="mt-4 space-y-2 text-sm">
                {categories.length === 0 ? (
                  <li className="text-[color:var(--aipify-text-secondary)]">{labels.empty.body}</li>
                ) : (
                  categories.map((cat) => (
                    <li
                      key={cat.key}
                      className="flex justify-between border-b border-[color:var(--aipify-border)] py-2"
                    >
                      <span className="font-medium">{cat.title}</span>
                      <span className="text-[color:var(--aipify-text-muted)]">{cat.key}</span>
                    </li>
                  ))
                )}
              </ul>
              ) : null}
            </article>
          ) : null}

          {tab === "settings" ? (
            <article className={AppLayoutClasses.card}>
              <h2 className="font-semibold">{labels.platformTabs.settings}</h2>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                {(
                  [
                    [
                      labels.settings.publishing,
                      writersOn ? labels.settings.on : labels.settings.off,
                    ],
                    [
                      labels.settings.fileUpload,
                      storageOn ? labels.settings.on : labels.settings.off,
                    ],
                    [
                      labels.settings.publicEmbed,
                      embedOn ? labels.settings.on : labels.settings.off,
                    ],
                    [
                      labels.settings.enterprisePrograms,
                      MARKETING_MATERIALS_ENTERPRISE_PROGRAMS_ACTIVATED
                        ? labels.settings.on
                        : labels.settings.off,
                    ],
                    [
                      labels.settings.signedUrlLifetime,
                      `${MARKETING_MATERIALS_SIGNED_URL_TTL_SECONDS}s`,
                    ],
                    [
                      labels.settings.maxUploadSize,
                      `${Math.round(MARKETING_MATERIALS_STORAGE.maxBytes / (1024 * 1024))} MiB`,
                    ],
                    [
                      labels.settings.materialLanguages,
                      String(getMarketingMaterialLocaleDefinitions().length),
                    ],
                    [labels.settings.privateStorage, MARKETING_MATERIALS_STORAGE.bucket],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2">
                    <dt className="text-xs text-[color:var(--aipify-text-muted)]">{k}</dt>
                    <dd className="mt-1 text-sm font-semibold text-[color:var(--aipify-text-primary)]">{v}</dd>
                  </div>
                ))}
              </dl>
              {!embedOn ? (
                <p className="mt-4 text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.premium.embedDisabledBody}
                </p>
              ) : null}
            </article>
          ) : null}

          {tab !== "settings" && tab !== "categories" && tab !== "overview" ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <label className="sr-only" htmlFor="mm-platform-search">
                  {labels.filters.search}
                </label>
                <input
                  id="mm-platform-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={labels.filters.search}
                  className="min-w-[16rem] flex-1 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
                />
              </div>

              {notice ? (
                <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
                  {notice}
                </p>
              ) : null}

              {filtered.length === 0 ? (
                <div className={AppLayoutClasses.card} role="status">
                  <p className="font-semibold">{labels.empty.title}</p>
                  <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{labels.empty.body}</p>
                </div>
              ) : tab !== "files" ? (
                <div className="overflow-x-auto rounded-2xl border border-[color:var(--aipify-border)] bg-white">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-[color:var(--aipify-canvas,#F7F6F3)] text-[color:var(--aipify-text-secondary)]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">{labels.fields.title}</th>
                        <th className="px-4 py-3 font-semibold">{labels.filters.format}</th>
                        <th className="px-4 py-3 font-semibold">{labels.filters.language}</th>
                        <th className="px-4 py-3 font-semibold">{labels.filters.product}</th>
                        <th className="px-4 py-3 font-semibold">{labels.status.published}</th>
                        <th className="px-4 py-3 font-semibold">{labels.actions.publish}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((item) => (
                        <tr key={item.id} className="border-t border-[color:var(--aipify-border)]">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[color:var(--aipify-text-primary)]">{item.title}</p>
                            <p className="text-xs text-[color:var(--aipify-text-muted)]">{item.category}</p>
                          </td>
                          <td className="px-4 py-3">{item.formatLabel ?? labels.unavailable}</td>
                          <td className="px-4 py-3">
                            {item.locales.length ? item.locales.join(", ") : labels.unavailable}
                          </td>
                          <td className="px-4 py-3">
                            {item.productKeys.length
                              ? item.productKeys
                                  .map((key) =>
                                    marketingMaterialsProductDisplayName(
                                      key,
                                      locale,
                                      labels.unknownProduct,
                                    ),
                                  )
                                  .join(", ")
                              : labels.filters.allProducts}
                          </td>
                          <td className="px-4 py-3">
                            <AipifyStatusBadge kind={statusKind(item.status)} label={labels.status[item.status]} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => void previewOrDownload(item, "preview")}
                                className="rounded-lg border px-2 py-1 text-xs font-semibold"
                              >
                                {labels.actions.preview}
                              </button>
                              <button
                                type="button"
                                onClick={() => void previewOrDownload(item, "download")}
                                className="rounded-lg border px-2 py-1 text-xs font-semibold"
                              >
                                {item.type === "link" || item.type === "email"
                                  ? labels.actions.copyLink
                                  : labels.actions.download}
                              </button>
                              {item.status !== "published" ? (
                                <button
                                  type="button"
                                  disabled={busy || !writersOn}
                                  onClick={() => void runAction("publish", item.id)}
                                  className="rounded-lg border px-2 py-1 text-xs font-semibold disabled:opacity-50"
                                >
                                  {labels.actions.publish}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy || !writersOn}
                                  onClick={() => void runAction("withdraw", item.id)}
                                  className="rounded-lg border px-2 py-1 text-xs font-semibold disabled:opacity-50"
                                >
                                  {labels.actions.withdraw}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
