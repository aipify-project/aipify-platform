"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Copy,
  Download,
  FileText,
  Globe,
  Heart,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  Mail,
  Check,
} from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  MARKETING_BANNER_RECOMMENDED_PRESETS,
  matchBannerFormat,
  parseBannerDimensions,
} from "@/lib/marketing-materials/banner-formats";
import {
  MARKETING_MATERIALS_SELLER_TABS,
  type MarketingMaterialsSellerTab,
} from "@/lib/marketing-materials/constants";
import { isMarketingMaterialsPublicEmbedActivated } from "@/lib/marketing-materials/embed-delivery";
import type { MarketingMaterialsLabels } from "@/lib/marketing-materials/labels";
import {
  getMarketingMaterialLocaleDefinitions,
  preferMaterialLocaleForUi,
  resolveMarketingMaterialLocaleDefinition,
} from "@/lib/marketing-materials/material-locales";
import {
  buildOverviewFromMaterials,
  filterPublishedForSeller,
  parseMarketingMaterialList,
} from "@/lib/marketing-materials/parse";
import { marketingMaterialsProductDisplayName } from "@/lib/marketing-materials/product-names";
import { buildMarketingReferralHtml } from "@/lib/marketing-materials/referral-html";
import type { MarketingMaterialRecord } from "@/lib/marketing-materials/types";
import {
  SharedMarketingSellerCampaignShelf,
  type SharedMarketingSellerCampaign,
} from "@/components/shared-marketing/SharedMarketingSellerCampaignShelf";

type Props = {
  labels: MarketingMaterialsLabels;
  locale: string;
  personalSalesLink?: string | null;
  /** Prefer commercial APP catalog; CSP partners portal remains fallback. */
  materialsEndpoint?: string;
  hideHeader?: boolean;
};

const TAB_ICONS: Record<MarketingMaterialsSellerTab, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  banners: ImageIcon,
  links: Link2,
  files: FileText,
  emails: Mail,
  favorites: Heart,
};

