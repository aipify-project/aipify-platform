"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, Languages, RotateCcw, Sparkles } from "lucide-react";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { PlatformLayoutClasses } from "@/lib/design";
import {
  EMAIL_STUDIO_KOMPIS_ACTIONS,
  type EmailStudioKompisAction,
} from "@/lib/email-studio/kompis-assist";
import {
  advancePlatformEmailStudioApproval,
  applyKompisToPlatformSession,
  listPlatformEmailStudioHistory,
  listPlatformEmailStudioLibrary,
  openPlatformEmailStudioSession,
  previewPlatformEmailStudioSession,
  resetPlatformEmailStudioToOriginal,
  supportedEmailStudioLocales,
  updatePlatformEmailStudioSection,
  type PlatformEmailStudioSession,
} from "@/lib/email-studio/platform-workspace";
import {
  applyLocaleVariantToDraft,
  buildAllLocaleTranslationDrafts,
  markEmailStudioTranslationReviewed,
} from "@/lib/email-studio/translation-workflow";
import { fetchClientActiveLocales } from "@/lib/global-language-center/fetch-active-locales-client";

type StudioLocaleOption = {
  locale: string;
  nativeLabel: string;
};

type Labels = {
  workspaceTitle: string;
  workspaceHint: string;
  libraryTitle: string;
  editorTitle: string;
  previewTitle: string;
  localeLabel: string;
  subjectLabel: string;
  headingLabel: string;
  bodyLabel: string;
  kompisTitle: string;
  applyKompis: string;
  markReviewed: string;
  markApproved: string;
  resetOriginal: string;
  sendDisarmed: string;
  merchantStudioCta: string;
  languageCenterCta: string;
  translationsTitle: string;
  generateTranslations: string;
  noSelection: string;
  approvalLabel: string;
  sectionsTitle: string;
  historyTitle: string;
  saveDraft: string;
  reloadDraft: string;
  persistenceCore: string;
  persistenceSession: string;
  persistenceNotPublished: string;
  blockerPlatformCompany: string;
  blockerCoreRelation: string;
  blockerPersistenceClosed: string;
  blockerUnknownTemplate: string;
  blockerServiceRole: string;
  saveFailed: string;
};

type PersistBlocker =
  | "none"
  | "platform_company_unavailable"
  | "core_relation_missing"
  | "persistence_closed"
  | "unknown_template"
  | "service_role_unavailable";

