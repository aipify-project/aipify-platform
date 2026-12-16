"use client";

import { useEffect, useState, useTransition } from "react";
import { LayoutTemplate, Monitor, Smartphone, Tablet, Sparkles } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  WEBSITE_PAGE_PREVIEW_BREAKPOINTS,
  type WebsitePageDocument,
} from "@/lib/website-page-studio";
import type { WebsitePageStudioLabels } from "@/lib/website-page-studio/labels";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";

type PreviewMode = "desktop" | "tablet" | "mobile" | "full";

type Props = {
  labels: WebsitePageStudioLabels;
  entitled: boolean;
  initialDraftId?: string | null;
  defaultLocale: string;
};

type DraftListItem = {
  draftId: string;
  title: string | null;
  path: string | null;
  status: string;
  version: number | null;
  updatedAt: string | null;
  pageId: string | null;
  kind: string | null;
  blockedReason: string | null;
};

type StudioState =
  | { kind: "idle" }
  | { kind: "error"; message: string }
  | {
      kind: "ready";
      document: WebsitePageDocument;
      draftId: string;
      version: number | null;
      notice: string | null;
      siblingDrafts: Array<{ draftId: string; pageId: string; path: string }>;
    };

export function IntelligentPageStudioPanel({
  labels,
  entitled,
  initialDraftId = null,
  defaultLocale,
}: Props) {
  const [intent, setIntent] = useState("");
  const [reviseIntent, setReviseIntent] = useState("");
  const [preview, setPreview] = useState<PreviewMode>("desktop");
  const [state, setState] = useState<StudioState>({ kind: "idle" });
  const [dirty, setDirty] = useState(false);
  const [pending, startTransition] = useTransition();
  const [draftList, setDraftList] = useState<DraftListItem[]>([]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = labels.unsavedWarning;
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, labels.unsavedWarning]);

  useEffect(() => {
    if (!entitled) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/app/website/page-studio", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as { drafts?: DraftListItem[] };
        if (!cancelled && Array.isArray(json.drafts)) setDraftList(json.drafts);
      } catch {
        /* list is best-effort */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [entitled, state.kind === "ready" ? state.draftId : null]);

  useEffect(() => {
    if (!initialDraftId || !entitled) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/app/website/page-studio?draftId=${encodeURIComponent(initialDraftId)}`,
          { cache: "no-store" },
        );
        if (!res.ok) {
          if (!cancelled) setState({ kind: "error", message: labels.loadError });
          return;
        }
        const json = (await res.json()) as {
          document?: WebsitePageDocument;
          draft?: { id?: string; version?: number | null };
        };
        if (!json.document || !json.draft?.id) {
          if (!cancelled) setState({ kind: "error", message: labels.loadError });
          return;
        }
        if (!cancelled) {
          setDirty(false);
          setState({
            kind: "ready",
            document: json.document,
            draftId: String(json.draft.id),
            version: json.draft.version ?? null,
            notice: null,
            siblingDrafts: [],
          });
        }
      } catch {
        if (!cancelled) setState({ kind: "error", message: labels.loadError });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialDraftId, entitled, labels.loadError]);

  const previewWidth =
    preview === "mobile"
      ? WEBSITE_PAGE_PREVIEW_BREAKPOINTS.mobile
      : preview === "tablet"
        ? WEBSITE_PAGE_PREVIEW_BREAKPOINTS.tablet
        : preview === "desktop"
          ? WEBSITE_PAGE_PREVIEW_BREAKPOINTS.desktop
          : undefined;

  function generate() {
    if (!entitled) {
      setState({ kind: "error", message: labels.entitlementRequired });
      return;
    }
    startTransition(async () => {
      try {
        const res = await fetch("/api/app/website/page-studio/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customerIntent: intent,
            defaultLocale,
            locales: [defaultLocale],
            includeBooking: /\b(book|booking|appointment)\b/i.test(intent),
          }),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          code?: string;
          documents?: WebsitePageDocument[];
          drafts?: Array<{
            draftId: string;
            version: number | null;
            pageId?: string;
            path?: string;
          }>;
        };
        if (!res.ok || !json.ok || !json.documents?.[0] || !json.drafts?.[0]) {
          setState({
            kind: "error",
            message:
              json.code === "entitlement_denied"
                ? labels.entitlementRequired
                : labels.generateError,
          });
          return;
        }
        const siblings = json.drafts.map((d, i) => ({
          draftId: d.draftId,
          pageId: d.pageId ?? json.documents?.[i]?.pageId ?? "",
          path: d.path ?? json.documents?.[i]?.path ?? "",
        }));
        setDirty(false);
        setState({
          kind: "ready",
          document: json.documents[0],
          draftId: json.drafts[0].draftId,
          version: json.drafts[0].version,
          notice: labels.draftSaved,
          siblingDrafts: siblings,
        });
        const url = new URL(window.location.href);
        url.searchParams.set("draftId", json.drafts[0].draftId);
        url.searchParams.set("pageId", json.documents[0].pageId);
        window.history.replaceState({}, "", url.toString());
      } catch {
        setState({ kind: "error", message: labels.generateError });
      }
    });
  }

  function openDraft(draftId: string, pageId?: string | null) {
    const url = new URL(window.location.href);
    url.searchParams.set("draftId", draftId);
    if (pageId) url.searchParams.set("pageId", pageId);
    window.location.assign(url.toString());
  }

  function patch(
    action:
      | "save"
      | "revise"
      | "translate"
      | "request_publish_approval"
      | "attach_media"
      | "apply_white_label"
      | "reorder_sections"
      | "toggle_section"
      | "update_design",
    extra?: Record<string, unknown>,
  ) {
    if (state.kind !== "ready" || state.version == null) return;
    const siblings = state.siblingDrafts;
    startTransition(async () => {
      try {
        const res = await fetch("/api/app/website/page-studio", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            draftId: state.draftId,
            expectedVersion: state.version,
            document: action === "save" ? state.document : undefined,
            customerIntent: action === "revise" ? reviseIntent : undefined,
            targetLocales: action === "translate" ? ["no", "sv", "da"] : undefined,
            ...extra,
          }),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          code?: string;
          document?: WebsitePageDocument;
          version?: number | null;
          messageKey?: string;
          approvalsHref?: string;
        };
        if (!res.ok || !json.ok || !json.document) {
          setState({
            kind: "error",
            message:
              res.status === 409 || json.code === "draft_version_conflict"
                ? labels.conflictError
                : labels.saveError,
          });
          return;
        }
        if (
          action === "save" ||
          action === "revise" ||
          action === "translate" ||
          action === "reorder_sections" ||
          action === "toggle_section" ||
          action === "update_design" ||
          action === "attach_media"
        ) {
          setDirty(false);
        }
        setState({
          kind: "ready",
          document: json.document,
          draftId: state.draftId,
          version: json.version ?? state.version,
          siblingDrafts: siblings,
          notice:
            action === "request_publish_approval"
              ? labels.approvalRequired
              : labels.draftSaved,
        });
      } catch {
        setState({ kind: "error", message: labels.saveError });
      }
    });
  }

  function updateLocaleField(
    field: "headline" | "intro" | "bodyText" | "ctaLabel",
    value: string,
  ) {
    if (state.kind !== "ready") return;
    const locale = state.document.defaultLocale;
    setDirty(true);
    setState({
      ...state,
      document: {
        ...state.document,
        locales: state.document.locales.map((v) =>
          v.locale === locale ? { ...v, [field]: value } : v,
        ),
        revision: state.document.revision,
      },
      notice: null,
      siblingDrafts: state.siblingDrafts,
    });
  }

  function updateSeoField(field: "title" | "metaDescription", value: string) {
    if (state.kind !== "ready") return;
    const locale = state.document.defaultLocale;
    setDirty(true);
    setState({
      ...state,
      document: {
        ...state.document,
        locales: state.document.locales.map((v) =>
          v.locale === locale
            ? {
                ...v,
                seo: {
                  ...v.seo,
                  [field]: value,
                  noindex: true,
                },
              }
            : v,
        ),
      },
      notice: null,
      siblingDrafts: state.siblingDrafts,
    });
  }

  function updateDesignField(
    field: "heroBackground" | "accentColor" | "ctaBackground",
    value: string,
  ) {
    if (state.kind !== "ready") return;
    setDirty(true);
    setState({
      ...state,
      document: {
        ...state.document,
        design: { ...state.document.design, [field]: value },
        aipifyFooterRequired: true,
      },
      notice: null,
      siblingDrafts: state.siblingDrafts,
    });
  }

  const fieldLabels = {
    headline: labels.fieldHeadline,
    intro: labels.fieldIntro,
    bodyText: labels.fieldBody,
    ctaLabel: labels.fieldCta,
  } as const;

  const activeLocale =
    state.kind === "ready"
      ? state.document.locales.find((l) => l.locale === state.document.defaultLocale) ??
        state.document.locales[0]
      : null;

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <section className={AppLayoutClasses.card} aria-labelledby="ips-kompis-build">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
            <Sparkles className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="ips-kompis-build" className="text-base font-semibold text-slate-900">
              {labels.title}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{labels.description}</p>
            <p className="mt-2 text-sm text-slate-500">{labels.kompisHelp}</p>
          </div>
        </div>

        {!entitled ? (
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {labels.entitlementRequired}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="block text-sm font-medium text-slate-800" htmlFor="ips-intent">
              {labels.intentPlaceholder}
            </label>
            <textarea
              id="ips-intent"
              value={intent}
              onChange={(e) => setIntent(e.target.value)}
              rows={4}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C3AED]"
              placeholder={labels.intentPlaceholder}
            />
            <button
              type="button"
              onClick={generate}
              disabled={pending || !intent.trim()}
              className="inline-flex h-12 items-center justify-center rounded-xl bg-[#7C3AED] px-5 text-sm font-medium text-white disabled:opacity-50"
            >
              {pending ? labels.generating : labels.generate}
            </button>
          </div>
        )}
      </section>

      {entitled && draftList.length > 0 ? (
        <section className={AppLayoutClasses.card} aria-labelledby="ips-draft-list">
          <h3 id="ips-draft-list" className="text-sm font-semibold text-slate-900">
            {labels.draftListTitle}
          </h3>
          <ul className="mt-3 divide-y divide-slate-100">
            {draftList.slice(0, 12).map((draft) => (
              <li
                key={draft.draftId}
                className="flex flex-wrap items-center gap-2 py-3 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900">
                    {draft.title || draft.path || draft.draftId}
                  </p>
                  <p className="text-xs text-slate-500">
                    {labels.versionLabel}: {draft.version ?? 0}
                    {draft.updatedAt
                      ? ` · ${labels.lastUpdatedLabel}: ${draft.updatedAt}`
                      : ""}
                    {draft.blockedReason
                      ? ` · ${labels.blockedLivePublish}`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800"
                  onClick={() => openDraft(draft.draftId, draft.pageId)}
                >
                  {labels.openDraft}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {state.kind === "idle" && entitled ? (
        <section className={AppLayoutClasses.cardMuted}>
          <h3 className="text-sm font-semibold text-slate-900">{labels.emptyTitle}</h3>
          <p className="mt-1 text-sm text-slate-600">{labels.emptyBody}</p>
        </section>
      ) : null}

      {state.kind === "error" ? (
        <section
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
          role="alert"
        >
          {state.message}
        </section>
      ) : null}

      {state.kind === "ready" && activeLocale ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700">
              <LayoutTemplate className="h-3.5 w-3.5" aria-hidden />
              {labels.statusDraft}
            </span>
            <span className="text-xs text-slate-500">{labels.publishedRemains}</span>
            <span className="text-xs text-slate-500">{labels.noDelete}</span>
          </div>

          {state.notice ? (
            <p className="text-sm text-emerald-800" role="status">
              {state.notice}
            </p>
          ) : null}

          <div className={AppLayoutClasses.contentGrid}>
            <section className={`${AppLayoutClasses.card} ${AppLayoutClasses.mainColumn}`}>
              <h3 className="text-sm font-semibold text-slate-900">{labels.contentTitle}</h3>
              <div className="mt-4 space-y-3">
                {(
                  [
                    ["headline", activeLocale.headline],
                    ["intro", activeLocale.intro],
                    ["bodyText", activeLocale.bodyText],
                    ["ctaLabel", activeLocale.ctaLabel],
                  ] as const
                ).map(([field, value]) => (
                  <div key={field}>
                    <label className="block text-xs font-medium uppercase tracking-wide text-slate-500">
                      {fieldLabels[field]}
                    </label>
                    {field === "bodyText" || field === "intro" ? (
                      <textarea
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        rows={field === "bodyText" ? 6 : 3}
                        value={value}
                        onChange={(e) => updateLocaleField(field, e.target.value)}
                      />
                    ) : (
                      <input
                        className="mt-1 h-12 w-full rounded-xl border border-slate-200 px-3 text-sm"
                        value={value}
                        onChange={(e) => updateLocaleField(field, e.target.value)}
                      />
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-6 space-y-3 border-t border-slate-100 pt-4">
                <div>
                  <label className="block text-xs font-medium uppercase tracking-wide text-slate-500">
                    {labels.seoTitle}
                  </label>
                  <input
                    className="mt-1 h-12 w-full rounded-xl border border-slate-200 px-3 text-sm"
                    value={activeLocale.seo.title}
                    onChange={(e) => updateSeoField("title", e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase tracking-wide text-slate-500">
                    {labels.seoDescription}
                  </label>
                  <textarea
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    rows={2}
                    value={activeLocale.seo.metaDescription}
                    onChange={(e) => updateSeoField("metaDescription", e.target.value)}
                  />
                </div>
              </div>

              {dirty ? (
                <p className="mt-3 text-sm text-amber-800" role="status">
                  {labels.unsavedWarning}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="inline-flex h-12 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white disabled:opacity-50"
                  disabled={pending}
                  onClick={() => patch("save")}
                >
                  {pending ? labels.saving : labels.save}
                </button>
                <button
                  type="button"
                  className="inline-flex h-12 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 disabled:opacity-50"
                  disabled={pending || dirty}
                  onClick={() => patch("request_publish_approval")}
                >
                  {labels.requestPublish}
                </button>
                <button
                  type="button"
                  className="inline-flex h-12 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 disabled:opacity-50"
                  disabled={pending || dirty || !state.draftId}
                  onClick={() => {
                    startTransition(async () => {
                      try {
                        const res = await fetch(
                          "/api/app/website/page-studio/candidate",
                          {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              draftIds: [state.draftId],
                              locales: [state.document.defaultLocale],
                              internalReason:
                                "Page Studio candidate prepare from Intelligent Page Studio",
                            }),
                          },
                        );
                        const json = (await res.json()) as {
                          ok?: boolean;
                          candidateId?: string;
                        };
                        setState({
                          kind: "ready",
                          document: state.document,
                          draftId: state.draftId,
                          version: state.version,
                          siblingDrafts: state.siblingDrafts,
                          notice: res.ok && json.ok
                            ? `${labels.prepareCandidate}: ${json.candidateId ?? ""}`
                            : labels.generateError,
                        });
                      } catch {
                        setState({ kind: "error", message: labels.generateError });
                      }
                    });
                  }}
                >
                  {labels.prepareCandidate}
                </button>
                <button
                  type="button"
                  className="inline-flex h-12 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 disabled:opacity-50"
                  disabled={pending}
                  onClick={() => {
                    const srcPath = window.prompt(labels.mediaAttach);
                    if (!srcPath || !srcPath.startsWith("/")) return;
                    patch("attach_media", {
                      media: [
                        {
                          assetId: `asset_${Date.now().toString(36)}`,
                          srcPath,
                          altText: "Studio media",
                        },
                      ],
                    });
                  }}
                >
                  {labels.mediaAttach}
                </button>
              </div>
              <p className="mt-3 text-xs text-slate-500">{labels.publishYesGated}</p>
              <p className="text-xs text-slate-500">{labels.rollbackYesGated}</p>

              <div className="mt-6 space-y-2 border-t border-slate-100 pt-4">
                <label className="block text-sm font-medium text-slate-800" htmlFor="ips-revise">
                  {labels.revise}
                </label>
                <textarea
                  id="ips-revise"
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={reviseIntent}
                  onChange={(e) => setReviseIntent(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="inline-flex h-12 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800"
                    disabled={pending || !reviseIntent.trim()}
                    onClick={() => patch("revise")}
                  >
                    {labels.revise}
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-12 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800"
                    disabled={pending}
                    onClick={() => patch("translate")}
                  >
                    {labels.translate}
                  </button>
                </div>
              </div>
            </section>

            <aside className={`${AppLayoutClasses.card} ${AppLayoutClasses.sideColumn}`}>
              {state.siblingDrafts.length > 1 ? (
                <div className="mb-4">
                  <h3 className="text-sm font-semibold text-slate-900">{labels.pagesTitle}</h3>
                  <ul className="mt-2 space-y-1">
                    {state.siblingDrafts.map((page) => (
                      <li key={page.draftId}>
                        <button
                          type="button"
                          className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${
                            page.draftId === state.draftId
                              ? "border-green-600 outline outline-2 outline-green-600"
                              : "border-slate-200"
                          }`}
                          onClick={() => openDraft(page.draftId, page.pageId)}
                        >
                          {page.path || page.pageId}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <h3 className="text-sm font-semibold text-slate-900">{labels.sectionsTitle}</h3>
              <ul className="mt-3 space-y-2">
                {state.document.sections.map((s) => (
                  <li
                    key={s.id}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={s.visible ? "" : "text-slate-400 line-through"}>
                        {s.id}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {s.id !== "footer" ? (
                          <>
                            <button
                              type="button"
                              className="rounded border border-slate-200 px-2 py-1 text-[11px]"
                              aria-label={labels.moveSectionUp}
                              disabled={pending}
                              onClick={() =>
                                patch("reorder_sections", {
                                  sectionId: s.id,
                                  delta: -1,
                                })
                              }
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              className="rounded border border-slate-200 px-2 py-1 text-[11px]"
                              aria-label={labels.moveSectionDown}
                              disabled={pending}
                              onClick={() =>
                                patch("reorder_sections", {
                                  sectionId: s.id,
                                  delta: 1,
                                })
                              }
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              className="rounded border border-slate-200 px-2 py-1 text-[11px]"
                              aria-label={labels.toggleSection}
                              disabled={pending}
                              onClick={() =>
                                patch("toggle_section", { sectionId: s.id })
                              }
                            >
                              {s.visible ? "−" : "+"}
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                <h4 className="text-sm font-semibold text-slate-900">
                  {labels.designColorsTitle}
                </h4>
                {(
                  [
                    ["heroBackground", labels.designHeroBackground],
                    ["accentColor", labels.designAccent],
                    ["ctaBackground", labels.designCtaBackground],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="block text-xs text-slate-600">
                    {label}
                    <input
                      type="color"
                      className="mt-1 h-10 w-full rounded border border-slate-200"
                      value={state.document.design[field]}
                      onChange={(e) => {
                        const next = e.target.value;
                        updateDesignField(field, next);
                      }}
                      onBlur={(e) =>
                        patch("update_design", {
                          design: { [field]: e.target.value },
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <p className="mt-4 text-xs text-slate-500">{labels.footerLocked}</p>
              <p className="mt-4 text-sm font-medium text-slate-800">{labels.approvalRequired}</p>
            </aside>
          </div>

          <section className={AppLayoutClasses.card} aria-label={labels.preview}>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="mr-auto text-sm font-semibold text-slate-900">{labels.preview}</h3>
              {(
                [
                  ["desktop", labels.previewDesktop, Monitor],
                  ["tablet", labels.previewTablet, Tablet],
                  ["mobile", labels.previewMobile, Smartphone],
                  ["full", labels.previewFull, LayoutTemplate],
                ] as const
              ).map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPreview(mode)}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${
                    preview === mode
                      ? "border-green-600 outline outline-2 outline-green-600 outline-offset-0"
                      : "border-slate-200"
                  }`}
                  aria-pressed={preview === mode}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-[#F7F6F3] p-4">
              <div
                className="mx-auto rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                style={
                  previewWidth
                    ? { width: previewWidth, maxWidth: "100%" }
                    : { width: "100%" }
                }
              >
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  {labels.designTitle}
                </p>
                <h4
                  className="mt-2 text-2xl font-semibold"
                  style={{ color: state.document.design.heroText }}
                >
                  {activeLocale.headline}
                </h4>
                <p className="mt-2 text-sm text-slate-600">{activeLocale.intro}</p>
                <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">
                  {activeLocale.bodyText}
                </p>
                <button
                  type="button"
                  className="mt-4 inline-flex h-11 items-center rounded-xl px-4 text-sm font-medium"
                  style={{
                    background: state.document.design.ctaBackground,
                    color: state.document.design.ctaText,
                  }}
                >
                  {activeLocale.ctaLabel}
                </button>
                <div className="mt-8 border-t border-slate-100 pt-4">
                  <ProductOfAipifyFooter module="kompis_web" contentKey="page_studio_preview" />
                </div>
              </div>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
