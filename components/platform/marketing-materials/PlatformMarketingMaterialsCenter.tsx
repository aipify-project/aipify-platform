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
      } | null;
      if (!res.ok || !body?.found) {
        setPhase("error");
        setMaterials([]);
        return;
      }
      setMaterials(parseMarketingMaterialList(body.materials ?? body.rows ?? []));
      setPhase("ready");
    } catch {
      setPhase("error");
      setMaterials([]);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const overview = useMemo(
    () =>
      buildOverviewFromMaterials({
        materials,
        backendReady: phase === "ready",
      }),
    [materials, phase],
  );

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

          {tab === "categories" || tab === "settings" ? (
            <article className={AppLayoutClasses.card}>
              <h2 className="font-semibold">
                {tab === "categories" ? labels.platformTabs.categories : labels.platformTabs.settings}
              </h2>
              <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
                {writersOn ? labels.platformSubtitle : labels.gates.writesOffBody}
              </p>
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