export function PlatformEmailStudioWorkspace({ labels }: { labels: Labels }) {
  const library = useMemo(() => listPlatformEmailStudioLibrary(), []);
  const [localeDefs, setLocaleDefs] = useState<StudioLocaleOption[]>(() =>
    supportedEmailStudioLocales().map((locale) => ({
      locale,
      nativeLabel: locale,
    })),
  );
  const [session, setSession] = useState<PlatformEmailStudioSession | null>(null);
  const [kompisAction, setKompisAction] = useState<EmailStudioKompisAction>("improve_text");
  const [translationCount, setTranslationCount] = useState(0);
  const [persistMode, setPersistMode] = useState<"core" | "session_only" | null>(null);
  const [persistBlocker, setPersistBlocker] = useState<PersistBlocker>("none");
  const [persistBusy, setPersistBusy] = useState(false);
  const [persistError, setPersistError] = useState<string | null>(null);

  const preview = session ? previewPlatformEmailStudioSession(session) : null;
  const localeOptions = useMemo(() => {
    if (!session) return localeDefs;
    if (localeDefs.some((def) => def.locale === session.locale)) return localeDefs;
    return [...localeDefs, { locale: session.locale, nativeLabel: session.locale }];
  }, [localeDefs, session]);

  useEffect(() => {
    let cancelled = false;
    void fetchClientActiveLocales().then((locales) => {
      if (cancelled || !locales) return;
      setLocaleDefs(
        locales.map((row) => ({
          locale: row.id,
          nativeLabel: row.nativeName,
        })),
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function blockerLabel(blocker: PersistBlocker): string | null {
    switch (blocker) {
      case "platform_company_unavailable":
        return labels.blockerPlatformCompany;
      case "core_relation_missing":
        return labels.blockerCoreRelation;
      case "persistence_closed":
        return labels.blockerPersistenceClosed;
      case "unknown_template":
        return labels.blockerUnknownTemplate;
      case "service_role_unavailable":
        return labels.blockerServiceRole;
      default:
        return null;
    }
  }

  async function selectTemplate(templateKey: string, locale = "en") {
    const opened = openPlatformEmailStudioSession({ templateKey, locale });
    if ("ok" in opened && opened.ok === false) return;
    const next = opened as PlatformEmailStudioSession;
    setSession(next);
    setTranslationCount(0);
    setPersistError(null);
    setPersistMode(null);
    setPersistBlocker("none");
    try {
      const res = await fetch(
        `/api/platform/communications/email-studio?templateKey=${encodeURIComponent(templateKey)}&locale=${encodeURIComponent(locale)}`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok?: boolean;
        mode?: "core" | "session_only";
        blocker?: PersistBlocker;
        published?: boolean;
        draft?: PlatformEmailStudioSession["working"] | null;
      };
      if (json.ok && json.draft) {
        setSession({
          ...next,
          working: json.draft,
          approvalState: "draft",
        });
        setPersistMode(json.mode ?? "session_only");
        setPersistBlocker(json.blocker ?? "none");
      } else if (json.ok && json.mode) {
        setPersistMode(json.mode);
        setPersistBlocker(json.blocker ?? "none");
      }
    } catch {
      /* keep local session */
    }
  }

  async function saveDraft() {
    if (!session) return;
    setPersistBusy(true);
    setPersistError(null);
    try {
      const res = await fetch("/api/platform/communications/email-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          draft: session.working,
          expectedRevision: session.working.revision,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        mode?: "core" | "session_only";
        blocker?: PersistBlocker;
        published?: boolean;
        draft?: PlatformEmailStudioSession["working"];
        reason?: string;
      };
      if (!res.ok || !json.ok || !json.draft) {
        setPersistError(json.reason ?? labels.saveFailed);
        if (json.blocker) setPersistBlocker(json.blocker);
        return;
      }
      setSession({
        ...session,
        working: json.draft,
        approvalState: "draft",
      });
      setPersistMode(json.mode ?? "session_only");
      setPersistBlocker(json.blocker ?? "none");
    } catch {
      setPersistError(labels.saveFailed);
    } finally {
      setPersistBusy(false);
    }
  }

  return (
    <div className="mt-8 space-y-6">
      <section className={PlatformLayoutClasses.card}>
        <h2 className="text-lg font-semibold text-slate-900">{labels.workspaceTitle}</h2>
        <p className="mt-2 text-sm text-slate-600">{labels.workspaceHint}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <AipifyStatusBadge kind="restricted" label={labels.sendDisarmed} />
          <Link
            href="/platform/language-center"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800"
          >
            <Languages className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
            {labels.languageCenterCta}
          </Link>
          <Link
            href="/app/sales-partner/settings?tab=email"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800"
          >
            {labels.merchantStudioCta}
          </Link>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className={`${PlatformLayoutClasses.card} lg:col-span-4`}>
          <h3 className="text-sm font-semibold text-slate-900">{labels.libraryTitle}</h3>
          <ul className="mt-4 max-h-[520px] space-y-2 overflow-y-auto">
            {library.map((item) => {
              const active = session?.libraryItem.templateKey === item.templateKey;
              return (
                <li key={item.templateKey}>
                  <button
                    type="button"
                    onClick={() => selectTemplate(item.templateKey)}
                    className={`w-full rounded-xl border px-3 py-3 text-left text-sm transition ${
                      active
                        ? "border-green-600 ring-2 ring-green-600/30 bg-white"
                        : "border-slate-200 bg-white hover:border-[#7C3AED]/40"
                    }`}
                  >
                    <div className="font-medium text-slate-900">{item.briefLabel}</div>
                    <div className="mt-1 text-xs text-slate-500">{item.templateKey}</div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className={`${PlatformLayoutClasses.card} lg:col-span-4`}>
          <h3 className="text-sm font-semibold text-slate-900">{labels.editorTitle}</h3>
          {!session ? (
            <p className="mt-4 text-sm text-slate-600">{labels.noSelection}</p>
          ) : (
            <div className="mt-4 space-y-3">
              <label className="block text-sm text-slate-700">
                <span className="font-medium">{labels.localeLabel}</span>
                <select
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3"
                  value={session.locale}
                  onChange={(e) => selectTemplate(session.libraryItem.templateKey, e.target.value)}
                >
                  {localeOptions.map((def) => (
                    <option key={def.locale} value={def.locale}>
                      {def.nativeLabel}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm text-slate-700">
                <span className="font-medium">{labels.subjectLabel}</span>
                <input
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3"
                  value={session.working.subject}
                  onChange={(e) =>
                    setSession({
                      ...session,
                      working: { ...session.working, subject: e.target.value, versionStatus: "draft" },
                      approvalState: "draft",
                    })
                  }
                />
              </label>
              <label className="block text-sm text-slate-700">
                <span className="font-medium">{labels.headingLabel}</span>
                <input
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3"
                  value={session.working.heading}
                  onChange={(e) =>
                    setSession({
                      ...session,
                      working: { ...session.working, heading: e.target.value, versionStatus: "draft" },
                      approvalState: "draft",
                    })
                  }
                />
              </label>
              <label className="block text-sm text-slate-700">
                <span className="font-medium">{labels.bodyLabel}</span>
                <textarea
                  className="mt-1 min-h-[140px] w-full rounded-lg border border-slate-200 px-3 py-2"
                  value={session.working.body}
                  onChange={(e) =>
                    setSession({
                      ...session,
                      working: { ...session.working, body: e.target.value, versionStatus: "draft" },
                      approvalState: "draft",
                    })
                  }
                />
              </label>

              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                  <Sparkles className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
                  {labels.kompisTitle}
                </div>
                <select
                  className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  value={kompisAction}
                  onChange={(e) => setKompisAction(e.target.value as EmailStudioKompisAction)}
                >
                  {EMAIL_STUDIO_KOMPIS_ACTIONS.map((action) => (
                    <option key={action} value={action}>
                      {action}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="mt-2 inline-flex h-11 items-center gap-2 rounded-lg bg-[#7C3AED] px-3 text-sm font-medium text-white"
                  onClick={() =>
                    setSession(
                      applyKompisToPlatformSession(session, {
                        action: kompisAction,
                        field: "body",
                      }),
                    )
                  }
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  {labels.applyKompis}
                </button>
              </div>

              {persistMode ? (
                <div className="space-y-1 text-xs text-slate-500">
                  <p>
                    {persistMode === "core" ? labels.persistenceCore : labels.persistenceSession}
                  </p>
                  <p>{labels.persistenceNotPublished}</p>
                  {blockerLabel(persistBlocker) ? (
                    <p className="text-amber-800">{blockerLabel(persistBlocker)}</p>
                  ) : null}
                </div>
              ) : null}
              {persistError ? (
                <p className="text-xs text-amber-800">{persistError}</p>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={persistBusy}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#7C3AED] px-3 text-sm font-medium text-white disabled:opacity-60"
                  onClick={() => void saveDraft()}
                >
                  {labels.saveDraft}
                </button>
                <button
                  type="button"
                  disabled={persistBusy}
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm disabled:opacity-60"
                  onClick={() =>
                    void selectTemplate(session.libraryItem.templateKey, session.locale)
                  }
                >
                  {labels.reloadDraft}
                </button>
                <button
                  type="button"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  onClick={() => {
                    const next = advancePlatformEmailStudioApproval(session, "reviewed");
                    if (next.ok) setSession(next.session);
                  }}
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  {labels.markReviewed}
                </button>
                <button
                  type="button"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-green-600 bg-white px-3 text-sm text-green-800 ring-1 ring-green-600/20"
                  onClick={() => {
                    const next = advancePlatformEmailStudioApproval(session, "approved_inactive");
                    if (next.ok) setSession(next.session);
                  }}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {labels.markApproved}
                </button>
                <button
                  type="button"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  onClick={() => setSession(resetPlatformEmailStudioToOriginal(session))}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  {labels.resetOriginal}
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 p-3">
                <div className="text-sm font-medium text-slate-900">{labels.sectionsTitle}</div>
                <ul className="mt-2 max-h-40 space-y-2 overflow-y-auto">
                  {session.working.sections
                    .filter((s) => s.visible)
                    .map((section) => (
                      <li key={section.id} className="rounded-lg border border-slate-100 px-2 py-2 text-xs">
                        <div className="font-medium text-slate-800">
                          {section.type}
                          {section.locked ? " · locked" : ""}
                        </div>
                        {!section.locked && (section.type === "heading" || section.type === "text") ? (
                          <input
                            className="mt-1 h-9 w-full rounded border border-slate-200 px-2"
                            value={section.content.text ?? ""}
                            onChange={(e) =>
                              setSession(
                                updatePlatformEmailStudioSection(session, section.id, {
                                  text: e.target.value,
                                }),
                              )
                            }
                          />
                        ) : null}
                      </li>
                    ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 p-3">
                <div className="text-sm font-medium text-slate-900">{labels.historyTitle}</div>
                <ul className="mt-2 space-y-1 text-xs text-slate-600">
                  {listPlatformEmailStudioHistory(session).map((entry) => (
                    <li key={entry.label}>
                      {entry.label}: {entry.subject.slice(0, 48)} · {entry.approvalState}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 p-3">
                <div className="text-sm font-medium text-slate-900">{labels.translationsTitle}</div>
                <button
                  type="button"
                  className="mt-2 inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  onClick={() => {
                    const variants = buildAllLocaleTranslationDrafts(
                      session.working,
                      localeOptions.map((def) => def.locale),
                    );
                    const no = variants.find((v) => v.locale === "no");
                    if (!no) return;
                    const reviewed = markEmailStudioTranslationReviewed(no);
                    const nextDraft = applyLocaleVariantToDraft(session.working, reviewed);
                    setSession({
                      ...session,
                      working: nextDraft,
                      locale: reviewed.locale,
                      approvalState: "draft",
                    });
                    setTranslationCount(variants.length);
                  }}
                >
                  <Languages className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
                  {labels.generateTranslations}
                </button>
                {translationCount > 0 ? (
                  <p className="mt-2 text-xs text-slate-600">{translationCount}</p>
                ) : null}
              </div>
            </div>
          )}
        </section>

        <section className={`${PlatformLayoutClasses.card} lg:col-span-4`}>
          <h3 className="text-sm font-semibold text-slate-900">{labels.previewTitle}</h3>
          {!preview || !session ? (
            <p className="mt-4 text-sm text-slate-600">{labels.noSelection}</p>
          ) : (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-slate-700">
                {labels.approvalLabel}: {session.approvalState}
              </p>
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800">
                <div className="font-semibold">{session.working.subject}</div>
                <div className="mt-2 whitespace-pre-wrap text-slate-700">{session.working.body}</div>
              </div>
              {preview.ok ? (
                <div
                  className="max-h-[360px] overflow-auto rounded-xl border border-slate-200 bg-[#F7F6F3] p-3 text-xs"
                  dangerouslySetInnerHTML={{ __html: preview.html }}
                />
              ) : (
                <p className="text-sm text-amber-800">{preview.reason}</p>
              )}
              <p className="text-xs text-slate-500">
                Diff fields: {preview.diff.fields.filter((f) => f.changed).length}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
