"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  Handshake,
  Megaphone,
  MessageCircle,
  Search,
  ShieldCheck,
  Target,
  Users,
  CalendarCheck,
  Presentation,
} from "lucide-react";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";
import {
  SALES_GUIDE_ACTION_HREFS,
  SALES_GUIDE_ARTICLES,
  SALES_GUIDE_CATEGORY_IDS,
  SALES_GUIDE_START_PATH,
  type SalesGuideCategoryId,
} from "@/lib/sales-guide/catalog";
import { searchSalesGuideArticles, searchSalesGuideFaq } from "@/lib/sales-guide/search";
import type { SalesGuideLocalePack } from "@/lib/sales-guide/types";

export type SellerSalesGuideLabels = {
  searchLabel: string;
  searchPlaceholder: string;
  startTitle: string;
  startBody: string;
  categoriesTitle: string;
  articleCount: string;
  faqTitle: string;
  back: string;
  noResults: string;
  intro: string;
  steps: string;
  example: string;
  questions: string;
  mistakes: string;
  next: string;
  related: string;
  openAction: string;
  filterAll: string;
  productFilter: string;
  shortcutsTitle: string;
  materials: string;
  email: string;
  campaigns: string;
  products: string;
  academy: string;
  illustrationNote: string;
  learningNote: string;
  processTitle: string;
  suggestionsTitle: string;
  suggestionFind: string;
  suggestionPresent: string;
  suggestionPractice: string;
  suggestionQuestions: string;
  suggestionPrice: string;
  suggestionPlan: string;
  process: string[];
  categories: Record<SalesGuideCategoryId, { title: string; body: string }>;
  actions: Record<keyof typeof SALES_GUIDE_ACTION_HREFS, string>;
  productsFilter: Record<"all" | "kompis_web" | "kompis_bedrift" | "sales_partner", string>;
};

const CATEGORY_ICONS = {
  find: Users,
  prospect: Search,
  contact: MessageCircle,
  needs: Target,
  present: Presentation,
  objections: Handshake,
  marketing: Megaphone,
  convert: CalendarCheck,
  retain: Handshake,
  plan: BookOpen,
  rules: ShieldCheck,
} as const;

const PROCESS_ARTICLES = ["SG01", "SG11", "SG16", "SG21", "SG33", "SG36"] as const;

