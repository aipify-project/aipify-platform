"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Braces,
  CheckCircle2,
  Eye,
  FileText,
  Lock,
  Mail,
  RotateCcw,
  Save,
  Send,
  X,
} from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import {
  listMerchantProgramEmailTemplates,
  salesPartnerEmailSendGates,
} from "@/lib/sales-partner-commercial-product";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import {
  EMAIL_STUDIO_VARIABLES,
  assertAipifyFooterLocked,
  createEmailStudioDraftFromTemplate,
  gateEmailStudioActivate,
  gateEmailStudioSaveDraft,
  gateEmailStudioTestSend,
  markDraftDirty,
  moveSection,
  previewEmailStudioDraft,
  removeOptionalSection,
  type EmailStudioDraft,
  type EmailStudioPreviewMode,
  type EmailStudioSection,
} from "@/lib/email-studio";
import { getCustomerActiveLocaleDefinitions } from "@/lib/i18n/customer-active-locale-registry";

type Props = {
  labels: SalesPartnerCommercialLabels;
  locale: string;
};

type StudioMode = "library" | "editor";

function versionBadgeClass(status: EmailStudioDraft["versionStatus"]): string {
  if (status === "active") return "border-emerald-500 text-emerald-700";
  if (status === "draft") return "border-amber-500 text-amber-700";
  return "border-[color:var(--aipify-border)] text-[color:var(--aipify-text-muted)]";
}

function syncDraftFromSections(draft: EmailStudioDraft): EmailStudioDraft {
  const heading = draft.sections.find((s) => s.type === "heading")?.content.text ?? draft.heading;
  const body = draft.sections.find((s) => s.type === "text")?.content.text ?? draft.body;
  const ctaLabel = draft.sections.find((s) => s.type === "button")?.content.label ?? draft.ctaLabel;
  const signature =
    draft.sections.find((s) => s.type === "signature")?.content.text ?? draft.signature;
  return { ...draft, heading, body, ctaLabel, signature };
}

function updateSectionContent(
  sections: EmailStudioSection[],
  sectionId: string,
  key: string,
  value: string,
): EmailStudioSection[] {
  return sections.map((s) =>
    s.id === sectionId ? { ...s, content: { ...s.content, [key]: value } } : s,
  );
}

