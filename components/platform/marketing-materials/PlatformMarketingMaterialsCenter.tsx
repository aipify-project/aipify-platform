"use client";

import { useEffect, useMemo, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  isMarketingMaterialsStorageActivated,
  isMarketingMaterialsWritesActivated,
} from "@/lib/marketing-materials/activation-gates";
import {
  MARKETING_MATERIALS_PLATFORM_TABS,
  type MarketingMaterialType,
  type MarketingMaterialsPlatformTab,
} from "@/lib/marketing-materials/constants";
import type { MarketingMaterialsLabels } from "@/lib/marketing-materials/labels";
import {
  buildOverviewFromMaterials,
  parseMarketingMaterialList,
} from "@/lib/marketing-materials/parse";
import type { MarketingMaterialRecord } from "@/lib/marketing-materials/types";
import { marketingMaterialsProductDisplayName } from "@/lib/marketing-materials/product-names";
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
  const [draftTitle, setDraftTitle] = useState("");
  const [draftKey, setDraftKey] = useState("");
  const [draftCategory, setDraftCategory] = useState("links");
  const [draftAsset, setDraftAsset] = useState("https://");
  const [draftType, setDraftType] = useState<MarketingMaterialType>("link");
  const [categoryKey, setCategoryKey] = useState("");
  const [categoryTitle, setCategoryTitle] = useState("");
  const writersOn = isMarketingMaterialsWritesActivated();
  const storageOn = isMarketingMaterialsStorageActivated();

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
        backend_ready?: boolean;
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
    try {
      const res = await fetch("/api/platform/sellers/materials/categories", { cache: "no-store" });
      const body = (await res.json().catch(() => null)) as {
        found?: boolean;
        categories?: Array<{ key?: string; title?: string; active?: boolean }>;
      } | null;
      if (!res.ok || !body?.found || !Array.isArray(body.categories)) {
        setCategories([]);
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
    } catch {
      setCategories([]);
    }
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
      if (!res.ok) {
        setNotice(labels.gates.writesOffBody);
      } else {
        await load();
      }
    } catch {
      setNotice(labels.gates.writesOffBody);
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft() {
    if (!writersOn) {
      setNotice(labels.gates.writesOffBody);
      return;
    }
    const materialKey = draftKey.trim();
    const title = draftTitle.trim();
    const category = draftCategory.trim() || draftType;
    const assetPath = draftAsset.trim();
    if (!materialKey || !title || !assetPath) {
      setNotice(labels.gates.writesOffBody);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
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
          locales: [locale],
          mime_hint:
            draftType === "banner"
              ? "image/png"
              : draftType === "file"
                ? "application/pdf"
                : draftType === "email"
                  ? "text/plain"
                  : "text/uri-list",
        }),
      });
      if (!res.ok) {
        setNotice(labels.gates.writesOffBody);
      } else {
        setDraftTitle("");
        setDraftKey("");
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

  function countLabel(value: number | null): string {
    return value == null ? labels.unavailable : String(value);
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

      {!writersOn ? (
        <div className={AppLayoutClasses.cardMuted} role="status">
          <p className="font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.gates.writesOffTitle}
          </p>
          <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.gates.writesOffBody}
          </p>
        </div>
      ) : null}

      {!storageOn ? (
        <div className={AppLayoutClasses.cardMuted} role="status">
          <p className="font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.gates.storageOffTitle}
          </p>
          <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.gates.storageOffBody}
          </p>
        </div>
      ) : null}

      {phase === "loading" ? (
        <div className="flex min-h-[12rem] items-center justify-center" aria-busy="true">
          <span className="sr-only">…</span>
        </div>
      ) : null}

      {phase === "forbidden" || phase === "error" ? (
        <div className={AppLayoutClasses.card} role="alert">
          <p className="font-semibold">
            {phase === "forbidden" ? labels.gates.backendOffTitle : labels.gates.backendOffTitle}
          </p>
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
          {(tab === "overview" || tab === "banners") && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {(
                [
                  ["banners", overview.counts.banners],
                  ["links", overview.counts.links],
                  ["files", overview.counts.files],
                  ["emails", overview.counts.emails],
                ] as const
              ).map(([key, value]) => (
                <article key={key} className={AppLayoutClasses.card}>
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                    {labels.counts[key]}
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
                    {countLabel(value)}
                  </p>
                  <p className="mt-1 text-xs text-[color:var(--aipify-text-muted)]">
                    {overview.counts.measured ? labels.counts.total : labels.unavailable}
                  </p>
                </article>
              ))}
            </div>
          )}

          {tab === "banners" ? (
            <div className="grid gap-4 xl:grid-cols-12">
              <article className={`${AppLayoutClasses.card} xl:col-span-5`}>
                <h2 className="font-semibold">{labels.actions.upload}</h2>
                <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
                  {storageOn
                    ? labels.platformSubtitle
                    : labels.gates.storageOffBody}
                </p>
                <input
                  type="file"
                  disabled={!storageOn || !writersOn}
                  multiple
                  accept=".png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg,image/webp,image/gif"
                  className="mt-3 block text-sm disabled:opacity-50"
                  aria-disabled={!storageOn || !writersOn}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!storageOn || !writersOn}
                    className="rounded-xl border px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
                  >
                    {labels.actions.selectFiles}
                  </button>
                  <button
                    type="button"
                    disabled={!writersOn}
                    className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {labels.actions.createPack}
                  </button>
                </div>
              </article>
              <aside className="grid gap-3 xl:col-span-3">
                {(
                  [
                    ["links", labels.actions.createLink],
                    ["files", labels.actions.upload],
                    ["emails", labels.actions.createEmail],
                  ] as const
                ).map(([type, cta]) => (
                  <article key={type} className={AppLayoutClasses.card}>
                    <p className="font-semibold">{labels.types[type as MarketingMaterialType]}</p>
                    <button
                      type="button"
                      disabled={!writersOn}
                      className="mt-3 rounded-xl border px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
                    >
                      {cta}
                    </button>
                  </article>
                ))}
              </aside>
              <article className={`${AppLayoutClasses.card} xl:col-span-4`}>
                <h2 className="font-semibold">{labels.platformTabs.settings}</h2>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[color:var(--aipify-text-secondary)]">
                  <li>{writersOn ? labels.actions.publish : labels.gates.writesOffTitle}</li>
                  <li>{storageOn ? labels.actions.upload : labels.gates.storageOffTitle}</li>
                </ul>
              </article>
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
                  <span className="text-[color:var(--aipify-text-secondary)]">{labels.types[draftType]}</span>
                  <select
                    className="mt-1 w-full rounded-xl border px-3 py-2"
                    value={draftType}
                    disabled={!writersOn}
                    onChange={(e) => {
                      const next = e.target.value as MarketingMaterialType;
                      setDraftType(next);
                      setDraftCategory(next === "link" ? "links" : next === "email" ? "email_templates" : "files");
                    }}
                  >
                    <option value="link">{labels.types.link}</option>
                    <option value="file">{labels.types.file}</option>
                    <option value="email">{labels.types.email}</option>
                    <option value="banner">{labels.types.banner}</option>
                  </select>
                </label>
                <label className="text-sm">
                  <span className="text-[color:var(--aipify-text-secondary)]">{labels.filters.category}</span>
                  <input
                    className="mt-1 w-full rounded-xl border px-3 py-2"
                    value={draftCategory}
                    disabled={!writersOn}
                    onChange={(e) => setDraftCategory(e.target.value)}
                  />
                </label>
                <label className="text-sm">
                  <span className="text-[color:var(--aipify-text-secondary)]">{labels.filters.search}</span>
                  <input
                    className="mt-1 w-full rounded-xl border px-3 py-2"
                    value={draftKey}
                    disabled={!writersOn}
                    onChange={(e) => setDraftKey(e.target.value)}
                    aria-label={labels.filters.search}
                  />
                </label>
                <label className="text-sm">
                  <span className="text-[color:var(--aipify-text-secondary)]">{labels.types[draftType]}</span>
                  <input
                    className="mt-1 w-full rounded-xl border px-3 py-2"
                    value={draftTitle}
                    disabled={!writersOn}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    aria-label={labels.types[draftType]}
                  />
                </label>
                <label className="text-sm md:col-span-2">
                  <span className="text-[color:var(--aipify-text-secondary)]">
                    {draftType === "link" ? labels.actions.copyLink : labels.actions.upload}
                  </span>
                  <input
                    className="mt-1 w-full rounded-xl border px-3 py-2"
                    value={draftAsset}
                    disabled={!writersOn}
                    onChange={(e) => setDraftAsset(e.target.value)}
                    placeholder={draftType === "link" ? "https://" : "marketing/..."}
                  />
                </label>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!writersOn || busy}
                  onClick={() => void saveDraft()}
                  className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {labels.actions.saveDraft}
                </button>
              </div>
            </article>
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
                  <input
                    className="rounded-xl border px-3 py-2 text-sm"
                    placeholder="key"
                    value={categoryKey}
                    onChange={(e) => setCategoryKey(e.target.value)}
                  />
                  <input
                    className="rounded-xl border px-3 py-2 text-sm"
                    placeholder="title"
                    value={categoryTitle}
                    onChange={(e) => setCategoryTitle(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void saveCategory()}
                    className="rounded-xl border px-3 py-2 text-sm font-semibold disabled:opacity-50"
                  >
                    {labels.actions.saveDraft}
                  </button>
                </div>
              )}
              <ul className="mt-4 space-y-2 text-sm">
                {categories.length === 0 ? (
                  <li className="text-[color:var(--aipify-text-secondary)]">{labels.empty.body}</li>
                ) : (
                  categories.map((cat) => (
                    <li key={cat.key} className="flex justify-between border-b border-[color:var(--aipify-border)] py-2">
                      <span className="font-medium">{cat.title}</span>
                      <span className="text-[color:var(--aipify-text-muted)]">{cat.key}</span>
                    </li>
                  ))
                )}
              </ul>
            </article>
          ) : null}

          {tab === "settings" ? (
            <article className={AppLayoutClasses.card}>
              <h2 className="font-semibold">{labels.platformTabs.settings}</h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[color:var(--aipify-text-secondary)]">
                <li>{writersOn ? labels.actions.publish : labels.gates.writesOffTitle}</li>
                <li>{storageOn ? labels.actions.upload : labels.gates.storageOffTitle}</li>
                <li>{labels.gates.storageOffBody}</li>
                <li>{labels.empty.body}</li>
              </ul>
            </article>
          ) : null}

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
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[color:var(--aipify-border)] bg-white">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-[color:var(--aipify-canvas,#F7F6F3)] text-[color:var(--aipify-text-secondary)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">{labels.types.banner}</th>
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
                              .map((key) => marketingMaterialsProductDisplayName(key, locale))
                              .join(", ")
                          : labels.filters.allProducts}
                      </td>
                      <td className="px-4 py-3">
                        <AipifyStatusBadge kind={statusKind(item.status)} label={labels.status[item.status]} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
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
          )}
        </>
      ) : null}
    </div>
  );
}
