"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PlatformEmptyState } from "@/components/platform/PlatformEmptyState";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  labelForKnowledgeCategory,
  parseAppPublishedKnowledgeList,
  type AppKnowledgeLabels,
  type AppPublishedKnowledgeItem,
} from "@/lib/app-portal/published-knowledge";
import { fetchClientActiveLocales } from "@/lib/global-language-center/fetch-active-locales-client";
import { getCustomerActiveLocaleDefinitions } from "@/lib/i18n/customer-active-locale-registry";

type KnowledgeLocaleOption = {
  id: string;
  nativeName: string;
};

type AppPortalKnowledgePanelProps = {
  labels: AppKnowledgeLabels;
  locale: string;
  initialArticleId?: string;
};

const PAGE_SIZE = 20;

function bootstrapKnowledgeLocales(): KnowledgeLocaleOption[] {
  return getCustomerActiveLocaleDefinitions().map((row) => ({
    id: row.locale,
    nativeName: row.nativeLabel,
  }));
}

export function AppPortalKnowledgePanel({
  labels,
  locale,
  initialArticleId,
}: AppPortalKnowledgePanelProps) {
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [category, setCategory] = useState("");
  const [items, setItems] = useState<AppPublishedKnowledgeItem[]>([]);
  const [categories, setCategories] = useState<Array<{ key: string; count: number }>>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [selected, setSelected] = useState<AppPublishedKnowledgeItem | null>(null);
  const [missingArticle, setMissingArticle] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [contentLocale, setContentLocale] = useState(locale);
  const [localeOptions, setLocaleOptions] = useState<KnowledgeLocaleOption[]>(bootstrapKnowledgeLocales);

  useEffect(() => {
    setContentLocale(locale);
  }, [locale]);

  useEffect(() => {
    let cancelled = false;
    void fetchClientActiveLocales().then((locales) => {
      if (cancelled || !locales) return;
      setLocaleOptions(
        locales.map((row) => ({
          id: row.id,
          nativeName: row.nativeName,
        })),
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const load = useCallback(
    async (nextOffset = 0, append = false) => {
      if (append) setLoadingMore(true);
      else {
        setLoading(true);
        setFailed(false);
        setPermissionDenied(false);
      }
      const params = new URLSearchParams();
      params.set("locale", contentLocale);
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", String(nextOffset));
      if (category) params.set("category", category);
      if (appliedQuery.trim()) params.set("search", appliedQuery.trim());
      const res = await fetch(`/api/app-portal/knowledge?${params.toString()}`);
      if (!res.ok) {
        if (!append) {
          setItems([]);
          setFailed(true);
          setPermissionDenied(res.status === 403);
        }
        setLoading(false);
        setLoadingMore(false);
        return;
      }
      const parsed = parseAppPublishedKnowledgeList(await res.json());
      setItems((current) => (append ? [...current, ...parsed.items] : parsed.items));
      setCategories(parsed.categories);
      setTotal(parsed.total);
      setOffset(nextOffset + parsed.items.length);
      setLoading(false);
      setLoadingMore(false);
    },
    [appliedQuery, category, contentLocale],
  );

  useEffect(() => {
    void load(0, false);
  }, [load]);

  useEffect(() => {
    if (!initialArticleId) {
      setSelected(null);
      setMissingArticle(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      const res = await fetch(
        `/api/app-portal/knowledge/${encodeURIComponent(initialArticleId)}?locale=${encodeURIComponent(contentLocale)}`,
      );
      if (cancelled) return;
      if (!res.ok) {
        setSelected(null);
        setMissingArticle(true);
        if (res.status === 403) setPermissionDenied(true);
        return;
      }
      const payload = (await res.json()) as { article?: AppPublishedKnowledgeItem };
      setSelected(payload.article ?? null);
      setMissingArticle(!payload.article);
    })();
    return () => {
      cancelled = true;
    };
  }, [initialArticleId, contentLocale]);

  const openCompanion = (prompt: string) => {
    dispatchOpenKompis(prompt);
  };
  const companionPromptForArticle = (article: AppPublishedKnowledgeItem | null) => {
    const title = article?.title?.trim();
    return title ? `${labels.askCompanion}: ${title}` : `${labels.askCompanion}: ${labels.title}`;
  };
  const visibleLocaleOptions = localeOptions.some((row) => row.id === contentLocale)
    ? localeOptions
    : [{ id: contentLocale, nativeName: contentLocale.toUpperCase() }, ...localeOptions];

  return (
    <div className={`${AppLayoutClasses.pageWidth} space-y-6`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{labels.title}</h1>
          <p className="mt-2 max-w-3xl text-slate-600">{labels.subtitle}</p>
        </div>
        <button
          type="button"
          className="inline-flex h-10 items-center rounded-lg bg-aipify-companion px-4 text-sm font-medium text-white"
          onClick={() => openCompanion(companionPromptForArticle(selected))}
        >
          {labels.askCompanion}
        </button>
      </div>

      <div className="flex flex-wrap gap-2" role="listbox" aria-label={labels.languages}>
        {visibleLocaleOptions.map((option) => {
          const active = option.id === contentLocale;
          return (
            <button
              key={option.id}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => setContentLocale(option.id)}
              className={`inline-flex h-9 items-center rounded-xl px-3 text-sm font-medium ${
                active
                  ? "border-2 border-[#16A34A] bg-white text-slate-900"
                  : "border border-aipify-border bg-white text-slate-700"
              }`}
            >
              {option.nativeName}
            </button>
          );
        })}
      </div>

      <form
        className="flex flex-col gap-3 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          setAppliedQuery(query);
        }}
      >
        <label className="sr-only" htmlFor="app-knowledge-search">
          {labels.search}
        </label>
        <input
          id="app-knowledge-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={labels.searchPlaceholder}
          className="h-11 w-full rounded-lg border border-aipify-border bg-white px-3 text-sm"
        />
        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center rounded-lg border border-aipify-border bg-white px-4 text-sm font-medium"
        >
          {labels.search}
        </button>
      </form>

      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav aria-label={labels.categories} className={AppLayoutClasses.cardMuted}>
          <p className="text-sm font-semibold text-slate-900">{labels.categories}</p>
          <div className="mt-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setCategory("")}
              className={`rounded-lg px-3 py-2 text-left text-sm ${
                category === ""
                  ? "border border-[#16A34A] bg-white text-slate-900"
                  : "border border-transparent text-slate-700"
              }`}
            >
              {labels.allCategories}
            </button>
            {categories.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setCategory(item.key)}
                className={`rounded-lg px-3 py-2 text-left text-sm ${
                  category === item.key
                    ? "border border-[#16A34A] bg-white text-slate-900"
                    : "border border-transparent text-slate-700"
                }`}
              >
                {labelForKnowledgeCategory(labels, item.key)}
                <span className="ml-2 text-slate-500">{item.count}</span>
              </button>
            ))}
          </div>
        </nav>

        <div className="space-y-3">
          {loading ? (
            <div className="flex min-h-[240px] items-center justify-center">
              <AipifyLoader centered />
              <p className="sr-only">{labels.loading}</p>
            </div>
          ) : null}
          {failed ? (
            <div className="space-y-3">
              <PlatformEmptyState
                title={labels.loadErrorTitle}
                message={permissionDenied ? labels.loadErrorPermission : labels.loadErrorBody}
                primaryAction={{ label: labels.retry, onClick: () => void load(0, false) }}
              />
              <button
                type="button"
                className="inline-flex h-10 items-center rounded-lg bg-aipify-companion px-4 text-sm font-medium text-white"
                onClick={() => openCompanion(companionPromptForArticle(null))}
              >
                {labels.askCompanion}
              </button>
            </div>
          ) : null}
          {missingArticle && !failed ? (
            <PlatformEmptyState
              title={labels.missingArticle}
              message={labels.emptyBody}
              primaryAction={{
                label: labels.back,
                onClick: () => {
                  window.location.assign("/app/support/knowledge");
                },
              }}
            />
          ) : null}
          {!loading && !failed && !missingArticle && items.length === 0 && !selected ? (
            <PlatformEmptyState
              title={appliedQuery ? labels.emptySearch : labels.emptyTitle}
              message={labels.emptyBody}
              primaryAction={{
                label: labels.askCompanion,
                onClick: () => openCompanion(companionPromptForArticle(null)),
              }}
            />
          ) : null}
          {selected && !failed ? (
            <article className={AppLayoutClasses.card}>
              <Link
                href="/app/support/knowledge"
                className="text-sm font-medium text-violet-700 hover:underline"
              >
                {labels.back}
              </Link>
              <h2 className="mt-3 text-xl font-semibold text-slate-900">{selected.title}</h2>
              {selected.translation_missing ? (
                <p className="mt-2 text-sm text-amber-800">
                  {labels.missingTranslation} {labels.originalMarked}: {selected.original_locale ?? selected.locale}
                </p>
              ) : null}
              <p className="mt-3 text-sm leading-6 text-slate-700">{selected.summary}</p>
              <button
                type="button"
                className="mt-4 inline-flex h-10 items-center rounded-lg bg-aipify-companion px-4 text-sm font-medium text-white"
                onClick={() => openCompanion(companionPromptForArticle(selected))}
              >
                {labels.askCompanion}
              </button>
            </article>
          ) : null}
          {!failed && !selected
            ? items.map((item) => {
                const isOpen = openId === item.id;
                return (
                  <article key={item.id} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <button
                      type="button"
                      onClick={() => setOpenId(isOpen ? null : item.id)}
                      className="flex w-full items-center justify-between px-5 py-4 text-left"
                    >
                      <span className="font-medium text-slate-900">{item.title}</span>
                      <span className="text-slate-400">{isOpen ? "−" : "+"}</span>
                    </button>
                    {isOpen ? (
                      <div className="border-t border-slate-100 px-5 py-4 text-sm text-slate-600">
                        {item.translation_missing ? (
                          <p className="mb-2 text-amber-800">
                            {labels.missingTranslation} {labels.originalMarked}: {item.original_locale ?? item.locale}
                          </p>
                        ) : null}
                        <p>{item.summary}</p>
                        <div className="mt-3 flex flex-wrap gap-3">
                          <Link
                            href={`/app/support/knowledge/${encodeURIComponent(item.slug || item.id)}`}
                            className="inline-flex text-sm font-medium text-violet-700 hover:underline"
                          >
                            {labels.openArticle}
                          </Link>
                          <button
                            type="button"
                            className="inline-flex text-sm font-medium text-violet-700 hover:underline"
                            onClick={() => openCompanion(companionPromptForArticle(item))}
                          >
                            {labels.askCompanion}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </article>
                );
              })
            : null}
          {!failed && !selected && items.length < total ? (
            <button
              type="button"
              className="inline-flex h-10 items-center rounded-lg border border-aipify-border bg-white px-4 text-sm font-medium"
              onClick={() => void load(offset, true)}
              disabled={loadingMore}
            >
              {labels.loadMore}
            </button>
          ) : null}
        </div>
      </div>

      <section className={AppLayoutClasses.cardMuted}>
        <p className="text-sm text-slate-700">{labels.footer}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            className="inline-flex h-10 items-center rounded-lg bg-aipify-companion px-4 text-sm font-medium text-white"
            onClick={() => openCompanion(companionPromptForArticle(selected))}
          >
            {labels.askCompanion}
          </button>
          <Link
            href="/app/support/requests?new=1"
            className="inline-flex h-10 items-center rounded-lg border border-aipify-border bg-white px-4 text-sm font-medium"
          >
            {labels.contactSupport}
          </Link>
        </div>
      </section>
    </div>
  );
}
