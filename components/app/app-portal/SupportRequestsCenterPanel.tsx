"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { PlatformEmptyState } from "@/components/platform/PlatformEmptyState";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { SUPPORT_ASSISTANT_CONTEXT_STORAGE_KEY } from "@/lib/app-portal/support-assistant";
import {
  filterItemsByInboxView,
  formatSupportActivityAt,
  lastVisiblePreview,
  parseSupportRequestList,
  sortItemsByActivityDesc,
  supportPriorityTone,
  supportStatusTone,
  supportTicketReference,
  type SupportInboxView,
  type SupportProductOption,
  type SupportRequestCategory,
  type SupportRequestItem,
  type SupportRequestListResponse,
  type SupportRequestPriority,
  type SupportRequestsLabels,
} from "@/lib/app-portal/support-requests";
import {
  buildCustomerProfileChangePrefill,
  CUSTOMER_PROFILE_CHANGE_CATEGORY,
  isCustomerProfileChangeIntent,
} from "@/lib/app-portal/support-requests/profile-change-intent";
import type { SupportRequestErrorCode } from "@/lib/app-portal/support-requests/error-codes";
import type { SupportRequestContextDto } from "@/lib/app-portal/support-requests/context-dto";

type Props = {
  labels: SupportRequestsLabels;
  locale: string;
};

const CATEGORIES: SupportRequestCategory[] = [
  "technical", "billing", "integrations", "business_packs", "account", "security", "general",
];
const PRIORITIES: SupportRequestPriority[] = ["low", "medium", "high", "urgent"];
const VIEWS: SupportInboxView[] = ["all", "open", "waiting", "closed"];

type SenderContext = {
  fullName: string;
  initials: string | null;
  workspaceName: string;
  companyName: string;
  customerNumber: string;
  avatarUrl: string | null;
};

