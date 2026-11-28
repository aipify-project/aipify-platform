"use client";

import { useEffect, useMemo, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  MARKETING_MATERIALS_SELLER_TABS,
  type MarketingMaterialsSellerTab,
} from "@/lib/marketing-materials/constants";
import type { MarketingMaterialsLabels } from "@/lib/marketing-materials/labels";
import {
  buildOverviewFromMaterials,
  filterPublishedForSeller,
  parseMarketingMaterialList,
} from "@/lib/marketing-materials/parse";
import type { MarketingMaterialRecord } from "@/lib/marketing-materials/types";
import { marketingMaterialsProductDisplayName } from "@/lib/marketing-materials/product-names";

type Props = {
  labels: MarketingMaterialsLabels;
  locale: string;
  personalSalesLink?: string | null;
};

export function SellerMarketingMaterialsCenter({
  labels,
  locale,
  personalSalesLink = null,
}: Props) {
  const [tab, setTab] = useState<MarketingMaterialsSellerTab>("overview");
  const [phase, setPhase] = useState<"loading" | "ready" | "error" | "forbidden">("loading");
  const [materials, setMaterials] = useState<MarketingMaterialRecord[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [productFilter, setProductFilter] = useState("all");
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setPhase("loading");
      try {
        const res = await fetch("/api/certified-sales-partner/materials", { cache: "no-store" });
        if (res.status === 401 || res.status === 403) {
          if (!cancelled) {
            setPhase("forbidden");
            setMaterials([]);
          }
          return;
        }
        const body = (await res.json().catch(() => null)) as {
          found?: boolean;
          materials?: unknown[];
        } | null;
        if (!res.ok || !body?.found) {
          if (!cancelled) {
            setPhase("error");
            setMaterials([]);
          }
          return;
        }
        if (!cancelled) {
          setMaterials(filterPublishedForSeller(parseMarketingMaterialList(body.materials ?? [])));
          setPhase("ready");
        }
      } catch {
        if (!cancelled) {
          setPhase("error");
          setMaterials([]);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const overview = useMemo(
    () => buildOverviewFromMaterials({ materials, backendReady: phase === "ready" }),
    [materials, phase],
  );

  const productOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const item of materials) for (const key of item.productKeys) keys.add(key);
    return [...keys].sort();
  }, [materials]);

  const filtered = useMemo(() => {
    let list = materials;
    if (tab === "banners") list = list.filter((m) => m.type === "banner");
    if (tab === "links") list = list.filter((m) => m.type === "link");
    if (tab === "files") list = list.filter((m) => m.type === "file");
    if (tab === "emails") list = list.filter((m) => m.type === "email");
    if (tab === "favorites") list = list.filter((m) => m.favorite);
    if (favoritesOnly) list = list.filter((m) => m.favorite);
    if (productFilter !== "all") {
      list = list.filter(
        (m) => m.productKeys.length === 0 || m.productKeys.includes(productFilter),
      );
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          m.description?.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q),
      );
    }
    return list;
  }, [materials, tab, favoritesOnly, productFilter, search]);

  async function copyText(value: string, id: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(id);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  }

  function countLabel(value: number | null): string {
    return value == null ? labels.unavailable : String(value);
  }

  return (
    <div className={`${AppLayoutClasses.page} ${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.sellerTitle}
        </h1>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.sellerSubtitle}</p>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label={labels.sellerTitle}>
        {MARKETING_MATERIALS_SELLER_TABS.map((id) => (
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
            {labels.sellerTabs[id]}
          </button>
        ))}
      </nav>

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
        </div>
      ) : null}

      {phase === "ready" ? (
        <div className={AppLayoutClasses.contentGrid}>
          <div className={`${AppLayoutClasses.mainColumn} space-y-6`}>
            {tab === "overview" ? (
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
                    <p className="mt-2 text-2xl font-semibold">{countLabel(value)}</p>
                    <p className="mt-1 text-xs text-[color:var(--aipify-text-muted)]">
                      {overview.counts.measured ? labels.counts.available : labels.unavailable}
                    </p>
                  </article>
                ))}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="mm-seller-search">
                {labels.filters.search}
              </label>
              <input
                id="mm-seller-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={labels.filters.search}
                className="min-w-[12rem] flex-1 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
              />
              <select
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
                className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
                aria-label={labels.filters.product}
              >
                <option value="all">{labels.filters.allProducts}</option>
                {productOptions.map((key) => (
                  <option key={key} value={key}>
                    {marketingMaterialsProductDisplayName(key, locale)}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={favoritesOnly}
                  onChange={(e) => setFavoritesOnly(e.target.checked)}
                />
                {labels.filters.favoritesOnly}
              </label>
            </div>

            {tab === "overview" && overview.featuredBanners.length > 0 ? (
              <section className="space-y-3">
                <h2 className="text-lg font-semibold">{labels.featured}</h2>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {overview.featuredBanners.map((item) => (
                    <MaterialCard
                      key={item.id}
                      item={item}
                      labels={labels}
                      locale={locale}
                      personalSalesLink={personalSalesLink}
                      copied={copied}
                      onCopy={copyText}
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {filtered.length === 0 ? (
              <div className={AppLayoutClasses.card} role="status">
                <p className="font-semibold">{labels.empty.title}</p>
                <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.empty.sellerBody}
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {filtered.map((item) => (
                  <MaterialCard
                    key={item.id}
                    item={item}
                    labels={labels}
                    locale={locale}
                    personalSalesLink={personalSalesLink}
                    copied={copied}
                    onCopy={copyText}
                  />
                ))}
              </div>
            )}
          </div>

          <aside className={`${AppLayoutClasses.sideColumn} space-y-4`}>
            <article className={AppLayoutClasses.card}>
              <h2 className="font-semibold">{labels.help.approvedTitle}</h2>
              <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.help.approvedBody}
              </p>
            </article>
            <article className={AppLayoutClasses.card}>
              <h2 className="font-semibold">{labels.help.howTitle}</h2>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.help.howSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </article>
            <article className={AppLayoutClasses.card}>
              <h2 className="font-semibold">{labels.help.tipsTitle}</h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.help.tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </article>
            <article className={AppLayoutClasses.card}>
              <h2 className="font-semibold">{labels.help.recentTitle}</h2>
              {overview.recent.length === 0 ? (
                <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.empty.sellerBody}
                </p>
              ) : (
                <ul className="mt-3 space-y-2 text-sm">
                  {overview.recent.slice(0, 5).map((item) => (
                    <li key={item.id} className="text-[color:var(--aipify-text-secondary)]">
                      <span className="font-medium text-[color:var(--aipify-text-primary)]">
                        {item.title}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function isPrivateStoragePath(path: string): boolean {
  return path.startsWith("marketing/");
}

function isSafePublicHref(path: string): boolean {
  return path.startsWith("https://") || path.startsWith("http://") || path.startsWith("/");
}

async function requestSignedDownload(materialId: string, assetPath: string): Promise<string | null> {
  try {
    const res = await fetch("/api/certified-sales-partner/materials/download", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ material_id: materialId, asset_path: assetPath }),
    });
    if (!res.ok) return null;
    const body = (await res.json().catch(() => null)) as { signed_url?: string } | null;
    return typeof body?.signed_url === "string" ? body.signed_url : null;
  } catch {
    return null;
  }
}

function MaterialCard({
  item,
  labels,
  locale,
  personalSalesLink,
  copied,
  onCopy,
}: {
  item: MarketingMaterialRecord;
  labels: MarketingMaterialsLabels;
  locale: string;
  personalSalesLink: string | null;
  copied: string | null;
  onCopy: (value: string, id: string) => void;
}) {
  const shareTarget = personalSalesLink || (item.type === "link" ? item.assetPath : "");
  const privateAsset = isPrivateStoragePath(item.assetPath);
  // Never use private bucket paths as raw <img src>.
  const showPublicPreview =
    item.type === "banner" &&
    item.mimeHint?.startsWith("image/") &&
    item.assetPath.startsWith("/") &&
    !privateAsset;

  async function downloadPrivate() {
    const url = await requestSignedDownload(item.id, item.assetPath);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <article className={AppLayoutClasses.card}>
      <p className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
        {labels.types[item.type]}
        {item.featured ? ` · ${labels.featured}` : ""}
      </p>
      <h3 className="mt-1 font-semibold text-[color:var(--aipify-text-primary)]">{item.title}</h3>
      {item.description ? (
        <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{item.description}</p>
      ) : null}
      <p className="mt-2 text-xs text-[color:var(--aipify-text-muted)]">
        {[item.formatLabel, item.dimensions, item.locales.join(", ") || null]
          .filter(Boolean)
          .join(" · ") || labels.unavailable}
      </p>
      {item.productKeys.length ? (
        <p className="mt-1 text-xs text-[color:var(--aipify-text-secondary)]">
          {item.productKeys.map((key) => marketingMaterialsProductDisplayName(key, locale)).join(", ")}
        </p>
      ) : null}
      {showPublicPreview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.assetPath}
          alt=""
          className="mt-3 max-h-36 w-full rounded-lg border border-[color:var(--aipify-border)] object-contain"
        />
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {item.type === "link" || item.type === "banner" ? (
          <>
            {shareTarget ? (
              <button
                type="button"
                className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                onClick={() => onCopy(shareTarget, `${item.id}-link`)}
              >
                {labels.actions.copyLink}
              </button>
            ) : null}
            {privateAsset ? (
              <button
                type="button"
                className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                onClick={() => void downloadPrivate()}
              >
                {labels.actions.download}
              </button>
            ) : isSafePublicHref(item.assetPath) ? (
              <a
                href={item.assetPath}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
              >
                {item.type === "link" ? labels.actions.open : labels.actions.download}
              </a>
            ) : null}
          </>
        ) : null}
        {item.type === "file" ? (
          privateAsset ? (
            <button
              type="button"
              className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
              onClick={() => void downloadPrivate()}
            >
              {labels.actions.download}
            </button>
          ) : isSafePublicHref(item.assetPath) ? (
            <a
              href={item.assetPath}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
            >
              {labels.actions.download}
            </a>
          ) : null
        ) : null}
        {item.type === "email" ? (
          <>
            <button
              type="button"
              className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
              onClick={() =>
                onCopy(
                  [item.emailSubject, item.emailBody || item.description || ""].filter(Boolean).join("\n\n"),
                  `${item.id}-email`,
                )
              }
            >
              {labels.actions.copyText}
            </button>
            <button type="button" className="rounded-lg border px-3 py-1.5 text-xs font-semibold" disabled>
              {labels.actions.useTemplate}
            </button>
          </>
        ) : null}
      </div>
    </article>
  );
}