export function SellerMarketingMaterialsCenter({
  labels,
  locale,
  personalSalesLink = null,
  materialsEndpoint = "/api/app/sales-partner/materials",
  hideHeader = false,
}: Props) {
  const [tab, setTab] = useState<MarketingMaterialsSellerTab>("overview");
  const [phase, setPhase] = useState<"loading" | "ready" | "error" | "forbidden">("loading");
  const [materials, setMaterials] = useState<MarketingMaterialRecord[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [productFilter, setProductFilter] = useState<string>("");
  const [languageFilter, setLanguageFilter] = useState<string>("");
  const [formatFilter, setFormatFilter] = useState<string>("");
  const [selectedBannerId, setSelectedBannerId] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [resolvedPersonalLink, setResolvedPersonalLink] = useState<string | null>(
    personalSalesLink,
  );
  const [showAllLocales, setShowAllLocales] = useState(false);
  /** false until Core/APP MM write YES — never show upload/publish as available. */
  const [writesActivated, setWritesActivated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function fetchMaterials(url: string) {
      const res = await fetch(url, { cache: "no-store", credentials: "same-origin" });
      const body = (await res.json().catch(() => null)) as {
        found?: boolean;
        materials?: unknown[];
        favorite_ids?: unknown[];
        personal_sales_link?: string | null;
        writes_activated?: boolean;
      } | null;
      return { res, body };
    }

    async function load() {
      setPhase("loading");
      try {
        const primary = await fetchMaterials(materialsEndpoint);
        let res = primary.res;
        let body = primary.body;

        // Commercial APP path first; CSP partners portal as fallback for Growth Partners.
        if (
          (res.status === 401 || res.status === 403 || !res.ok || !body?.found) &&
          materialsEndpoint !== "/api/certified-sales-partner/materials"
        ) {
          const fallback = await fetchMaterials("/api/certified-sales-partner/materials");
          if (fallback.res.ok && fallback.body?.found) {
            res = fallback.res;
            body = fallback.body;
          }
        }

        if (res.status === 401 || res.status === 403) {
          if (!cancelled) {
            setPhase("forbidden");
            setMaterials([]);
          }
          return;
        }
        if (!res.ok || !body?.found) {
          if (!cancelled) {
            setPhase("error");
            setMaterials([]);
          }
          return;
        }
        if (!cancelled) {
          const favoriteIds = new Set(
            Array.isArray(body.favorite_ids)
              ? body.favorite_ids.map((id) => String(id))
              : [],
          );
          const parsed = filterPublishedForSeller(
            parseMarketingMaterialList(body.materials ?? []).map((item) => ({
              ...item,
              favorite: favoriteIds.has(item.id) || item.favorite,
            })),
          );
          setMaterials(parsed);
          setWritesActivated(body.writes_activated === true);
          if (typeof body.personal_sales_link === "string" && body.personal_sales_link) {
            setResolvedPersonalLink(body.personal_sales_link);
          } else if (personalSalesLink) {
            setResolvedPersonalLink(personalSalesLink);
          }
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
  }, [personalSalesLink, materialsEndpoint]);

  const overview = useMemo(
    () => buildOverviewFromMaterials({ materials, backendReady: phase === "ready" }),
    [materials, phase],
  );

  const productOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const item of materials) for (const key of item.productKeys) keys.add(key);
    return [...keys].sort();
  }, [materials]);

  useEffect(() => {
    if (!productFilter && productOptions.length === 1) {
      setProductFilter(productOptions[0]!);
    }
  }, [productFilter, productOptions]);

  const bannersForProduct = useMemo(() => {
    let list = materials.filter((m) => m.type === "banner");
    if (productFilter) {
      list = list.filter(
        (m) => m.productKeys.length === 0 || m.productKeys.includes(productFilter),
      );
    }
    return list;
  }, [materials, productFilter]);

  const publishedLocalesForProduct = useMemo(() => {
    const keys = new Set<string>();
    for (const item of bannersForProduct) {
      for (const localeKey of item.locales) keys.add(localeKey);
    }
    return [...keys];
  }, [bannersForProduct]);

  const localePreference = useMemo(
    () =>
      preferMaterialLocaleForUi({
        uiLocale: locale,
        publishedLocales: publishedLocalesForProduct,
      }),
    [locale, publishedLocalesForProduct],
  );

  useEffect(() => {
    if (languageFilter) return;
    if (localePreference.preferred) {
      setLanguageFilter(localePreference.preferred);
    } else if (localePreference.alternatives[0]) {
      setLanguageFilter(localePreference.alternatives[0]);
    }
  }, [languageFilter, localePreference]);

  const localeCatalog = useMemo(() => getMarketingMaterialLocaleDefinitions(), []);

  const visibleLocaleOptions = useMemo(() => {
    const published = new Set(publishedLocalesForProduct.map((l) => l.toLowerCase()));
    const fromCatalog = localeCatalog.filter(
      (row) => row.active && (published.has(String(row.id).toLowerCase()) || showAllLocales),
    );
    if (fromCatalog.length > 0) return fromCatalog;
    return publishedLocalesForProduct.map((id, index) => ({
      id,
      bcp47: id,
      displayName: resolveMarketingMaterialLocaleDefinition(id)?.displayName ?? id,
      flagSrc: resolveMarketingMaterialLocaleDefinition(id)?.flagSrc ?? null,
      flagEmoji: resolveMarketingMaterialLocaleDefinition(id)?.flagEmoji ?? null,
      active: true,
      sortOrder: index,
    }));
  }, [localeCatalog, publishedLocalesForProduct, showAllLocales]);

  const selectedBanner = useMemo(() => {
    let list = bannersForProduct;
    if (languageFilter) {
      list = list.filter(
        (m) => m.locales.length === 0 || m.locales.includes(languageFilter),
      );
    }
    if (selectedBannerId) {
      const found = list.find((m) => m.id === selectedBannerId);
      if (found) return found;
    }
    return list[0] ?? null;
  }, [bannersForProduct, languageFilter, selectedBannerId]);

  const selectedFormatMatch = useMemo(() => {
    if (!selectedBanner) return null;
    const parsed = parseBannerDimensions(selectedBanner.dimensions);
    if (!parsed) return null;
    return matchBannerFormat(parsed.width, parsed.height);
  }, [selectedBanner]);

  useEffect(() => {
    if (selectedFormatMatch?.presetId) {
      setFormatFilter(selectedFormatMatch.presetId);
    }
  }, [selectedFormatMatch?.presetId]);

  const filtered = useMemo(() => {
    let list = materials;
    if (tab === "banners") list = list.filter((m) => m.type === "banner");
    if (tab === "links") list = list.filter((m) => m.type === "link");
    if (tab === "files") list = list.filter((m) => m.type === "file");
    if (tab === "emails") list = list.filter((m) => m.type === "email");
    if (tab === "favorites") list = list.filter((m) => m.favorite);
    if (favoritesOnly) list = list.filter((m) => m.favorite);
    if (productFilter) {
      list = list.filter(
        (m) => m.productKeys.length === 0 || m.productKeys.includes(productFilter),
      );
    }
    if (languageFilter) {
      list = list.filter(
        (m) => m.locales.length === 0 || m.locales.includes(languageFilter),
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
  }, [materials, tab, favoritesOnly, productFilter, languageFilter, search]);

  async function copyText(value: string, id: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(id);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  }

  async function toggleFavorite(materialId: string, next: boolean) {
    setMaterials((prev) =>
      prev.map((item) => (item.id === materialId ? { ...item, favorite: next } : item)),
    );
    try {
      const res = await fetch("/api/certified-sales-partner/materials/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ material_id: materialId, favorite: next }),
      });
      if (!res.ok) {
        setMaterials((prev) =>
          prev.map((item) => (item.id === materialId ? { ...item, favorite: !next } : item)),
        );
      }
    } catch {
      setMaterials((prev) =>
        prev.map((item) => (item.id === materialId ? { ...item, favorite: !next } : item)),
      );
    }
  }

  function countLabel(value: number | null): string {
    return value == null ? labels.unavailable : String(value);
  }

  const absolutePersonalLink = useMemo(() => {
    if (!resolvedPersonalLink) return null;
    if (resolvedPersonalLink.startsWith("http")) return resolvedPersonalLink;
    if (typeof window !== "undefined") {
      return `${window.location.origin}${resolvedPersonalLink.startsWith("/") ? "" : "/"}${resolvedPersonalLink}`;
    }
    return resolvedPersonalLink;
  }, [resolvedPersonalLink]);

  const referralHtml = useMemo(() => {
    if (!absolutePersonalLink) return null;
    return buildMarketingReferralHtml({
      personalSalesHref: absolutePersonalLink,
      imageSrc: null,
      alt: selectedBanner?.title || "Aipify",
      width: selectedFormatMatch?.width ?? null,
      height: selectedFormatMatch?.height ?? null,
    });
  }, [absolutePersonalLink, selectedBanner?.title, selectedFormatMatch]);

  const embedOn = isMarketingMaterialsPublicEmbedActivated();

  const sellerCampaigns = useMemo((): SharedMarketingSellerCampaign[] => {
    return materials
      .filter((m) => m.type === "banner" && m.status === "published")
      .map((m) => {
        const parsed = parseBannerDimensions(m.dimensions);
        const formatOk = parsed
          ? Boolean(matchBannerFormat(parsed.width, parsed.height))
          : false;
        return {
          id: m.id,
          title: m.title,
          productName: m.productKeys[0]
            ? marketingMaterialsProductDisplayName(m.productKeys[0], locale, labels.unknownProduct)
            : m.title,
          message: m.description ?? m.title,
          salesCopy: m.description ?? m.title,
          personalLink: absolutePersonalLink,
          imageUrl: m.assetPath || null,
          language: m.locales[0] ?? locale,
          channels: ["website"] as SharedMarketingSellerCampaign["channels"],
          channelReady: formatOk,
        };
      });
  }, [materials, absolutePersonalLink, locale]);

  const shelfLoadState =
    phase === "loading"
      ? "loading"
      : phase === "ready"
        ? "ready"
        : "unavailable";

  return (
    <div className={`${AppLayoutClasses.page} ${AppLayoutClasses.sectionGap}`}>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          {hideHeader ? null : (
            <>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--aipify-text-muted)]">
            {labels.premium.eyebrow}
            <span className="mx-2 text-[color:var(--aipify-border)]">/</span>
            <span className="normal-case tracking-normal text-[color:var(--aipify-companion-purple)]">
              {labels.sellerTitle}
            </span>
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-[color:var(--aipify-text-primary)] sm:text-4xl">
            {labels.sellerTitle}
          </h1>
          <p className="max-w-3xl text-base text-[color:var(--aipify-text-secondary)]">
            {labels.sellerSubtitle}
          </p>
            </>
          )}
          {phase === "ready" && !writesActivated && !hideHeader ? (
            <div
              className="mt-4 max-w-3xl rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3"
              role="status"
            >
              <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                {labels.gates.writesOffTitle}
              </p>
              <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.gates.writesOffBody}
              </p>
            </div>
          ) : null}
        </div>
        {hideHeader ? null : (
        <button
          type="button"
          className="inline-flex shrink-0 items-center justify-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-2 text-sm font-semibold text-[color:var(--aipify-text-primary)]"
          disabled
          title={labels.premium.designSuggestions}
        >
          {labels.premium.designSuggestions}
        </button>
        )}
      </header>

      <SharedMarketingSellerCampaignShelf
        loadState={shelfLoadState}
        campaigns={sellerCampaigns}
        labels={{
          title: labels.sellerTitle,
          subtitle: labels.sellerSubtitle,
          emptyTitle: labels.empty.title,
          emptyBody: labels.empty.sellerBody,
          download: labels.actions.download,
          copyText: labels.actions.copyText,
          copyLink: labels.actions.copyLink,
          share: labels.premium.shareBannerTitle,
          channelReady: labels.status.published,
          channelPending: labels.status.draft,
          personalLinkMissing: labels.gates.writesOffBody,
          copied: labels.premium.copied,
          shareUnavailable: labels.unavailable,
        }}
      />

      <nav
        className="flex flex-wrap gap-2 border-b border-[color:var(--aipify-border)] pb-3"
        aria-label={labels.sellerTitle}
      >
        {MARKETING_MATERIALS_SELLER_TABS.map((id) => {
          const Icon = TAB_ICONS[id];
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={active ? "page" : undefined}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                active
                  ? "bg-[color:var(--aipify-companion-purple)] text-white shadow-sm"
                  : "border border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-secondary)] hover:border-[color:var(--aipify-companion-purple)]/40"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              {labels.sellerTabs[id]}
            </button>
          );
        })}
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

      {phase === "ready" && tab === "banners" ? (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-[color:var(--aipify-text-secondary)]">
                {labels.premium.selectProduct}
              </p>
              <div className="flex flex-wrap gap-2">
                {productOptions.length === 0 ? (
                  <span className="rounded-xl border border-dashed border-[color:var(--aipify-border)] px-3 py-2 text-sm text-[color:var(--aipify-text-muted)]">
                    {labels.filters.allProducts}
                  </span>
                ) : (
                  productOptions.map((key) => {
                    const active = productFilter === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setProductFilter(key)}
                        className={`rounded-xl border px-3 py-2 text-sm font-semibold ${
                          active
                            ? "border-emerald-500 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-500/40"
                            : "border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-primary)]"
                        }`}
                      >
                        {marketingMaterialsProductDisplayName(key, locale, labels.unknownProduct)}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold text-[color:var(--aipify-text-secondary)]">
                {labels.filters.language}
              </p>
              <div className="flex flex-wrap gap-2">
                {visibleLocaleOptions.slice(0, showAllLocales ? undefined : 4).map((row) => {
                  const active = languageFilter === row.id;
                  return (
                    <button
                      key={String(row.id)}
                      type="button"
                      onClick={() => setLanguageFilter(String(row.id))}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${
                        active
                          ? "border-emerald-500 bg-white text-[color:var(--aipify-text-primary)] ring-1 ring-emerald-500/50"
                          : "border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-secondary)]"
                      }`}
                    >
                      {row.flagSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={row.flagSrc} alt="" className="h-4 w-5 rounded-[2px] object-cover" />
                      ) : (
                        <Globe className="h-4 w-4 text-[color:var(--aipify-text-muted)]" aria-hidden />
                      )}
                      {row.id === "und" ? labels.premium.languageNeutral : row.displayName}
                    </button>
                  );
                })}
                {localeCatalog.length > 4 ? (
                  <button
                    type="button"
                    onClick={() => setShowAllLocales((v) => !v)}
                    className="inline-flex items-center gap-2 rounded-full border border-[color:var(--aipify-border)] bg-white px-3 py-1.5 text-sm font-medium text-[color:var(--aipify-text-secondary)]"
                  >
                    <Globe className="h-4 w-4" aria-hidden />
                    {labels.premium.moreLanguages}
                  </button>
                ) : null}
              </div>
              {localePreference.missingPreferred ? (
                <p className="text-xs text-[color:var(--aipify-text-muted)]">
                  {labels.premium.preferredLanguageMissing}
                </p>
              ) : null}
            </div>
          </div>

          {!selectedBanner ? (
            <div className={AppLayoutClasses.card} role="status">
              <p className="font-semibold">{labels.empty.title}</p>
              <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.empty.sellerBody}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:gap-8">
              <div className="min-w-0 space-y-5 xl:col-span-7">
                <article className="overflow-hidden rounded-2xl border border-[color:var(--aipify-border)] bg-white shadow-[0_1px_2px_rgba(32,35,54,0.04),0_8px_24px_rgba(32,35,54,0.05)]">
                  <BannerPreview item={selectedBanner} />
                  <div className="space-y-1 border-t border-[color:var(--aipify-border)] px-5 py-4">
                    <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
                      {selectedBanner.title}
                    </h2>
                    {selectedBanner.description ? (
                      <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                        {selectedBanner.description}
                      </p>
                    ) : null}
                  </div>
                </article>

                <section className="space-y-3">
                  <h3 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                    {labels.premium.availableFormats}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                    {MARKETING_BANNER_RECOMMENDED_PRESETS.map((preset) => {
                      const active =
                        formatFilter === preset.id ||
                        selectedFormatMatch?.presetId === preset.id;
                      const usage =
                        labels.formats[preset.usageKey as keyof typeof labels.formats] ??
                        preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setFormatFilter(preset.id);
                            const match = bannersForProduct.find((item) => {
                              const dims = parseBannerDimensions(item.dimensions);
                              return dims?.width === preset.width && dims?.height === preset.height;
                            });
                            if (match) setSelectedBannerId(match.id);
                          }}
                          className={`rounded-2xl border bg-white p-3 text-left ${
                            active
                              ? "border-emerald-500 ring-1 ring-emerald-500/40"
                              : "border-[color:var(--aipify-border)]"
                          }`}
                        >
                          <div className="mb-2 flex h-14 items-center justify-center rounded-xl bg-[color:var(--aipify-canvas,#F7F6F3)]">
                            <span
                              className="rounded-sm border border-[color:var(--aipify-border)] bg-white"
                              style={{
                                width: `${Math.min(48, (preset.width / preset.height) * 28)}px`,
                                height: `${Math.min(40, (preset.height / preset.width) * 36)}px`,
                              }}
                              aria-hidden
                            />
                          </div>
                          <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                            {preset.width} × {preset.height} px
                            {active ? (
                              <Check className="ml-1 inline h-4 w-4 text-emerald-600" aria-hidden />
                            ) : null}
                          </p>
                          <p className="mt-0.5 text-xs text-[color:var(--aipify-text-muted)]">{usage}</p>
                        </button>
                      );
                    })}
                  </div>
                  {selectedFormatMatch &&
                  formatFilter &&
                  selectedFormatMatch.presetId &&
                  formatFilter !== selectedFormatMatch.presetId ? (
                    <p className="text-sm text-amber-800" role="status">
                      {labels.premium.dimensionMismatch}
                    </p>
                  ) : null}
                </section>
              </div>

              <aside className="min-w-0 xl:col-span-5">
                <article className={`${AppLayoutClasses.card} space-y-4`}>
                  <h3 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
                    {labels.premium.shareBannerTitle}
                  </h3>

                  <div className="space-y-2">
                    <p className="text-sm font-medium text-[color:var(--aipify-text-secondary)]">
                      {labels.premium.personalSalesLink}
                    </p>
                    <div className="flex items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-canvas,#F7F6F3)] px-3 py-2">
                      <code className="min-w-0 flex-1 truncate font-mono text-xs text-[color:var(--aipify-text-primary)]">
                        {absolutePersonalLink || labels.unavailable}
                      </code>
                      <button
                        type="button"
                        className="shrink-0 rounded-lg p-1.5 text-[color:var(--aipify-text-secondary)] hover:bg-white"
                        disabled={!absolutePersonalLink}
                        aria-label={labels.actions.copyLink}
                        onClick={() =>
                          absolutePersonalLink &&
                          void copyText(absolutePersonalLink, "personal-link")
                        }
                      >
                        {copied === "personal-link" ? (
                          <Check className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-medium text-[color:var(--aipify-text-secondary)]">
                      {labels.premium.htmlCodeReady}
                    </p>
                    <div className="relative rounded-xl border border-[color:var(--aipify-border)] bg-[#0f172a] p-3">
                      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-slate-100">
                        {referralHtml?.ok
                          ? referralHtml.html
                          : labels.premium.linkOnlyHtmlHint}
                      </pre>
                      {referralHtml?.ok ? (
                        <button
                          type="button"
                          className="absolute right-2 top-2 rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20"
                          aria-label={labels.premium.copyHtml}
                          onClick={() => void copyText(referralHtml.html, "html")}
                        >
                          {copied === "html" ? (
                            <Check className="h-4 w-4 text-emerald-300" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {absolutePersonalLink ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                      {labels.premium.referralInserted}
                    </div>
                  ) : null}

                  {!embedOn ? (
                    <div
                      className="rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-canvas,#F7F6F3)] px-3 py-2 text-sm text-[color:var(--aipify-text-secondary)]"
                      role="status"
                    >
                      <p className="font-semibold text-[color:var(--aipify-text-primary)]">
                        {labels.premium.embedDisabledTitle}
                      </p>
                      <p className="mt-1">{labels.premium.embedDisabledBody}</p>
                    </div>
                  ) : null}

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      disabled={!referralHtml?.ok}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                      onClick={() =>
                        referralHtml?.ok && void copyText(referralHtml.html, "html-primary")
                      }
                    >
                      <Copy className="h-4 w-4" aria-hidden />
                      {copied === "html-primary" || copied === "html"
                        ? labels.premium.copied
                        : labels.premium.copyHtml}
                    </button>
                    <button
                      type="button"
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-2.5 text-sm font-semibold text-[color:var(--aipify-text-primary)]"
                      onClick={() => void downloadPrivate(selectedBanner)}
                    >
                      <Download className="h-4 w-4" aria-hidden />
                      {labels.premium.downloadBanner}
                    </button>
                  </div>

                  <button
                    type="button"
                    className="text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
                    onClick={() => void toggleFavorite(selectedBanner.id, !selectedBanner.favorite)}
                  >
                    {selectedBanner.favorite
                      ? labels.actions.unfavorite
                      : labels.actions.favorite}
                  </button>
                </article>
              </aside>
            </div>
          )}
        </div>
      ) : null}

      {phase === "ready" && tab !== "banners" ? (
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
              <label className="inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={favoritesOnly}
                  onChange={(e) => setFavoritesOnly(e.target.checked)}
                />
                {labels.filters.favoritesOnly}
              </label>
            </div>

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
                    personalSalesLink={resolvedPersonalLink}
                    copied={copied}
                    onCopy={copyText}
                    onToggleFavorite={toggleFavorite}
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

async function downloadPrivate(item: MarketingMaterialRecord) {
  if (isPrivateStoragePath(item.assetPath)) {
    const url = await requestSignedDownload(item.id, item.assetPath);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  if (isSafePublicHref(item.assetPath)) {
    window.open(item.assetPath, "_blank", "noopener,noreferrer");
  }
}

function BannerPreview({ item }: { item: MarketingMaterialRecord }) {
  const privateAsset = isPrivateStoragePath(item.assetPath);
  const showPublicPreview =
    item.mimeHint?.startsWith("image/") &&
    item.assetPath.startsWith("/") &&
    !privateAsset;

  if (showPublicPreview) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={item.assetPath}
        alt=""
        className="max-h-[28rem] w-full object-contain bg-[color:var(--aipify-canvas,#F7F6F3)]"
      />
    );
  }

  return (
    <div className="flex min-h-[16rem] items-center justify-center bg-[color:var(--aipify-canvas,#F7F6F3)] px-6 py-10 text-center">
      <div>
        <ImageIcon className="mx-auto h-10 w-10 text-[color:var(--aipify-companion-purple)]" aria-hidden />
        <p className="mt-3 text-sm font-semibold text-[color:var(--aipify-text-primary)]">{item.title}</p>
        <p className="mt-1 text-xs text-[color:var(--aipify-text-muted)]">
          {[item.formatLabel, item.dimensions].filter(Boolean).join(" · ")}
        </p>
      </div>
    </div>
  );
}

function MaterialCard({
  item,
  labels,
  locale,
  personalSalesLink,
  copied,
  onCopy,
  onToggleFavorite,
}: {
  item: MarketingMaterialRecord;
  labels: MarketingMaterialsLabels;
  locale: string;
  personalSalesLink: string | null;
  copied: string | null;
  onCopy: (value: string, id: string) => void;
  onToggleFavorite: (materialId: string, next: boolean) => void;
}) {
  const shareTarget = personalSalesLink || (item.type === "link" ? item.assetPath : "");
  const privateAsset = isPrivateStoragePath(item.assetPath);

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
          {item.productKeys
            .map((key) => marketingMaterialsProductDisplayName(key, locale, labels.unknownProduct))
            .join(", ")}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {shareTarget ? (
          <button
            type="button"
            className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
            onClick={() => onCopy(shareTarget, `${item.id}-link`)}
          >
            {copied === `${item.id}-link` ? labels.premium.copied : labels.actions.copyLink}
          </button>
        ) : null}
        {item.type === "email" ? (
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
        ) : null}
        {privateAsset || isSafePublicHref(item.assetPath) ? (
          <button
            type="button"
            className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
            onClick={() => void downloadPrivate(item)}
          >
            {labels.actions.download}
          </button>
        ) : null}
        <button
          type="button"
          className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
          onClick={() => onToggleFavorite(item.id, !item.favorite)}
        >
          {item.favorite ? labels.actions.unfavorite : labels.actions.favorite}
        </button>
      </div>
    </article>
  );
}