export function SupportRequestsCenterPanel({ labels, locale }: Props) {
  const [data, setData] = useState<SupportRequestListResponse | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadErrorCode, setLoadErrorCode] = useState<SupportRequestErrorCode | "read_failed">("read_failed");
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<SupportInboxView>("all");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState("");
  const [search, setSearch] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [mode, setMode] = useState<"inbox" | "create">("inbox");
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCategory, setFormCategory] = useState<SupportRequestCategory>("general");
  const [formPriority, setFormPriority] = useState<SupportRequestPriority>("medium");
  const [formProduct, setFormProduct] = useState("");
  const [products, setProducts] = useState<SupportProductOption[]>([]);
  const [productsReadUnavailable, setProductsReadUnavailable] = useState(false);
  const [sender, setSender] = useState<SenderContext | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (priority) params.set("priority", priority);
    if (search.trim()) params.set("search", search.trim());
    const res = await fetch(`/api/aipify/support-requests?${params}`);
    if (res.ok) {
      setData(parseSupportRequestList(await res.json()));
    } else {
      setData(null);
      setLoadFailed(true);
      try {
        const payload = (await res.json()) as { error_code?: SupportRequestErrorCode };
        setLoadErrorCode(payload.error_code ?? "read_failed");
      } catch {
        setLoadErrorCode("read_failed");
      }
    }
    setLoading(false);
  }, [category, priority, search]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const openCreate = params.get("new") === "1" || params.get("create") === "1" || params.get("from") === "assistant" || params.get("from") === "companion";
    if (openCreate) {
      queueMicrotask(() => setMode("create"));
    }

    const categoryParam = (params.get("category") ?? "").trim();
    if (
      categoryParam &&
      (CATEGORIES as readonly string[]).includes(categoryParam)
    ) {
      queueMicrotask(() =>
        setFormCategory(categoryParam as SupportRequestCategory),
      );
    }

    if (isCustomerProfileChangeIntent(params.get("intent"))) {
      const prefill = buildCustomerProfileChangePrefill({
        title: labels.form.profileChangeTitle,
        description: labels.form.profileChangeDescription,
      });
      queueMicrotask(() => {
        setMode("create");
        setFormCategory(CUSTOMER_PROFILE_CHANGE_CATEGORY);
        setFormTitle(prefill.title);
        setFormDescription(prefill.description);
        setFormProduct(prefill.relatedModule);
      });
    }

    const subjectParam = (params.get("subject") ?? "").trim();
    if (subjectParam) {
      queueMicrotask(() => setFormTitle(subjectParam.slice(0, 180)));
    }

    if (params.get("from") !== "assistant" && params.get("from") !== "companion") return;
    const raw = sessionStorage.getItem(SUPPORT_ASSISTANT_CONTEXT_STORAGE_KEY);
    if (!raw) return;
    try {
      const ctx = JSON.parse(raw) as { context?: Record<string, unknown> };
      const c = ctx.context;
      queueMicrotask(() => {
        if (c?.question_asked) setFormTitle(String(c.question_asked));
        if (c?.article_title) {
          setFormDescription(String(c.article_title));
        }
        const mod = c?.related_module ? String(c.related_module) : "";
        if (mod === "billing") setFormCategory("billing");
        else if (mod === "integrations") setFormCategory("integrations");
        else if (mod === "business_packs") setFormCategory("business_packs");
        else if (mod === "organization" || mod === "account") setFormCategory("account");
        if (mod) setFormProduct(mod);
        setMode("create");
      });
      sessionStorage.removeItem(SUPPORT_ASSISTANT_CONTEXT_STORAGE_KEY);
    } catch {
      /* ignore malformed context */
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch on filter change
    void load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    async function loadCreateContext() {
      try {
        const res = await fetch(
          `/api/aipify/support-requests/context?locale=${encodeURIComponent(locale)}`,
        );
        if (!res.ok) {
          if (!cancelled) {
            setSender(null);
            setProducts([]);
            setProductsReadUnavailable(true);
          }
          return;
        }
        const body = (await res.json()) as SupportRequestContextDto | { ok?: false };
        if (!body || body.ok !== true) {
          if (!cancelled) {
            setSender(null);
            setProducts([]);
            setProductsReadUnavailable(true);
          }
          return;
        }
        const fullName = (body.sender.fullName ?? "").trim();
        const companyName = (body.sender.companyName ?? "").trim();
        const workspaceName = (body.sender.workspaceName ?? "").trim();
        if (!cancelled) {
          setSender({
            // Never substitute the generic customerSender label ("Deg") as a person name.
            fullName,
            initials: body.sender.initials,
            workspaceName,
            companyName,
            customerNumber: body.sender.customerNumber ?? "",
            avatarUrl: body.sender.avatarUrl,
          });
          setProducts(body.products.items);
          setProductsReadUnavailable(body.products.readUnavailable);
        }
      } catch {
        if (!cancelled) {
          setSender(null);
          setProducts([]);
          setProductsReadUnavailable(true);
        }
      }
    }
    void loadCreateContext();
    return () => {
      cancelled = true;
    };
  }, [locale]);

  const items = useMemo(() => {
    const sorted = sortItemsByActivityDesc(data?.items ?? []);
    return filterItemsByInboxView(sorted, view);
  }, [data?.items, view]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [items.length, view, search, category, priority]);

  async function createRequest() {
    if (submitting) return;
    if (!formTitle.trim()) {
      setFormError(labels.form.validationTitle);
      return;
    }
    if (!formDescription.trim()) {
      setFormError(labels.form.validationDescription);
      return;
    }
    setSubmitting(true);
    setFormError(null);
    const res = await fetch("/api/aipify/support-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: formTitle.trim().slice(0, 200),
        description: formDescription.slice(0, 5000),
        category: formCategory,
        priority: formPriority,
        related_module: formProduct || undefined,
      }),
    });
    setSubmitting(false);
    if (res.ok) {
      const body = (await res.json()) as { request?: { id?: string } };
      const id = body.request?.id ?? null;
      setCreatedId(id);
      setFormTitle("");
      setFormDescription("");
      setFormProduct("");
      // Keep create mode so the success dialog can show reference + next actions.
      void load();
      return;
    }
    setFormError(labels.form.submitError);
  }

  function abandonCreate() {
    setMode("inbox");
    setFormError(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("new");
      url.searchParams.delete("create");
      url.searchParams.delete("from");
      url.searchParams.delete("intent");
      url.searchParams.delete("category");
      window.history.replaceState({}, "", url.pathname + (url.search ? url.search : ""));
    }
  }

  if (loading && !data) {
    return (
      <div className={`${AppLayoutClasses.pageWidth} flex min-h-[40vh] flex-col items-center justify-center text-center`}>
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-violet-200 border-t-violet-600" aria-hidden />
        <p className="sr-only">{labels.loading}</p>
      </div>
    );
  }

  if (loadFailed && !data) {
    return (
      <div className={`${AppLayoutClasses.pageWidth} space-y-5`}>
        <PlatformEmptyState
          title={labels.loadErrorTitle}
          message={
            loadErrorCode === "subscription_required"
              ? labels.loadErrorSubscription
              : loadErrorCode === "permission_denied"
                ? labels.loadErrorPermission
                : loadErrorCode === "customer_link_missing"
                  ? labels.loadErrorCustomerLink
                  : loadErrorCode === "organization_selection_required"
                    ? labels.loadErrorSelection
                    : loadErrorCode === "contract_missing"
                      ? labels.loadErrorContract
                      : labels.loadErrorBody
          }
          primaryAction={
            loadErrorCode === "subscription_required"
              ? { label: labels.openLicense, href: "/app/license" }
              : { label: labels.retry, onClick: () => void load() }
          }
        />
        <div className="flex justify-center">
          <HomeKompisHelpButton
            label={labels.askKompis}
            query={`${labels.askKompis}: ${labels.title}`}
          />
        </div>
      </div>
    );
  }

  if (mode === "create") {
    return (
      <div className={`${AppLayoutClasses.pageWidth} space-y-6`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={abandonCreate}
              className="text-sm font-medium text-violet-700 hover:underline"
            >
              ← {labels.backToInbox}
            </button>
            <h1 className="mt-3 text-2xl font-semibold text-slate-900">{labels.form.title}</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">{labels.form.subtitle}</p>
          </div>
          <HomeKompisHelpButton
            label={labels.askKompis}
            query={`${labels.askKompis}: ${labels.form.title}`}
          />
        </div>

        <section className={AppLayoutClasses.card}>
          <h2 className="text-sm font-semibold text-slate-900">{labels.form.senderTitle}</h2>
          <div className="mt-4 flex items-center gap-3">
            <SenderAvatar sender={sender} />
            <div className="min-w-0 text-sm">
              <p className="font-medium text-slate-900">
                {sender?.fullName?.trim() ||
                  sender?.companyName?.trim() ||
                  sender?.workspaceName?.trim() ||
                  labels.customerSender}
              </p>
              {sender?.companyName && sender.companyName !== "—" ? (
                <p className="text-slate-600">
                  {labels.form.senderCompany}: {sender.companyName}
                  {sender.workspaceName &&
                  sender.workspaceName !== "—" &&
                  sender.workspaceName !== sender.companyName
                    ? ` · ${labels.form.senderWorkspace}: ${sender.workspaceName}`
                    : null}
                </p>
              ) : null}
              {sender?.customerNumber ? (
                <p className="text-slate-500">
                  {labels.form.senderCustomerNumber}: {sender.customerNumber}
                </p>
              ) : null}
            </div>
          </div>
        </section>

        <section className={`${AppLayoutClasses.card} space-y-5`}>
          <Field label={labels.form.titleLabel} requiredHint={labels.form.required}>
            <input
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder={labels.form.titlePlaceholder}
              maxLength={200}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
            />
          </Field>

          <Field label={labels.form.category} requiredHint={labels.form.required}>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label={labels.form.category}>
              {CATEGORIES.map((c) => {
                const selected = formCategory === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setFormCategory(c)}
                    className={`rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                      selected
                        ? "border-violet-500 bg-violet-50 text-violet-950 ring-2 ring-violet-200"
                        : "border-slate-200 bg-slate-50/80 text-slate-800 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    {labels.categories[c]}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label={labels.form.priority} requiredHint={labels.form.required}>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label={labels.form.priority}>
              {PRIORITIES.map((p) => {
                const selected = formPriority === p;
                const tone = supportPriorityTone(p);
                const toneCls =
                  tone === "urgent"
                    ? selected
                      ? "border-rose-500 bg-rose-50 ring-2 ring-rose-200 text-rose-950"
                      : "border-rose-100 bg-rose-50/60 text-rose-900 hover:border-rose-200"
                    : tone === "high"
                      ? selected
                        ? "border-amber-500 bg-amber-50 ring-2 ring-amber-200 text-amber-950"
                        : "border-amber-100 bg-amber-50/60 text-amber-900 hover:border-amber-200"
                      : tone === "medium"
                        ? selected
                          ? "border-sky-500 bg-sky-50 ring-2 ring-sky-200 text-sky-950"
                          : "border-sky-100 bg-sky-50/60 text-sky-900 hover:border-sky-200"
                        : selected
                          ? "border-slate-400 bg-slate-100 ring-2 ring-slate-200 text-slate-900"
                          : "border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300";
                return (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setFormPriority(p)}
                    className={`rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition ${toneCls}`}
                  >
                    {labels.priorities[p]}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs text-slate-500">{labels.priorityHints[formPriority]}</p>
          </Field>

          <Field label={labels.form.product}>
            {products.length > 0 ? (
              <select
                value={formProduct}
                onChange={(e) => setFormProduct(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              >
                <option value="">{labels.form.productNone}</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-500">
                {productsReadUnavailable
                  ? labels.form.productReadUnavailable
                  : labels.form.productUnavailable}
              </p>
            )}
          </Field>

          <Field label={labels.form.descriptionLabel} requiredHint={labels.form.required}>
            <textarea
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder={labels.form.descriptionPlaceholder}
              rows={8}
              maxLength={5000}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
            />
          </Field>

          {formError ? <p className="text-sm text-rose-700" role="alert">{formError}</p> : null}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void createRequest()}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-60"
            >
              <PlusIcon />
              {labels.form.submit}
            </button>
            <button
              type="button"
              onClick={abandonCreate}
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              {labels.form.cancel}
            </button>
          </div>
        </section>

        {createdId ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="support-create-success-title"
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center"
          >
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
              <h2
                id="support-create-success-title"
                className="text-lg font-semibold text-slate-900"
              >
                {labels.form.successTitle}
              </h2>
              <p className="mt-2 text-sm text-slate-600">{labels.form.successBody}</p>
              <p className="mt-3 text-sm font-medium text-slate-800">
                {labels.reference}: {createdId.slice(0, 8).toUpperCase()}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link
                  href={`/app/support/requests/${createdId}`}
                  className="inline-flex items-center rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-700"
                >
                  {labels.form.openCase}
                </Link>
                <button
                  type="button"
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  onClick={() => {
                    setCreatedId(null);
                    setMode("inbox");
                  }}
                >
                  {labels.form.dismissSuccess}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={`${AppLayoutClasses.pageWidth} space-y-5`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{labels.title}</h1>
          <p className="mt-1 text-sm text-slate-600">{labels.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <HomeKompisHelpButton
            label={labels.askKompis}
            query={`${labels.askKompis}: ${labels.title}`}
          />
          <button
            type="button"
            onClick={() => setMode("create")}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-700"
          >
            <PlusIcon />
            {labels.createRequest}
          </button>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={labels.filters.status}>
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                view === v
                  ? "bg-violet-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {labels.views[v]}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <form
            className="min-w-[220px] flex-1"
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(searchDraft);
            }}
          >
            <label className="sr-only" htmlFor="support-inbox-search">{labels.filters.search}</label>
            <input
              id="support-inbox-search"
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder={labels.filters.searchPlaceholder}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </form>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label={labels.filters.category}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="">{labels.filters.all} — {labels.filters.category}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{labels.categories[c]}</option>
            ))}
          </select>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            aria-label={labels.filters.priority}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="">{labels.filters.all} — {labels.filters.priority}</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{labels.priorities[p]}</option>
            ))}
          </select>
        </div>
      </section>

      {items.length === 0 ? (
        <section className={`${AppLayoutClasses.card} text-center`}>
          <h2 className="text-lg font-semibold text-slate-900">{labels.emptyTitle}</h2>
          <p className="mt-2 text-sm text-slate-600">{labels.emptyBody}</p>
          <button
            type="button"
            onClick={() => setMode("create")}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-medium text-white"
          >
            <PlusIcon />
            {labels.emptyAction}
          </button>
        </section>
      ) : (
        <div
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          role="listbox"
          aria-label={labels.title}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setSelectedIndex((i) => Math.min(i + 1, items.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setSelectedIndex((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter") {
              const item = items[selectedIndex];
              if (item) window.location.href = `/app/support/requests/${item.id}`;
            }
          }}
        >
          <ul className="divide-y divide-slate-100">
            {items.map((item, index) => (
              <InboxRow
                key={item.id}
                item={item}
                labels={labels}
                locale={locale}
                selected={index === selectedIndex}
                onFocus={() => setSelectedIndex(index)}
              />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function InboxRow({
  item,
  labels,
  locale,
  selected,
  onFocus,
}: {
  item: SupportRequestItem;
  labels: SupportRequestsLabels;
  locale: string;
  selected: boolean;
  onFocus: () => void;
}) {
  const preview = lastVisiblePreview(item);
  const aipifyHint =
    item.last_message_author &&
    /aipify|support|platform|agent/i.test(item.last_message_author)
      ? item.last_message_author
      : null;
  const statusTone = supportStatusTone(item.status);
  const priorityTone = supportPriorityTone(item.priority);

  return (
    <li>
      <Link
        href={`/app/support/requests/${item.id}`}
        role="option"
        aria-selected={selected}
        onFocus={onFocus}
        onMouseEnter={onFocus}
        className={`block px-4 py-3.5 transition hover:bg-violet-50/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-violet-500 sm:px-5 ${
          selected ? "bg-violet-50 shadow-[inset_3px_0_0_#7C3AED]" : ""
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-sm font-semibold text-slate-900">{item.title}</h3>
              <StatusChip tone={statusTone} label={labels.statuses[item.status]} />
              <PriorityChip tone={priorityTone} label={labels.priorities[item.priority]} />
            </div>
            {preview ? (
              <p className="mt-1 line-clamp-1 text-sm text-slate-600">{preview}</p>
            ) : null}
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
              <span>
                {labels.reference} {supportTicketReference(item.id)}
              </span>
              {aipifyHint ? <span>{aipifyHint}</span> : null}
              <span>
                {labels.lastActivity}: {formatSupportActivityAt(item.updated_at, locale)}
              </span>
            </div>
          </div>
        </div>
      </Link>
    </li>
  );
}

function StatusChip({
  tone,
  label,
}: {
  tone: ReturnType<typeof supportStatusTone>;
  label: string;
}) {
  const cls =
    tone === "waiting"
      ? "bg-amber-50 text-amber-900 ring-amber-200"
      : tone === "resolved"
        ? "bg-emerald-50 text-emerald-900 ring-emerald-200"
        : tone === "closed"
          ? "bg-rose-50 text-rose-900 ring-rose-200"
          : tone === "open"
            ? "bg-sky-50 text-sky-900 ring-sky-200"
            : "bg-slate-100 text-slate-700 ring-slate-200";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${cls}`}>
      {tone === "closed" ? <ClosedStatusIcon /> : <StatusGlyph tone={tone} />}
      {label}
    </span>
  );
}

function StatusGlyph({ tone }: { tone: ReturnType<typeof supportStatusTone> }) {
  const color =
    tone === "waiting"
      ? "text-amber-600"
      : tone === "resolved"
        ? "text-emerald-600"
        : tone === "open"
          ? "text-sky-600"
          : "text-slate-500";
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden className={color}>
      <circle cx="6" cy="6" r="4.25" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function ClosedStatusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden className="text-rose-700">
      <path d="M3.5 3.5l5 5M8.5 3.5l-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function PriorityChip({
  tone,
  label,
}: {
  tone: ReturnType<typeof supportPriorityTone>;
  label: string;
}) {
  const cls =
    tone === "urgent"
      ? "bg-rose-50 text-rose-900 ring-rose-200"
      : tone === "high"
        ? "bg-amber-50 text-amber-900 ring-amber-200"
        : tone === "medium"
          ? "bg-sky-50 text-sky-900 ring-sky-200"
          : "bg-slate-100 text-slate-700 ring-slate-200";
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${cls}`}>
      {label}
    </span>
  );
}

function Field({
  label,
  requiredHint,
  children,
}: {
  label: string;
  requiredHint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm">
      <span className="font-medium text-slate-800">
        {label}
        {requiredHint ? <span className="ml-1 text-rose-600">*</span> : null}
      </span>
      {requiredHint ? <span className="sr-only">{requiredHint}</span> : null}
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

function SenderAvatar({ sender }: { sender: SenderContext | null }) {
  if (sender?.avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- same-origin avatar pointer
      <img
        src={sender.avatarUrl}
        alt=""
        className="h-12 w-12 rounded-full object-cover ring-1 ring-slate-200"
      />
    );
  }
  const initials = sender?.initials?.trim() || null;
  return (
    <div
      className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-100 text-sm font-semibold text-violet-800"
      aria-hidden={!initials}
    >
      {initials ?? "·"}
    </div>
  );
}

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}
