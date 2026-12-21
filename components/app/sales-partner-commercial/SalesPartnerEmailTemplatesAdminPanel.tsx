"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Braces,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  Lock,
  Mail,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Undo2,
  Redo2,
  X,
} from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { SalesPartnerConfirmDialog } from "@/components/app/sales-partner-commercial/SalesPartnerConfirmDialog";
import { salesPartnerEmailSendGates } from "@/lib/sales-partner-commercial-product/email-engine";
import { listMerchantProgramEmailTemplates } from "@/lib/sales-partner-commercial-product/email-templates";
import type { SalesPartnerWhiteLabelBranding } from "@/lib/sales-partner-commercial-product/white-label";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import {
  EMAIL_STUDIO_ADDABLE_SECTION_TYPES,
  EMAIL_STUDIO_DESIGN_PRESETS,
  EMAIL_STUDIO_VARIABLES,
  addSection,
  assertAipifyFooterLocked,
  buildEmailStudioKompisSuggestion,
  buildEmailStudioLibraryLocaleCounts,
  buildEmailStudioSenderStatus,
  compareEmailStudioDrafts,
  createEmailStudioDraftFromTemplate,
  defaultEmailStudioDesign,
  duplicateSection,
  evaluateEmailStudioContrast,
  filterTemplatesByLocaleAvailability,
  gateEmailStudioActivate,
  gateEmailStudioSaveDraft,
  gateEmailStudioTestSend,
  getEmailStudioDeliveryAnalytics,
  markDraftDirty,
  moveSection,
  previewEmailStudioDraft,
  removeOptionalSection,
  reorderSection,
  resolveStudioCompanyDisplayName,
  sanitizeEmailStudioDesign,
  sanitizeEmailStudioDraftIdentity,
  toggleSectionVisibility,
  validateEmailStudioActivation,
  type EmailStudioDraft,
  type EmailStudioKompisSuggestion,
  type EmailStudioPreviewMode,
  type EmailStudioSection,
  type EmailStudioSectionType,
} from "@/lib/email-studio";
import { resolveEmailStudioCompanyIdentity } from "@/lib/email-studio/company-identity";
import { getCustomerActiveLocaleDefinitions } from "@/lib/i18n/customer-active-locale-registry";
import { fetchClientActiveLocales } from "@/lib/global-language-center/fetch-active-locales-client";

type StudioLocaleOption = {
  locale: string;
  nativeLabel: string;
  flagSrc: string | null;
};

type Props = {
  labels: SalesPartnerCommercialLabels;
  locale: string;
};

type StudioMode = "library" | "editor";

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

function localizedTemplateField(map: Record<string, string>, locale: string): string {
  return (map[locale] ?? "").trim();
}