export function SalesPartnerEmailTemplatesAdminPanel({ labels, locale }: Props) {
  const studio = labels.emailStudio;
  const merchantTemplates = useMemo(() => listMerchantProgramEmailTemplates(), []);
  const localeDefs = useMemo(() => getCustomerActiveLocaleDefinitions(), []);
  const [mode, setMode] = useState<StudioMode>("library");
  const [selected, setSelected] = useState(merchantTemplates[0]?.key ?? "");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [draftLocale, setDraftLocale] = useState(locale);
  const [draft, setDraft] = useState<EmailStudioDraft | null>(null);
  const [previewMode, setPreviewMode] = useState<EmailStudioPreviewMode>("desktop");
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [historyRows, setHistoryRows] = useState<
    Array<{ id: string; versionStatus: string; revision: string; subject: string; updatedAt: string }>
  >([]);

  const categories = useMemo(() => {
    const set = new Set(merchantTemplates.map((t) => t.category));
    return Array.from(set);
  }, [merchantTemplates]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return merchantTemplates.filter((row) => {
      if (categoryFilter !== "all" && row.category !== categoryFilter) return false;
      if (!q) return true;
      const subject =
        row.defaultSubject[locale] ?? row.defaultSubject.en ?? row.key;
      return (
        subject.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q) ||
        row.key.toLowerCase().includes(q)
      );
    });
  }, [merchantTemplates, categoryFilter, search, locale]);

  const template = useMemo(
    () => merchantTemplates.find((row) => row.key === selected) ?? null,
    [merchantTemplates, selected],
  );

  const preview = useMemo(() => {
    if (!draft) return null;
    return previewEmailStudioDraft({ draft });
  }, [draft]);

  const saveGate = gateEmailStudioSaveDraft();
  const activateGate = gateEmailStudioActivate();
  const testGate = gateEmailStudioTestSend();
  const transportGates = salesPartnerEmailSendGates();

  async function openEditor(templateKey: string) {
    setActionNotice(null);
    setSelected(templateKey);
    const fallback = createEmailStudioDraftFromTemplate(
      templateKey,
      draftLocale,
      "NETTSTED_NAVN",
    );
    if (!fallback) return;
    let next = fallback;
    try {
      const res = await fetch(
        `/api/app/sales-partner/email-studio?templateKey=${encodeURIComponent(templateKey)}&locale=${encodeURIComponent(draftLocale)}`,
      );
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        draft?: EmailStudioDraft | null;
        reason?: string;
      };
      if (res.ok && json.ok && json.draft) {
        next = json.draft;
      } else if (json.reason === "core_unavailable") {
        setActionNotice(studio.persistenceBlocked);
      }
      const historyRes = await fetch(
        `/api/app/sales-partner/email-studio?templateKey=${encodeURIComponent(templateKey)}&locale=${encodeURIComponent(draftLocale)}&history=1`,
      );
      const historyJson = (await historyRes.json().catch(() => ({}))) as {
        ok?: boolean;
        history?: typeof historyRows;
      };
      setHistoryRows(historyRes.ok && historyJson.ok && Array.isArray(historyJson.history) ? historyJson.history : []);
    } catch {
      setHistoryRows([]);
    }
    setDraft(next);
    setSelectedSectionId(next.sections.find((s) => !s.locked)?.id ?? null);
    setMode("editor");
  }

  async function saveDraft() {
    if (!draft || !saveGate.allowed || actionBusy) return;
    setActionBusy(true);
    setActionNotice(null);
    try {
      const payload = syncDraftFromSections(draft);
      const res = await fetch("/api/app/sales-partner/email-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          draft: payload,
          expectedRevision: payload.revision,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        draft?: EmailStudioDraft;
        reason?: string;
      };
      if (!res.ok || !json.ok || !json.draft) {
        setActionNotice(
          json.reason === "conflict"
            ? studio.draftNote
            : json.reason === "core_unavailable"
              ? studio.persistenceBlocked
              : studio.persistenceBlocked,
        );
        return;
      }
      setDraft(json.draft);
      setActionNotice(studio.draftNote);
    } finally {
      setActionBusy(false);
    }
  }

  async function activateDraft() {
    if (!draft || !activateGate.allowed || actionBusy) return;
    if (!draft.revision) {
      setActionNotice(studio.draftNote);
      return;
    }
    setActionBusy(true);
    setActionNotice(null);
    try {
      const res = await fetch("/api/app/sales-partner/email-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "activate",
          templateKey: draft.templateKey,
          locale: draft.locale,
          expectedRevision: draft.revision,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        draft?: EmailStudioDraft;
        reason?: string;
      };
      if (!res.ok || !json.ok || !json.draft) {
        setActionNotice(
          json.reason === "conflict" ? studio.draftNote : studio.publishBlocked,
        );
        return;
      }
      setDraft(json.draft);
      setActionNotice(studio.activeNote);
    } finally {
      setActionBusy(false);
    }
  }

  function patchDraft(updater: (current: EmailStudioDraft) => EmailStudioDraft) {
    setDraft((current) => {
      if (!current) return current;
      return markDraftDirty(syncDraftFromSections(updater(current)));
    });
  }

  function insertVariable(placeholder: string) {
    if (!draft || !selectedSectionId) return;
    const token = `{{${placeholder}}}`;
    patchDraft((current) => {
      const sections = current.sections.map((s) => {
        if (s.id !== selectedSectionId) return s;
        if (s.type === "text" || s.type === "heading" || s.type === "signature") {
          return { ...s, content: { ...s.content, text: `${s.content.text ?? ""}${token}` } };
        }
        if (s.type === "button") {
          return { ...s, content: { ...s.content, label: `${s.content.label ?? ""}${token}` } };
        }
        return s;
      });
      return { ...current, sections, body: `${current.body}${token}` };
    });
  }

  async function restoreOriginal() {
    if (!draft) return;
    if (typeof window !== "undefined" && !window.confirm(studio.restoreConfirm)) return;
    setActionBusy(true);
    setActionNotice(null);
    try {
      await fetch("/api/app/sales-partner/email-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "restore",
          templateKey: draft.templateKey,
          locale: draft.locale,
        }),
      });
      const next = createEmailStudioDraftFromTemplate(
        draft.templateKey,
        draft.locale,
        draft.senderDisplayName,
      );
      if (!next) return;
      setDraft(next);
      setSelectedSectionId(next.sections.find((s) => !s.locked)?.id ?? null);
      setHistoryRows([]);
      setActionNotice(studio.originalNote);
    } finally {
      setActionBusy(false);
    }
  }

  function switchLocale(nextLocale: string) {
    setDraftLocale(nextLocale);
    if (!draft) return;
    const next = createEmailStudioDraftFromTemplate(
      draft.templateKey,
      nextLocale,
      draft.senderDisplayName,
    );
    if (!next) return;
    // Preserve local edits when switching locale only if already drafting on same content keys
    if (draft.versionStatus === "draft") {
      setDraft({
        ...next,
        versionStatus: "draft",
        subject: draft.subject,
        preheader: draft.preheader,
        heading: draft.heading,
        body: draft.body,
        ctaLabel: draft.ctaLabel,
        signature: draft.signature,
        sections: draft.sections,
      });
      return;
    }
    setDraft(next);
  }

  const versionLabel =
    draft?.versionStatus === "active"
      ? studio.activeBadge
      : draft?.versionStatus === "draft"
        ? studio.draftBadge
        : studio.originalBadge;

  const versionNote =
    draft?.versionStatus === "active"
      ? studio.activeNote
      : draft?.versionStatus === "draft"
        ? studio.draftNote
        : studio.originalNote;

  if (mode === "editor" && draft && template) {
    const footerOk = assertAipifyFooterLocked(draft.sections);
    return (
      <div className={`${AppLayoutClasses.sectionGap}`}>
        <header className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[color:var(--aipify-companion-purple)]">
                <Mail className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 space-y-1">
                <h1 className="text-2xl font-semibold">{studio.title}</h1>
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                  {template.defaultSubject[draft.locale] ??
                    template.defaultSubject.en ??
                    studio.title}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-xl border px-3 py-1 text-xs font-medium uppercase tracking-wide ${versionBadgeClass(draft.versionStatus)}`}
              >
                {versionLabel}
              </span>
              <button
                type="button"
                onClick={() => setMode("library")}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm font-medium"
              >
                <X className="h-4 w-4" aria-hidden />
                {studio.backToLibrary}
              </button>
            </div>
          </div>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{versionNote}</p>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
            {studio.transportBlocked}
          </p>

          <div className="flex flex-wrap gap-2" role="listbox" aria-label={studio.title}>
            {localeDefs.map((def) => {
              const active = def.locale === draft.locale;
              return (
                <button
                  key={def.locale}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => switchLocale(def.locale)}
                  className={`inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium ${
                    active
                      ? "border-2 border-emerald-500 bg-white"
                      : "border border-[color:var(--aipify-border)] bg-white"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={def.flagSrc} alt="" className="h-3.5 w-5 rounded-sm object-cover" />
                  <span>{def.nativeLabel}</span>
                </button>
              );
            })}
          </div>
        </header>

        <div className="grid gap-4 xl:grid-cols-2">
          <section className={`${AppLayoutClasses.card} space-y-4`}>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{studio.senderName}</span>
              <input
                className="h-10 w-full rounded-xl border border-[color:var(--aipify-border)] px-3"
                value={draft.senderDisplayName}
                onChange={(e) =>
                  patchDraft((current) => ({
                    ...current,
                    senderDisplayName: e.target.value,
                  }))
                }
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{studio.subject}</span>
              <input
                className="h-10 w-full rounded-xl border border-[color:var(--aipify-border)] px-3"
                value={draft.subject}
                onChange={(e) =>
                  patchDraft((current) => ({ ...current, subject: e.target.value }))
                }
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{studio.preheader}</span>
              <input
                className="h-10 w-full rounded-xl border border-[color:var(--aipify-border)] px-3"
                value={draft.preheader}
                onChange={(e) =>
                  patchDraft((current) => ({ ...current, preheader: e.target.value }))
                }
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{studio.heading}</span>
              <input
                className="h-10 w-full rounded-xl border border-[color:var(--aipify-border)] px-3"
                value={draft.heading}
                onChange={(e) =>
                  patchDraft((current) => {
                    const sections = updateSectionContent(
                      current.sections,
                      current.sections.find((s) => s.type === "heading")?.id ?? "",
                      "text",
                      e.target.value,
                    );
                    return { ...current, heading: e.target.value, sections };
                  })
                }
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{studio.body}</span>
              <textarea
                className="min-h-28 w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                value={draft.body}
                onChange={(e) =>
                  patchDraft((current) => {
                    const sections = updateSectionContent(
                      current.sections,
                      current.sections.find((s) => s.type === "text")?.id ?? "",
                      "text",
                      e.target.value,
                    );
                    return { ...current, body: e.target.value, sections };
                  })
                }
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{studio.ctaLabel}</span>
              <input
                className="h-10 w-full rounded-xl border border-[color:var(--aipify-border)] px-3"
                value={draft.ctaLabel}
                onChange={(e) =>
                  patchDraft((current) => {
                    const sections = updateSectionContent(
                      current.sections,
                      current.sections.find((s) => s.type === "button")?.id ?? "",
                      "label",
                      e.target.value,
                    );
                    return { ...current, ctaLabel: e.target.value, sections };
                  })
                }
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{studio.signature}</span>
              <textarea
                className="min-h-20 w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                value={draft.signature}
                onChange={(e) =>
                  patchDraft((current) => {
                    const sections = updateSectionContent(
                      current.sections,
                      current.sections.find((s) => s.type === "signature")?.id ?? "",
                      "text",
                      e.target.value,
                    );
                    return { ...current, signature: e.target.value, sections };
                  })
                }
              />
            </label>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Braces className="h-4 w-4 text-[color:var(--aipify-companion-purple)]" aria-hidden />
                {studio.insertVariable}
              </div>
              <div className="flex flex-wrap gap-2">
                {EMAIL_STUDIO_VARIABLES.map((variable) => (
                  <button
                    key={variable.key}
                    type="button"
                    onClick={() => insertVariable(variable.templatePlaceholder)}
                    className="rounded-xl border border-[color:var(--aipify-border)] px-2.5 py-1.5 text-xs font-medium"
                  >
                    {studio.variables[variable.key] ?? variable.key}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold">{studio.sectionsTitle}</h2>
              <ul className="space-y-2">
                {draft.sections.map((section) => {
                  const selectedRow = section.id === selectedSectionId;
                  return (
                    <li key={section.id}>
                      <div
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
                          selectedRow
                            ? "border-2 border-emerald-500"
                            : "border-[color:var(--aipify-border)]"
                        }`}
                      >
                        <button
                          type="button"
                          className="min-w-0 flex-1 text-left text-sm font-medium"
                          onClick={() => setSelectedSectionId(section.id)}
                        >
                          <span className="inline-flex items-center gap-2">
                            {section.locked ? (
                              <Lock className="h-3.5 w-3.5 text-[color:var(--aipify-text-muted)]" aria-hidden />
                            ) : null}
                            {studio.sectionTypes[section.type] ?? section.type}
                          </span>
                          {section.locked ? (
                            <span className="mt-0.5 block text-xs text-[color:var(--aipify-text-muted)]">
                              {studio.sectionLocked}
                            </span>
                          ) : null}
                        </button>
                        {!section.locked ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={studio.moveUp}
                              className="rounded-lg border border-[color:var(--aipify-border)] p-1.5"
                              onClick={() =>
                                patchDraft((current) => ({
                                  ...current,
                                  sections: moveSection(current.sections, section.id, "up"),
                                }))
                              }
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={studio.moveDown}
                              className="rounded-lg border border-[color:var(--aipify-border)] p-1.5"
                              onClick={() =>
                                patchDraft((current) => ({
                                  ...current,
                                  sections: moveSection(current.sections, section.id, "down"),
                                }))
                              }
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={studio.removeSection}
                              className="rounded-lg border border-red-200 px-2 py-1 text-xs font-medium text-red-700"
                              onClick={() =>
                                patchDraft((current) => ({
                                  ...current,
                                  sections: removeOptionalSection(current.sections, section.id),
                                }))
                              }
                            >
                              {studio.removeSection}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-[color:var(--aipify-text-muted)]">{studio.footerLocked}</p>
              {!footerOk ? (
                <p className="text-sm text-red-700" role="alert">
                  {studio.footerLocked}
                </p>
              ) : null}
            </div>
          </section>

          <section className={`${AppLayoutClasses.card} space-y-3`}>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["desktop", studio.previewDesktop, Eye],
                  ["mobile", studio.previewMobile, Eye],
                  ["plain", studio.previewPlain, FileText],
                ] as const
              ).map(([id, label, Icon]) => {
                const active = previewMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPreviewMode(id)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-medium ${
                      active
                        ? "border-2 border-emerald-500 bg-white"
                        : "border border-[color:var(--aipify-border)] bg-white"
                    }`}
                  >
                    <Icon className="h-4 w-4 text-[color:var(--aipify-companion-purple)]" aria-hidden />
                    {label}
                  </button>
                );
              })}
            </div>

            <dl className="grid gap-1 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
                  {studio.previewFrom}
                </dt>
                <dd className="font-medium">{draft.senderDisplayName || "NETTSTED_NAVN"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
                  {studio.previewSubject}
                </dt>
                <dd className="font-medium">{preview && preview.ok ? preview.subject : draft.subject}</dd>
              </div>
            </dl>

            {preview?.ok ? (
              previewMode === "plain" ? (
                <pre className="max-h-[36rem] overflow-auto rounded-xl bg-[color:var(--aipify-canvas,#F7F6F3)] p-3 text-xs whitespace-pre-wrap">
                  {preview.plainText}
                </pre>
              ) : (
                <iframe
                  title={studio.previewAction}
                  className={`mt-1 h-[36rem] rounded-xl border border-[color:var(--aipify-border)] bg-white ${
                    previewMode === "mobile" ? "mx-auto w-full max-w-[390px]" : "w-full"
                  }`}
                  srcDoc={preview.html}
                />
              )
            ) : (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.retry}</p>
            )}
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{studio.syntheticNote}</p>
          </section>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[color:var(--aipify-border)] pt-4">
          <button
            type="button"
            disabled={!saveGate.allowed || actionBusy}
            onClick={() => void saveDraft()}
            title={saveGate.allowed ? studio.saveDraft : studio.persistenceBlocked}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 text-sm font-medium text-white ${
              !saveGate.allowed || actionBusy ? "opacity-60" : ""
            }`}
          >
            <Save className="h-4 w-4" aria-hidden />
            {studio.saveDraft}
          </button>
          <button
            type="button"
            disabled={!activateGate.allowed || actionBusy || !draft.revision}
            onClick={() => void activateDraft()}
            title={activateGate.allowed ? studio.activate : studio.publishBlocked}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-500 px-3 text-sm font-medium text-emerald-700 ${
              !activateGate.allowed || actionBusy || !draft.revision ? "opacity-60" : ""
            }`}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden />
            {studio.activate}
          </button>
          <button
            type="button"
            disabled
            title={studio.testSendBlocked}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm font-medium opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden />
            {studio.sendTest}
          </button>
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => void restoreOriginal()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm font-medium"
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
            {studio.restoreOriginal}
          </button>
          <p className="w-full text-xs text-[color:var(--aipify-text-muted)]" role="status">
            {actionNotice ??
              (!testGate.allowed ? studio.testSendBlocked : studio.transportBlocked)}
            {!transportGates.productionSend ? ` · ${studio.transportBlocked}` : null}
          </p>
          {historyRows.length ? (
            <div className="w-full space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
                {studio.history}
              </p>
              <ul className="space-y-1 text-xs text-[color:var(--aipify-text-secondary)]">
                {historyRows.slice(0, 8).map((row) => (
                  <li key={row.id}>
                    {row.versionStatus} · {row.subject} · {row.updatedAt}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <ProductOfAipifyFooter module="sales_partner" contentKey="email_studio_v1" />
      </div>
    );
  }

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[color:var(--aipify-companion-purple)]">
            <Mail className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-2xl font-semibold">{studio.title}</h1>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{studio.subtitle}</p>
          </div>
        </div>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
          {studio.transportBlocked}
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter("all")}
          className={`rounded-xl px-3 py-2 text-sm font-medium ${
            categoryFilter === "all"
              ? "border-2 border-emerald-500 bg-white"
              : "border border-[color:var(--aipify-border)] bg-white"
          }`}
        >
          {studio.filterAll}
        </button>
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setCategoryFilter(category)}
            className={`rounded-xl px-3 py-2 text-sm font-medium ${
              categoryFilter === category
                ? "border-2 border-emerald-500 bg-white"
                : "border border-[color:var(--aipify-border)] bg-white"
            }`}
          >
            {studio.categories[category] ??
              labels.emailCategoryLabels[category] ??
              category}
          </button>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className={`${AppLayoutClasses.card} space-y-3 xl:col-span-5`}>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">{studio.librarySearch}</span>
            <input
              className="h-10 w-full rounded-xl border border-[color:var(--aipify-border)] px-3"
              placeholder={studio.librarySearchPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <ul className="space-y-2 text-sm">
            {filtered.map((row) => {
              const active = row.key === selected;
              return (
                <li key={row.key}>
                  <button
                    type="button"
                    onClick={() => setSelected(row.key)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left ${
                      active
                        ? "border-2 border-emerald-500"
                        : "border-[color:var(--aipify-border)]"
                    }`}
                  >
                    <span className="font-medium">
                      {row.defaultSubject[locale] ??
                        row.defaultSubject.en ??
                        studio.title}
                    </span>
                    <span className="text-xs text-[color:var(--aipify-text-muted)]">
                      {row.required ? studio.required : studio.optional}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className={`${AppLayoutClasses.card} space-y-3 xl:col-span-7`}>
          <h2 className="font-semibold">{studio.libraryTitle}</h2>
          {template ? (
            <>
              <dl className="grid gap-1 text-sm text-[color:var(--aipify-text-secondary)] sm:grid-cols-2">
                <div>
                  <dt className="text-xs uppercase tracking-wide">{labels.emailCategory}</dt>
                  <dd>
                    {studio.categories[template.category] ??
                      labels.emailCategoryLabels[template.category] ??
                      template.category}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide">{labels.emailStatus}</dt>
                  <dd>
                    {labels.emailAudienceLabels[template.audience] ?? template.audience}
                    {" · "}
                    {template.required ? studio.required : studio.optional}
                  </dd>
                </div>
              </dl>
              <p className="text-sm font-semibold">
                {template.defaultSubject[locale] ?? template.defaultSubject.en}
              </p>
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {template.defaultIntro[locale] ?? template.defaultIntro.en}
              </p>
              <button
                type="button"
                onClick={() => openEditor(template.key)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 text-sm font-medium text-white"
              >
                {studio.customize}
              </button>
            </>
          ) : (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.retry}</p>
          )}
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{studio.originalNote}</p>
        </div>
      </div>

      <ProductOfAipifyFooter module="sales_partner" contentKey="email_studio_v1" />
    </div>
  );
}