export function SellerSalesGuide({
  pack,
  labels,
}: {
  pack: SalesGuideLocalePack;
  labels: SellerSalesGuideLabels;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const articleId = searchParams.get("article");
  const faqId = searchParams.get("faq");
  const categoryParam = searchParams.get("category");
  const productParam = searchParams.get("product") ?? "all";
  const [query, setQuery] = useState(searchParams.get("q") ?? "");

  const categoryId = SALES_GUIDE_CATEGORY_IDS.includes(categoryParam as SalesGuideCategoryId)
    ? (categoryParam as SalesGuideCategoryId)
    : null;

  const articles = useMemo(
    () => searchSalesGuideArticles(pack, SALES_GUIDE_ARTICLES, query, categoryId, productParam),
    [pack, query, categoryId, productParam],
  );
  const faqs = useMemo(() => searchSalesGuideFaq(pack, query), [pack, query]);

  function articleHref(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("article", id);
    params.delete("faq");
    return `${pathname}?${params.toString()}`;
  }

  function replaceParams(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    const suffix = params.toString();
    router.replace(suffix ? `${pathname}?${suffix}` : pathname, { scroll: false });
  }

  const selectedArticle = articleId ? pack.articles[articleId] : null;
  const selectedMeta = articleId
    ? SALES_GUIDE_ARTICLES.find((item) => item.id === articleId)
    : null;
  const selectedFaq = faqId ? pack.faq[faqId] : null;

  if (selectedArticle && selectedMeta) {
    return (
      <article className="space-y-5">
        <button
          type="button"
          onClick={() => replaceParams({ article: null, faq: null })}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-[#5538D3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
        >
          {labels.back}
        </button>
        <header className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7C3AED]">
            {labels.categories[selectedMeta.categoryId].title}
          </p>
          <h2 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
            {selectedArticle.title}
          </h2>
          <p className="max-w-3xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
            {selectedArticle.summary}
          </p>
        </header>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{labels.intro}</h3>
          <p className="max-w-3xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
            {selectedArticle.intro}
          </p>
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{labels.steps}</h3>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
            {selectedArticle.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{labels.example}</h3>
          <p className="max-w-3xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
            {selectedArticle.example}
          </p>
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{labels.questions}</h3>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
            {selectedArticle.questions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{labels.mistakes}</h3>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
            {selectedArticle.mistakes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{labels.next}</h3>
          <p className="max-w-3xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">{selectedArticle.next}</p>
        </section>
        <Link
          href={SALES_GUIDE_ACTION_HREFS[selectedMeta.action]}
          className="inline-flex min-h-11 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] focus-visible:ring-offset-2"
        >
          {labels.openAction}: {labels.actions[selectedMeta.action]}
        </Link>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{labels.related}</h3>
          <div className="flex flex-wrap gap-2">
            {selectedMeta.related.map((id) => (
              <Link
                key={id}
                href={articleHref(id)}
                className="inline-flex min-h-11 items-center rounded-xl border border-[#E4DDF5] px-3 text-sm font-semibold text-[#5538D3]"
              >
                {pack.articles[id]?.title ?? id}
              </Link>
            ))}
          </div>
        </section>
      </article>
    );
  }

  if (selectedFaq && faqId) {
    return (
      <article className="space-y-4">
        <button
          type="button"
          onClick={() => replaceParams({ faq: null })}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-[#5538D3]"
        >
          {labels.back}
        </button>
        <h2 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">{selectedFaq.question}</h2>
        <p className="max-w-3xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">{selectedFaq.answer}</p>
        <div className="flex flex-wrap gap-2">
          {selectedFaq.articles.map((id) => (
            <Link
              key={id}
              href={articleHref(id)}
              className="inline-flex min-h-11 items-center rounded-xl border border-[#E4DDF5] px-3 text-sm font-semibold text-[#5538D3]"
            >
              {pack.articles[id]?.title ?? id}
            </Link>
          ))}
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">{labels.learningNote}</p>
      <p className="max-w-3xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">{labels.illustrationNote}</p>

      <label className="block space-y-2">
        <span className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{labels.searchLabel}</span>
        <input
          value={query}
          onChange={(event) => {
            const value = event.target.value;
            setQuery(value);
            replaceParams({ q: value || null });
          }}
          placeholder={labels.searchPlaceholder}
          className="min-h-11 w-full rounded-xl border border-[#E4DDF5] bg-white px-3 text-sm text-[color:var(--aipify-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
        />
      </label>

      <div className="flex flex-wrap gap-2" role="group" aria-label={labels.productFilter}>
        {(["all", "kompis_web", "kompis_bedrift", "sales_partner"] as const).map((product) => {
          const active = productParam === product;
          return (
            <button
              key={product}
              type="button"
              onClick={() => replaceParams({ product: product === "all" ? null : product })}
              className={`inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A] ${
                active ? "border-2 border-[#16A34A] bg-white text-[color:var(--aipify-text-primary)]" : "border border-[#E4DDF5] text-[#475569]"
              }`}
            >
              {labels.productsFilter[product]}
            </button>
          );
        })}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.processTitle}</h2>
        <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {PROCESS_ARTICLES.map((id, index) => (
            <li key={id}>
              <Link
                href={articleHref(id)}
                className="flex min-h-11 items-start gap-3 rounded-2xl border border-[#E4DDF5] bg-white p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]"
              >
                <span className="text-sm font-semibold text-[#7C3AED]">{index + 1}</span>
                <span className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{labels.process[index]}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.suggestionsTitle}</h2>
        <div className="flex flex-wrap gap-2">
          {[
            labels.suggestionFind,
            labels.suggestionPresent,
            labels.suggestionPractice,
            labels.suggestionQuestions,
            labels.suggestionPrice,
            labels.suggestionPlan,
          ].map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => dispatchOpenKompis(suggestion)}
              className="inline-flex min-h-11 items-center rounded-xl border border-[#E4DDF5] px-3 text-left text-sm font-semibold text-[#5538D3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.startTitle}</h2>
        <p className="max-w-3xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">{labels.startBody}</p>
        <ol className="grid gap-3 md:grid-cols-2">
          {SALES_GUIDE_START_PATH.map((id, index) => (
            <li key={id}>
              <Link
                href={articleHref(id)}
                className="flex min-h-11 items-start gap-3 rounded-2xl border border-[#E4DDF5] bg-white p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]"
              >
                <span className="text-sm font-semibold text-[#7C3AED]">{index + 1}</span>
                <span className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                  {pack.articles[id]?.title}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.categoriesTitle}</h2>
          {categoryId ? (
            <button
              type="button"
              onClick={() => replaceParams({ category: null })}
              className="text-sm font-semibold text-[#5538D3]"
            >
              {labels.filterAll}
            </button>
          ) : null}
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {SALES_GUIDE_CATEGORY_IDS.map((id) => {
            const Icon = CATEGORY_ICONS[id];
            const count = SALES_GUIDE_ARTICLES.filter((article) => article.categoryId === id).length;
            const active = categoryId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => replaceParams({ category: active ? null : id, article: null, faq: null })}
                className={`rounded-2xl border p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A] ${
                  active ? "border-2 border-[#16A34A] bg-white" : "border-[#E4DDF5] bg-white"
                }`}
              >
                <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="block text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                  {labels.categories[id].title}
                </span>
                <span className="mt-1 block text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
                  {labels.categories[id].body}
                </span>
                <span className="mt-2 block text-sm font-semibold text-[#5538D3]">
                  {labels.articleCount.replace("{count}", String(count))}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.shortcutsTitle}</h2>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["materials", labels.materials],
              ["email", labels.email],
              ["campaigns", labels.campaigns],
              ["products", labels.products],
              ["academy", labels.academy],
            ] as const
          ).map(([id, label]) => (
            <Link
              key={id}
              href={SALES_GUIDE_ACTION_HREFS[id]}
              className="inline-flex min-h-11 items-center rounded-xl border border-[#E4DDF5] px-3 text-sm font-semibold text-[#5538D3]"
            >
              {label}
            </Link>
          ))}
        </div>
      </section>

      {articles.length === 0 && faqs.length === 0 ? (
        <p className="text-sm leading-6 text-[color:var(--aipify-text-secondary)]">{labels.noResults}</p>
      ) : categoryId || query.trim() || productParam !== "all" ? (
        <section className="space-y-3">
          <ul className="space-y-2">
            {articles.map((article) => (
              <li key={article.id}>
                <Link
                  href={articleHref(article.id)}
                  className="block rounded-2xl border border-[#E4DDF5] bg-white p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]"
                >
                  <span className="block text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                    {pack.articles[article.id]?.title}
                  </span>
                  <span className="mt-1 block text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
                    {pack.articles[article.id]?.summary}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.faqTitle}</h2>
        <ul className="space-y-2">
          {faqs.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => replaceParams({ faq: item.id, article: null })}
                className="w-full rounded-2xl border border-[#E4DDF5] bg-white p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]"
              >
                <span className="block text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                  {item.text.question}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