export function SalesPartnerEmailTemplatesAdminPanel({ labels, locale }: Props) {
  const studio = labels.emailStudio;
  const merchantTemplates = useMemo(() => listMerchantProgramEmailTemplates(), []);
  const [localeDefs, setLocaleDefs] = useState<StudioLocaleOption[]>(() =>
    getCustomerActiveLocaleDefinitions().map((def) => ({
      locale: def.locale,
      nativeLabel: def.nativeLabel,
      flagSrc: def.flagSrc,
    })),
  );
  const localeCounts = useMemo(
    () => buildEmailStudioLibraryLocaleCounts(localeDefs.map((def) => def.locale)),
    [localeDefs],
  );
  const [mode, setMode] = useState<StudioMode>("library");
  const [selected, setSelected] = useState(merchantTemplates[0]?.key ?? "");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [languageFilter, setLanguageFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [draftLocale, setDraftLocale] = useState(locale);
  const [draft, setDraft] = useState<EmailStudioDraft | null>(null);
  const [previewMode, setPreviewMode] = useState<EmailStudioPreviewMode>("desktop");
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [branding, setBranding] = useState<SalesPartnerWhiteLabelBranding | null>(null);
  const [undoStack, setUndoStack] = useState<EmailStudioDraft[]>([]);
  const [redoStack, setRedoStack] = useState<EmailStudioDraft[]>([]);
  const [kompisSuggestion, setKompisSuggestion] = useState<EmailStudioKompisSuggestion | null>(
    null,
  );
  const [showAddSection, setShowAddSection] = useState(false);
  const [dragSectionId, setDragSectionId] = useState<string | null>(null);
  const [logoUploadAllowed, setLogoUploadAllowed] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [compareAgainst, setCompareAgainst] = useState<EmailStudioDraft | null>(null);
  const [historyRows, setHistoryRows] = useState<
    Array<{ id: string; versionStatus: string; revision: string; subject: string; updatedAt: string }>
  >([]);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchClientActiveLocales().then((locales) => {
      if (cancelled || !locales) return;
      setLocaleDefs(
        locales.map((row) => ({
          locale: row.id,
          nativeLabel: row.nativeName,
          flagSrc: row.flagSrc,
        })),
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const logoGate = await fetch("/api/app/sales-partner/branding/logo", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const logoJson = (await logoGate.json().catch(() => ({}))) as { uploadAllowed?: boolean };
        if (!cancelled) setLogoUploadAllowed(Boolean(logoJson.uploadAllowed));
        const res = await fetch("/api/app/sales-partner/branding", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          branding?: SalesPartnerWhiteLabelBranding;
        } | null;
        if (!cancelled && data?.branding) setBranding(data.branding);
      } catch {
        if (!cancelled) setBranding(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const companyFallback = studio.companyFallback;
  const programFallback = studio.programFallback;
  const companyIdentity = resolveEmailStudioCompanyIdentity({
    branding,
    fallbackLabel: companyFallback,
  });
  const companyDisplayName = companyIdentity.companyName;

  const categories = useMemo(() => {
    const set = new Set(merchantTemplates.map((t) => t.category));
    return Array.from(set);
  }, [merchantTemplates]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const byLocale = filterTemplatesByLocaleAvailability(languageFilter, merchantTemplates);
    return byLocale.filter((row) => {
      if (categoryFilter !== "all" && row.category !== categoryFilter) return false;
      if (!q) return true;
      const subject = localizedTemplateField(row.defaultSubject, locale) || row.key;
      return (
        subject.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q) ||
        row.key.toLowerCase().includes(q)
      );
    });
  }, [merchantTemplates, categoryFilter, languageFilter, search, locale]);

  const template = useMemo(
    () => merchantTemplates.find((row) => row.key === selected) ?? null,
    [merchantTemplates, selected],
  );

  const preview = useMemo(() => {
    if (!draft) return null;
    return previewEmailStudioDraft({
      draft,
      branding,
      companyFallback,
      programFallback,
      companyName: companyDisplayName,
      programName: resolveStudioCompanyDisplayName(branding?.programName, programFallback),
    });
  }, [draft, branding, companyFallback, programFallback, companyDisplayName]);

  const saveGate = gateEmailStudioSaveDraft();
  const activateGate = gateEmailStudioActivate();
  const testGate = gateEmailStudioTestSend();
  const transportGates = salesPartnerEmailSendGates();

  async function openEditor(templateKey: string) {
    setActionNotice(null);
    setSelected(templateKey);
    setUndoStack([]);
    setRedoStack([]);
    setKompisSuggestion(null);
    const fallback = createEmailStudioDraftFromTemplate(
      templateKey,
      draftLocale,
      companyDisplayName,
      branding?.primaryColor,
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
        next = sanitizeEmailStudioDraftIdentity(json.draft, companyDisplayName);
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
    setDraft(sanitizeEmailStudioDraftIdentity(next, companyDisplayName));
    setSelectedSectionId(next.sections.find((s) => !s.locked)?.id ?? null);
    setMode("editor");
  }

  async function saveDraft() {
    if (!draft || !saveGate.allowed || actionBusy) return;
    setActionBusy(true);
    setActionNotice(null);
    try {
      const payload = sanitizeEmailStudioDraftIdentity(
        syncDraftFromSections(draft),
        companyDisplayName,
      );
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
      setDraft(sanitizeEmailStudioDraftIdentity(json.draft, companyDisplayName));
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
    const validation = validateEmailStudioActivation(draft);
    if (!validation.ok) {
      setActionNotice(studio.activationBlocked);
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
          draft,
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
          json.reason === "validation_failed"
            ? studio.activationBlocked
            : json.reason === "conflict"
              ? studio.draftNote
              : studio.publishBlocked,
        );
        return;
      }
      setDraft(sanitizeEmailStudioDraftIdentity(json.draft, companyDisplayName));
      setActionNotice(studio.activeNote);
    } finally {
      setActionBusy(false);
    }
  }

  async function openFullPreview() {
    if (!draft) return;
    setActionBusy(true);
    try {
      const res = await fetch("/api/app/sales-partner/email-studio/full-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          draft: sanitizeEmailStudioDraftIdentity(draft, companyDisplayName),
          branding,
          companyFallback,
          programFallback,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; path?: string };
      if (res.ok && json.ok && json.path) {
        window.open(json.path, "_blank", "noopener,noreferrer");
        return;
      }
      setActionNotice(studio.fullPreviewBlocked);
    } finally {
      setActionBusy(false);
    }
  }

  async function prepareTestSend() {
    if (!draft) return;
    setActionBusy(true);
    try {
      const res = await fetch("/api/app/sales-partner/email-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test_send",
          draft,
          branding,
          recipient: null,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; reason?: string };
      setActionNotice(
        json.ok ? studio.testSendPrepare : studio.testSendBlocked,
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function uploadBrandingLogo(file: File) {
    if (!logoUploadAllowed || logoBusy) return;
    setLogoBusy(true);
    setActionNotice(null);
    try {
      const prefix = new Uint8Array(await file.slice(0, 64).arrayBuffer());
      const magic_prefix_b64 = btoa(String.fromCharCode(...prefix));
      const intent = await fetch("/api/app/sales-partner/branding/logo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upload_intent",
          filename: file.name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120),
          mime: file.type,
          byte_length: file.size,
          magic_prefix_b64,
        }),
      });
      const intentJson = (await intent.json().catch(() => ({}))) as {
        ok?: boolean;
        signed_url?: string;
        path?: string;
        mime?: string;
        reason?: string;
      };
      if (!intent.ok || !intentJson.ok || !intentJson.signed_url || !intentJson.path) {
        setActionNotice(studio.logoUploadBlocked);
        return;
      }
      const put = await fetch(intentJson.signed_url, {
        method: "PUT",
        headers: { "Content-Type": intentJson.mime || file.type },
        body: file,
      });
      if (!put.ok) {
        setActionNotice(studio.logoUploadBlocked);
        return;
      }
      const patch = await fetch("/api/app/sales-partner/branding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: branding?.companyName ?? companyDisplayName,
          programName: branding?.programName ?? programFallback,
          primaryColor: branding?.primaryColor ?? "#7C3AED",
          secondaryColor: branding?.secondaryColor ?? "#6366F1",
          websiteUrl: branding?.websiteUrl ?? null,
          supportContact: branding?.supportContact ?? null,
          replyToEmail: branding?.replyToEmail ?? null,
          termsUrl: branding?.termsUrl ?? null,
          privacyUrl: branding?.privacyUrl ?? null,
          senderDisplayName: branding?.senderDisplayName ?? companyDisplayName,
          customFromAllowed: Boolean(branding?.customFromAllowed),
          domainVerified: Boolean(branding?.customFromAllowed),
          programLocales:
            branding?.programLocales?.length
              ? branding.programLocales
              : localeDefs.map((def) => def.locale),
          defaultLocale:
            branding?.defaultLocale &&
            (branding.programLocales ?? localeDefs.map((def) => def.locale)).includes(
              branding.defaultLocale,
            )
              ? branding.defaultLocale
              : localeDefs.some((def) => def.locale === locale)
                ? locale
                : localeDefs[0]?.locale ?? locale,
          socialLinks: branding?.socialLinks ?? [],
          logoPath: intentJson.path,
          logoMime: intentJson.mime,
          logoByteLength: file.size,
          idempotencyKey: `logo-${Date.now()}`,
        }),
      });
      const patchJson = (await patch.json().catch(() => ({}))) as {
        saved?: boolean;
        branding?: SalesPartnerWhiteLabelBranding;
      };
      if (patch.ok && patchJson.saved && patchJson.branding) {
        setBranding(patchJson.branding);
        setActionNotice(studio.logoUploadReady);
      } else {
        setActionNotice(studio.logoUploadBlocked);
      }
    } finally {
      setLogoBusy(false);
    }
  }

  async function removeBrandingLogo() {
    setLogoBusy(true);
    try {
      const res = await fetch("/api/app/sales-partner/branding/logo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "remove" }),
      });
      if (res.ok) {
        setBranding((current) => (current ? { ...current, logoPath: null } : current));
        setActionNotice(studio.logoRemove);
      }
    } finally {
      setLogoBusy(false);
    }
  }

  function patchDraft(updater: (current: EmailStudioDraft) => EmailStudioDraft) {
    setDraft((current) => {
      if (!current) return current;
      setUndoStack((stack) => [...stack.slice(-29), current]);
      setRedoStack([]);
      return markDraftDirty(syncDraftFromSections(updater(current)));
    });
  }

  function undoDraft() {
    setUndoStack((stack) => {
      if (!stack.length || !draft) return stack;
      const previous = stack[stack.length - 1]!;
      setRedoStack((redo) => [...redo, draft]);
      setDraft(previous);
      return stack.slice(0, -1);
    });
  }

  function redoDraft() {
    setRedoStack((stack) => {
      if (!stack.length || !draft) return stack;
      const next = stack[stack.length - 1]!;
      setUndoStack((undo) => [...undo, draft]);
      setDraft(next);
      return stack.slice(0, -1);
    });
  }

  function runKompis(action: Parameters<typeof buildEmailStudioKompisSuggestion>[0]["action"]) {
    if (!draft) return;
    const field = action === "propose_subject" ? "subject" : "body";
    const text = field === "subject" ? draft.subject : draft.body;
    setKompisSuggestion(
      buildEmailStudioKompisSuggestion({
        action,
        field,
        text,
        targetLocale: draft.locale,
      }),
    );
  }

  function acceptKompis() {
    if (!draft || !kompisSuggestion) return;
    patchDraft((current) => {
      if (kompisSuggestion.field === "subject") {
        return { ...current, subject: kompisSuggestion.suggested };
      }
      const sections = updateSectionContent(
        current.sections,
        current.sections.find((s) => s.type === "text")?.id ?? "",
        "text",
        kompisSuggestion.suggested,
      );
      return { ...current, body: kompisSuggestion.suggested, sections };
    });
    setKompisSuggestion(null);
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

  function requestRestoreOriginal() {
    if (!draft) return;
    setRestoreConfirmOpen(true);
  }

  async function restoreOriginal() {
    if (!draft) return;
    setRestoreConfirmOpen(false);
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
        resolveStudioCompanyDisplayName(draft.senderDisplayName, companyDisplayName),
        branding?.primaryColor,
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
      resolveStudioCompanyDisplayName(draft.senderDisplayName, companyDisplayName),
      branding?.primaryColor,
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
        design: draft.design,
        senderDisplayName: draft.senderDisplayName,
      });
      return;
    }
    setDraft({ ...next, design: draft.design, senderDisplayName: draft.senderDisplayName });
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
        <header className="space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-5 shadow-[0_1px_2px_rgba(32,35,54,0.04)] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
                <Mail className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 space-y-1">
                <h2 className="text-xl font-semibold tracking-tight">{studio.title}</h2>
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                  {localizedTemplateField(template.defaultSubject, draft.locale) ||
                    studio.missingTranslation}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <AipifyStatusBadge
                kind={
                  draft.versionStatus === "active"
                    ? "completed"
                    : draft.versionStatus === "draft"
                      ? "waiting"
                      : "information"
                }
                label={versionLabel}
              />
              <button
                type="button"
                onClick={() => setMode("library")}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm font-medium"
              >
                <X className="h-4 w-4" aria-hidden />
                {studio.backToLibrary}
              </button>
            </div>
          </div>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{versionNote}</p>
          <p
            className="rounded-xl border border-amber-200/80 bg-amber-50/60 px-3 py-2 text-sm text-[color:var(--aipify-text-secondary)]"
            role="status"
          >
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
                  {def.flagSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={def.flagSrc} alt="" className="h-3.5 w-5 rounded-sm object-cover" />
                  ) : null}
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
                    senderDisplayName: resolveStudioCompanyDisplayName(
                      e.target.value,
                      companyDisplayName,
                    ),
                  }))
                }
                placeholder={companyDisplayName}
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

            <div className="space-y-2 rounded-xl border border-[color:var(--aipify-border)] p-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Palette className="h-4 w-4 text-[color:var(--aipify-companion-purple)]" aria-hidden />
                {studio.brandColors}
              </div>
              <div className="flex flex-wrap gap-2">
                {EMAIL_STUDIO_DESIGN_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    aria-label={preset.id}
                    className="h-8 w-8 rounded-full border border-[color:var(--aipify-border)]"
                    style={{ background: preset.headerBackground }}
                    onClick={() =>
                      patchDraft((current) => ({
                        ...current,
                        design: sanitizeEmailStudioDesign({
                          ...current.design,
                          headerBackground: preset.headerBackground,
                          buttonBackground: preset.buttonBackground,
                        }),
                      }))
                    }
                  />
                ))}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {(
                  [
                    ["headerBackground", studio.headerBackground],
                    ["canvasBackground", studio.canvasBackground],
                    ["bodyBackground", studio.bodyBackground],
                    ["headingColor", studio.headingColor],
                    ["bodyColor", studio.bodyColor],
                    ["buttonBackground", studio.buttonBackground],
                    ["buttonTextColor", studio.buttonTextColor],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="space-y-1 text-xs">
                    <span className="font-medium">{label}</span>
                    <input
                      type="color"
                      className="h-9 w-full rounded-lg border border-[color:var(--aipify-border)] bg-white"
                      value={draft.design[key]}
                      onChange={(e) =>
                        patchDraft((current) => ({
                          ...current,
                          design: sanitizeEmailStudioDesign({
                            ...current.design,
                            [key]: e.target.value,
                          }),
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
              <label className="block space-y-1 text-xs">
                <span className="font-medium">{studio.fontFamily}</span>
                <select
                  className="h-9 w-full rounded-xl border border-[color:var(--aipify-border)] px-2"
                  value={draft.design.fontFamily}
                  onChange={(e) =>
                    patchDraft((current) => ({
                      ...current,
                      design: sanitizeEmailStudioDesign({
                        ...current.design,
                        fontFamily: e.target.value as "system" | "serif" | "rounded",
                      }),
                    }))
                  }
                >
                  <option value="system">{studio.fontSystem}</option>
                  <option value="serif">{studio.fontSerif}</option>
                  <option value="rounded">{studio.fontRounded}</option>
                </select>
              </label>
              <p className="text-xs text-[color:var(--aipify-text-muted)]">{studio.contrastWarning}</p>
              <div className="space-y-2">
                <p className="text-xs font-medium">{studio.logoUpload}</p>
                {branding?.logoPath ? (
                  <p className="truncate text-xs text-[color:var(--aipify-text-secondary)]">
                    {branding.logoPath}
                  </p>
                ) : null}
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={
                      draft.sections.find((s) => s.type === "logo")?.content.useBrandingLogo !==
                      "0"
                    }
                    onChange={(e) =>
                      patchDraft((current) => {
                        const logo = current.sections.find((s) => s.type === "logo");
                        if (!logo) return current;
                        return {
                          ...current,
                          sections: updateSectionContent(
                            current.sections,
                            logo.id,
                            "useBrandingLogo",
                            e.target.checked ? "1" : "0",
                          ),
                        };
                      })
                    }
                  />
                  {studio.logoUseBranding}
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={!logoUploadAllowed || logoBusy}
                  className="block w-full text-xs"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadBrandingLogo(file);
                    e.currentTarget.value = "";
                  }}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={logoBusy || !branding?.logoPath}
                    className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                    onClick={() => void removeBrandingLogo()}
                  >
                    {studio.logoRemove}
                  </button>
                  <button
                    type="button"
                    className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-1.5 text-xs font-medium"
                    onClick={() =>
                      patchDraft((current) => ({
                        ...current,
                        design: defaultEmailStudioDesign(branding?.primaryColor),
                      }))
                    }
                  >
                    {studio.resetDesign}
                  </button>
                </div>
                <p className="text-xs text-[color:var(--aipify-text-muted)]">
                  {logoUploadAllowed ? studio.logoUploadReady : studio.logoUploadBlocked}
                </p>
                {(() => {
                  const contrast = evaluateEmailStudioContrast(draft.design);
                  return (
                    <p
                      className={`text-xs ${contrast.allAaPass ? "text-emerald-700" : "text-amber-700"}`}
                      role="status"
                    >
                      {contrast.allAaPass ? studio.contrastPass : studio.contrastFail}
                    </p>
                  );
                })()}
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold">{studio.senderSettingsTitle}</p>
                {(() => {
                  const sender = buildEmailStudioSenderStatus(branding);
                  const domainLabel =
                    sender.domainStatus === "verified"
                      ? studio.domainVerified
                      : sender.domainStatus === "pending_verification"
                        ? studio.domainPending
                        : studio.domainNotConfigured;
                  return (
                    <>
                      <p className="text-xs text-[color:var(--aipify-text-secondary)]">
                        {domainLabel}
                        {sender.replyTo ? ` · ${sender.replyTo}` : ""}
                      </p>
                      <p className="text-xs text-[color:var(--aipify-text-muted)]">
                        SPF/DKIM/DMARC: unknown · {studio.dnsInstructions}
                      </p>
                      <button
                        type="button"
                        disabled
                        title={studio.dnsInstructions}
                        className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-1.5 text-xs font-medium opacity-60"
                      >
                        {studio.verifyDomain}
                      </button>
                    </>
                  );
                })()}
                <p className="text-xs text-[color:var(--aipify-text-muted)]">
                  {studio.senderSettingsNote}
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-[color:var(--aipify-border)] p-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Sparkles className="h-4 w-4 text-[color:var(--aipify-companion-purple)]" aria-hidden />
                {studio.kompisTitle}
              </div>
              <p className="text-xs text-[color:var(--aipify-text-secondary)]">{studio.kompisSubtitle}</p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["improve_text", studio.kompisImprove],
                    ["translate", studio.kompisTranslate],
                    ["more_professional", studio.kompisProfessional],
                    ["more_personal", studio.kompisPersonal],
                    ["shorter", studio.kompisShorter],
                    ["propose_subject", studio.kompisSubject],
                  ] as const
                ).map(([action, label]) => (
                  <button
                    key={action}
                    type="button"
                    className="rounded-xl border border-[color:var(--aipify-border)] px-2.5 py-1.5 text-xs font-medium"
                    onClick={() => runKompis(action)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {kompisSuggestion ? (
                <div className="space-y-2 rounded-xl bg-[color:var(--aipify-canvas,#F7F6F3)] p-3 text-xs">
                  {kompisSuggestion.provider === "mock" ? (
                    <AipifyStatusBadge
                      kind="information"
                      label={studio.kompisLocalDraftBadge}
                    />
                  ) : null}
                  <p className="whitespace-pre-wrap">{kompisSuggestion.suggested}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-1.5 font-medium text-white"
                      onClick={acceptKompis}
                    >
                      {studio.kompisAccept}
                    </button>
                    <button
                      type="button"
                      className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-1.5 font-medium"
                      onClick={() => setKompisSuggestion(null)}
                    >
                      {studio.kompisReject}
                    </button>
                  </div>
                </div>
              ) : null}
              <p className="text-xs text-[color:var(--aipify-text-muted)]">{studio.kompisMockNote}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!undoStack.length}
                onClick={undoDraft}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm font-medium disabled:opacity-50"
              >
                <Undo2 className="h-4 w-4" aria-hidden />
                {studio.undo}
              </button>
              <button
                type="button"
                disabled={!redoStack.length}
                onClick={redoDraft}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm font-medium disabled:opacity-50"
              >
                <Redo2 className="h-4 w-4" aria-hidden />
                {studio.redo}
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void openFullPreview()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm font-medium disabled:opacity-50"
              >
                <Eye className="h-4 w-4" aria-hidden />
                {studio.fullPreview}
              </button>
            </div>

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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">{studio.sectionsTitle}</h2>
                <button
                  type="button"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm font-medium"
                  onClick={() => setShowAddSection((v) => !v)}
                >
                  <Plus className="h-4 w-4 text-[color:var(--aipify-companion-purple)]" aria-hidden />
                  {studio.addSection}
                </button>
              </div>
              {showAddSection ? (
                <div className="flex flex-wrap gap-2 rounded-xl border border-[color:var(--aipify-border)] p-2">
                  {EMAIL_STUDIO_ADDABLE_SECTION_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      className="rounded-xl border border-[color:var(--aipify-border)] px-2.5 py-1.5 text-xs font-medium"
                      onClick={() => {
                        patchDraft((current) => ({
                          ...current,
                          sections: addSection(current.sections, type as EmailStudioSectionType),
                        }));
                        setShowAddSection(false);
                      }}
                    >
                      {studio.sectionTypes[type] ?? type}
                    </button>
                  ))}
                </div>
              ) : null}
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
                        } ${!section.visible ? "opacity-60" : ""}`}
                        draggable={!section.locked}
                        onDragStart={() => {
                          if (!section.locked) setDragSectionId(section.id);
                        }}
                        onDragOver={(e) => {
                          if (!section.locked && dragSectionId) e.preventDefault();
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (!dragSectionId || section.locked) return;
                          patchDraft((current) => ({
                            ...current,
                            sections: reorderSection(
                              current.sections,
                              dragSectionId,
                              section.id,
                            ),
                          }));
                          setDragSectionId(null);
                        }}
                        onDragEnd={() => setDragSectionId(null)}
                      >
                        {!section.locked ? (
                          <span
                            className="cursor-grab text-[color:var(--aipify-text-muted)]"
                            aria-hidden
                            title={studio.moveUp}
                          >
                            <GripVertical className="h-4 w-4" />
                          </span>
                        ) : null}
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
                            {!section.visible ? (
                              <span className="text-xs text-[color:var(--aipify-text-muted)]">
                                ({studio.hiddenSection})
                              </span>
                            ) : null}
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
                              aria-label={studio.duplicateSection}
                              className="rounded-lg border border-[color:var(--aipify-border)] p-1.5"
                              onClick={() =>
                                patchDraft((current) => ({
                                  ...current,
                                  sections: duplicateSection(current.sections, section.id),
                                }))
                              }
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={section.visible ? studio.hideSection : studio.showSection}
                              className="rounded-lg border border-[color:var(--aipify-border)] p-1.5"
                              onClick={() =>
                                patchDraft((current) => ({
                                  ...current,
                                  sections: toggleSectionVisibility(current.sections, section.id),
                                }))
                              }
                            >
                              {section.visible ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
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
                <dd className="font-medium">
                  {resolveStudioCompanyDisplayName(
                    draft.senderDisplayName || companyDisplayName,
                    companyDisplayName,
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
                  {studio.previewSubject}
                </dt>
                <dd className="font-medium">
                  {preview && preview.ok
                    ? preview.subject
                    : draft.subject || studio.missingTranslation}
                </dd>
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
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {preview && !preview.ok && preview.reason === "missing_locale_copy"
                  ? studio.missingTranslation
                  : labels.retry}
              </p>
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
            disabled={actionBusy}
            title={testGate.allowed ? studio.testSendPrepare : studio.testSendBlocked}
            onClick={() => void prepareTestSend()}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm font-medium ${
              !testGate.allowed ? "opacity-60" : ""
            }`}
          >
            <Send className="h-4 w-4" aria-hidden />
            {studio.sendTest}
          </button>
          <button
            type="button"
            disabled={actionBusy}
            onClick={requestRestoreOriginal}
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
                  <li key={row.id} className="flex flex-wrap items-center gap-2">
                    <span>
                      {row.versionStatus} · {row.subject} · {row.updatedAt}
                    </span>
                    <button
                      type="button"
                      className="rounded-lg border border-[color:var(--aipify-border)] px-2 py-0.5 text-[11px] font-medium"
                      onClick={() => {
                        // Compare current editor draft against the historical subject snapshot
                        // until full version body fetch by id is available from Core.
                        setCompareAgainst({
                          ...draft,
                          subject: row.subject,
                          versionStatus:
                            row.versionStatus === "active"
                              ? "active"
                              : row.versionStatus === "draft"
                                ? "draft"
                                : "original",
                          revision: row.revision,
                        });
                      }}
                    >
                      {studio.compareVersions}
                    </button>
                  </li>
                ))}
              </ul>
              {compareAgainst ? (
                <p className="text-xs text-[color:var(--aipify-text-secondary)]">
                  {studio.compareChanged.replace(
                    "{count}",
                    String(compareEmailStudioDrafts(compareAgainst, draft).changedCount),
                  )}
                </p>
              ) : null}
            </div>
          ) : null}
          <div className="w-full space-y-1 rounded-xl border border-[color:var(--aipify-border)] p-3">
            <p className="text-xs font-semibold">{studio.analyticsTitle}</p>
            <p className="text-xs text-[color:var(--aipify-text-muted)]">{studio.analyticsUnavailable}</p>
            {(() => {
              const analytics = getEmailStudioDeliveryAnalytics();
              const live = analytics.metrics.filter((m) => m.availability !== "unavailable");
              if (!live.length) return null;
              return (
                <ul className="grid gap-1 text-xs text-[color:var(--aipify-text-secondary)] sm:grid-cols-3">
                  {live.map((metric) => (
                    <li key={metric.id}>
                      {metric.id}: {metric.value ?? 0}
                    </li>
                  ))}
                </ul>
              );
            })()}
          </div>
        </div>

        <ProductOfAipifyFooter module="sales_partner" contentKey="email_studio_v1" />
      </div>
    );
  }

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="rounded-2xl border border-[color:var(--aipify-border)] bg-white p-5 shadow-[0_1px_2px_rgba(32,35,54,0.04),0_8px_24px_rgba(32,35,54,0.05)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
              <Mail className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0 space-y-1">
              <h2 className="text-xl font-semibold tracking-tight">{studio.title}</h2>
              <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
                {studio.subtitle}
              </p>
            </div>
          </div>
          <AipifyStatusBadge kind="restricted" label={labels.settingsBadgePrepared} />
        </div>
        <p
          className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3 py-2 text-sm text-[color:var(--aipify-text-secondary)]"
          role="status"
        >
          {studio.transportBlocked}
        </p>

        <div className="mt-4 space-y-3 border-t border-[color:var(--aipify-border)] pt-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label={studio.filterAll}>
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={`inline-flex min-h-9 items-center rounded-xl px-3 text-sm font-medium ${
                categoryFilter === "all"
                  ? "border-2 border-[#16A34A] bg-white shadow-sm"
                  : "border border-[color:var(--aipify-border)] bg-white hover:border-[color:var(--aipify-companion-purple)]/40"
              }`}
            >
              {studio.filterAll}
            </button>
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setCategoryFilter(category)}
                className={`inline-flex min-h-9 items-center rounded-xl px-3 text-sm font-medium ${
                  categoryFilter === category
                    ? "border-2 border-[#16A34A] bg-white shadow-sm"
                    : "border border-[color:var(--aipify-border)] bg-white hover:border-[color:var(--aipify-companion-purple)]/40"
                }`}
              >
                {studio.categories[category] ??
                  labels.emailCategoryLabels[category] ??
                  category}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
              {studio.languageFilter}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setLanguageFilter("all")}
                className={`inline-flex min-h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium ${
                  languageFilter === "all"
                    ? "border-2 border-[#16A34A] bg-white shadow-sm"
                    : "border border-[color:var(--aipify-border)] bg-white hover:border-[color:var(--aipify-companion-purple)]/40"
                }`}
              >
                {studio.allLanguages}
                <span className="rounded-md bg-[color:var(--aipify-surface-muted)] px-1.5 py-0.5 text-xs tabular-nums text-[color:var(--aipify-text-muted)]">
                  {studio.localeCount.replace(
                    "{count}",
                    String(localeCounts.uniqueTemplates),
                  )}
                </span>
              </button>
              {localeCounts.byLocale.map((row) => {
                const def = localeDefs.find((d) => d.locale === row.localeId);
                const active = languageFilter === row.localeId;
                return (
                  <button
                    key={row.localeId}
                    type="button"
                    onClick={() => setLanguageFilter(row.localeId)}
                    className={`inline-flex min-h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium ${
                      active
                        ? "border-2 border-[#16A34A] bg-white shadow-sm"
                        : "border border-[color:var(--aipify-border)] bg-white hover:border-[color:var(--aipify-companion-purple)]/40"
                    }`}
                  >
                    {def?.flagSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={def.flagSrc} alt="" className="h-3.5 w-5 rounded-sm object-cover" />
                    ) : null}
                    <span>{def?.nativeLabel ?? row.localeId}</span>
                    <span className="rounded-md bg-[color:var(--aipify-surface-muted)] px-1.5 py-0.5 text-xs tabular-nums text-[color:var(--aipify-text-muted)]">
                      {studio.localeCount.replace("{count}", String(row.catalogAvailable))}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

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
                      {localizedTemplateField(row.defaultSubject, locale) ||
                        studio.missingTranslation}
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
                {localizedTemplateField(template.defaultSubject, locale) ||
                  studio.missingTranslation}
              </p>
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {localizedTemplateField(template.defaultIntro, locale) ||
                  studio.missingTranslation}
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
      <SalesPartnerConfirmDialog
        open={restoreConfirmOpen}
        title={labels.confirmAction}
        body={studio.restoreConfirm}
        confirmLabel={labels.confirmAction}
        cancelLabel={labels.cancel}
        busy={actionBusy}
        onCancel={() => setRestoreConfirmOpen(false)}
        onConfirm={() => void restoreOriginal()}
      />
    </div>
  );
}
