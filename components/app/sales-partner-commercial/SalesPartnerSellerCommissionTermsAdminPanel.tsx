"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { FileText, Languages, Sparkles } from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AipifyRichTextEditor } from "@/components/shared/rich-text/AipifyRichTextEditor";
import {
  SettingsActionFooter,
  SettingsGatedCallout,
  SettingsSectionCard,
} from "@/components/app/sales-partner-commercial/settings/SalesPartnerSettingsChrome";
import { SellerCommissionTermsDocumentCard } from "@/components/app/sales-partner-commercial/SellerCommissionTermsDocumentCard";
import {
  ContentLanguageCombobox,
  type ContentLanguageOption,
} from "@/components/app/sales-partner-commercial/ContentLanguageCombobox";
import { useOptionalCompanionExperience } from "@/components/app/companion-experience";
import { SalesPartnerConfirmDialog } from "@/components/app/sales-partner-commercial/SalesPartnerConfirmDialog";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import {
  buildSellerCommissionTermsStarterHtml,
  emptySellerCommissionTermsDocument,
  evaluateSellerCommissionTermsReadiness,
  normalizeSellerCommissionTermsDraft,
  parseSellerCommissionTermsDocument,
  SELLER_COMMISSION_TERMS_WRITES_ACTIVATED,
  type SellerCommissionTermsDocument,
  type SellerCommissionTermsReadiness,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms-ui";
import { sellerCommissionTermsBodyIsEmpty } from "@/lib/sales-partner-commercial-product/seller-commission-terms-sanitize";

type ContentLocaleRow = ContentLanguageOption & {
  bcp47?: string;
  source?: string;
};

type TranslationGate = {
  paidCallsAllowed: boolean;
  requiresOwnerYesForProvider: boolean;
  neverAutoPublish: boolean;
};

type Props = { labels: SalesPartnerCommercialLabels; locale?: string };

const PRODUCTS_CLARIFICATION_KEYS = new Set([
  "variant_rates",
  "variant_rates_unpublished",
  "variant_rates_unconfigured",
]);

function localizeCommissionClarification(
  key: string,
  labels: SalesPartnerCommercialLabels,
): string {
  switch (key) {
    case "company_display_name":
      return labels.sellerCommissionTermsClarifyCompany;
    case "monthly_qualification":
      return labels.sellerCommissionTermsClarifyMonthly;
    case "annual_qualification":
      return labels.sellerCommissionTermsClarifyAnnual;
    case "variant_rates":
      return labels.sellerCommissionTermsClarifyVariantRates;
    case "variant_rates_unpublished":
      return labels.sellerCommissionTermsClarifyUnpublishedRates;
    case "variant_rates_unconfigured":
      return labels.sellerCommissionTermsClarifyUnconfiguredRates;
    case "core_facts_unavailable":
      return labels.sellerCommissionTermsClarifyRetrieveFailed;
    default:
      return labels.sellerCommissionTermsClarifyGeneric;
  }
}

/**
 * Company-owned seller & commission terms administration.
 * Feature owner: CUSTOMER APP. Mounted from SettingsHub ?tab=commission.
 */
export function SalesPartnerSellerCommissionTermsAdminPanel({
  labels,
  locale = "en",
}: Props) {
  const companion = useOptionalCompanionExperience();
  const [selectedLanguage, setSelectedLanguage] = useState(() => locale.toLowerCase());
  const [document, setDocument] = useState<SellerCommissionTermsDocument>(
    emptySellerCommissionTermsDocument(locale),
  );
  const [baseline, setBaseline] = useState<SellerCommissionTermsDocument>(
    emptySellerCommissionTermsDocument(locale),
  );
  const [published, setPublished] = useState<SellerCommissionTermsDocument | null>(null);
  const [readiness, setReadiness] = useState<SellerCommissionTermsReadiness | null>(null);
  const [contentLocales, setContentLocales] = useState<ContentLocaleRow[]>([]);
  const [contentLocalesSource, setContentLocalesSource] = useState<string>("bootstrap");
  const [translationGate, setTranslationGate] = useState<TranslationGate>({
    paidCallsAllowed: false,
    requiresOwnerYesForProvider: true,
    neverAutoPublish: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [clarifications, setClarifications] = useState<
    Array<{ key: string; question: string }>
  >([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [translateOpen, setTranslateOpen] = useState(false);
  const [translateTargets, setTranslateTargets] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [writesActivated, setWritesActivated] = useState(
    SELLER_COMMISSION_TERMS_WRITES_ACTIVATED,
  );
  const loadSeq = useRef(0);
  const [pendingConfirm, setPendingConfirm] = useState<
    | { kind: "switch-language"; language: string; body: string }
    | { kind: "starter"; body: string }
    | { kind: "generate"; body: string }
    | { kind: "publish"; body: string }
    | null
  >(null);

  const dirty = useMemo(() => {
    return (
      document.title !== baseline.title ||
      document.bodyHtml !== baseline.bodyHtml ||
      document.language !== baseline.language
    );
  }, [document, baseline]);

  const languageOptions: ContentLanguageOption[] = useMemo(() => {
    const rows =
      contentLocales.length > 0
        ? contentLocales
        : [{ id: selectedLanguage || "en", label: selectedLanguage || "en" }];
    return rows.map((row) => ({
      id: row.id,
      label: row.label,
      flagSrc: row.flagSrc,
      flagEmoji: row.flagEmoji,
      statusHint:
        published?.language === row.id
          ? labels.sellerCommissionTermsStatusPublished
          : document.language === row.id && !sellerCommissionTermsBodyIsEmpty(document.bodyHtml)
            ? labels.sellerCommissionTermsStatusDraft
            : null,
    }));
  }, [
    contentLocales,
    selectedLanguage,
    published?.language,
    document.language,
    document.bodyHtml,
    labels.sellerCommissionTermsStatusPublished,
    labels.sellerCommissionTermsStatusDraft,
  ]);

  const loadLanguage = useCallback(
    async (language: string, opts?: { preserveNotice?: boolean }) => {
      const seq = ++loadSeq.current;
      setLoading(true);
      if (!opts?.preserveNotice) setNotice(null);
      try {
        const res = await fetch(
          `/api/app/sales-partner/seller-commission-terms?language=${encodeURIComponent(language)}`,
          { credentials: "same-origin", cache: "no-store" },
        );
        const data = (await res.json().catch(() => null)) as {
          draft?: unknown;
          published?: unknown;
          readiness?: SellerCommissionTermsReadiness;
          writesActivated?: boolean;
          contentLocales?: ContentLocaleRow[];
          contentLocalesSource?: string;
          translation?: TranslationGate;
        } | null;
        if (seq !== loadSeq.current) return;
        if (typeof data?.writesActivated === "boolean") {
          setWritesActivated(data.writesActivated);
        }
        if (Array.isArray(data?.contentLocales) && data.contentLocales.length > 0) {
          setContentLocales(data.contentLocales);
        }
        if (typeof data?.contentLocalesSource === "string") {
          setContentLocalesSource(data.contentLocalesSource);
        }
        if (data?.translation) {
          setTranslationGate({
            paidCallsAllowed: data.translation.paidCallsAllowed === true,
            requiresOwnerYesForProvider:
              data.translation.requiresOwnerYesForProvider !== false,
            neverAutoPublish: data.translation.neverAutoPublish !== false,
          });
        }
        const draft =
          parseSellerCommissionTermsDocument(data?.draft) ??
          emptySellerCommissionTermsDocument(language);
        const pub = parseSellerCommissionTermsDocument(data?.published);
        setDocument(draft);
        setBaseline(draft);
        setPublished(pub);
        setSelectedLanguage(language);
        setReadiness(
          data?.readiness ??
            evaluateSellerCommissionTermsReadiness(pub, { coreAvailable: true }),
        );
      } catch {
        if (seq === loadSeq.current) setNotice(labels.retry);
      } finally {
        if (seq === loadSeq.current) setLoading(false);
      }
    },
    [labels.retry],
  );

  useEffect(() => {
    void loadLanguage(locale.toLowerCase());
  }, [loadLanguage, locale]);

  function requestLanguageChange(nextLanguage: string) {
    const normalized = nextLanguage.trim().toLowerCase();
    if (!normalized || normalized === selectedLanguage) return;
    if (dirty) {
      setPendingConfirm({
        kind: "switch-language",
        language: normalized,
        body: labels.sellerCommissionTermsUnsavedSwitchConfirm,
      });
      return;
    }
    void loadLanguage(normalized);
  }

  function applyStarterTemplateNow() {
    setDocument((prev) => ({
      ...prev,
      language: selectedLanguage,
      title: prev.title.trim() || labels.sellerCommissionTermsDefaultTitle,
      bodyHtml: buildSellerCommissionTermsStarterHtml({
        sellerRelationship: labels.sellerCommissionTermsSectionSellerRelationship,
        commissionAndQualification: labels.sellerCommissionTermsSectionCommission,
        settlementAndPayouts: labels.sellerCommissionTermsSectionSettlement,
        refundsAndCancellations: labels.sellerCommissionTermsSectionRefunds,
        marketingRules: labels.sellerCommissionTermsSectionMarketing,
        termination: labels.sellerCommissionTermsSectionTermination,
        otherConditions: labels.sellerCommissionTermsSectionOther,
        placeholderHint: labels.sellerCommissionTermsPlaceholderHint,
      }),
    }));
    setNotice(labels.sellerCommissionTermsStarterApplied);
  }

  function applyStarterTemplate() {
    const hasBody = !sellerCommissionTermsBodyIsEmpty(document.bodyHtml);
    if (hasBody) {
      setPendingConfirm({
        kind: "starter",
        body: labels.sellerCommissionTermsStarterOverwriteConfirm,
      });
      return;
    }
    applyStarterTemplateNow();
  }

  function openKompisHelp() {
    const prompt = labels.sellerCommissionTermsKompisPrompt;
    if (companion?.openDrawerWithQuery) {
      companion.openDrawerWithQuery(prompt);
      setNotice(labels.sellerCommissionTermsKompisOpened);
      return;
    }
    setNotice(labels.sellerCommissionTermsKompisUnavailable);
  }

  function requestGenerateCompleteTerms() {
    const hasBody = !sellerCommissionTermsBodyIsEmpty(document.bodyHtml);
    if (dirty || hasBody) {
      setPendingConfirm({
        kind: "generate",
        body: labels.sellerCommissionTermsGenerateReplaceConfirm,
      });
      return;
    }
    void generateCompleteTerms();
  }

  async function generateCompleteTerms() {
    setGenerating(true);
    setClarifications([]);
    setNotice(null);
    try {
      const res = await fetch("/api/app/sales-partner/seller-commission-terms/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceLocale: selectedLanguage,
          companyDisplayName: document.companyDisplayName,
          // Product rates / qualification come from Core commercial settings only —
          // never invent them in the client. Missing facts return clarifications.
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        title?: string;
        bodyHtml?: string;
        clarifications?: Array<{ key: string; question: string }>;
        error?: string;
      };
      if (res.status === 422 && Array.isArray(data.clarifications)) {
        setClarifications(
          data.clarifications.map((row) => ({
            key: typeof row.key === "string" ? row.key : "generic",
            question: localizeCommissionClarification(
              typeof row.key === "string" ? row.key : "generic",
              labels,
            ),
          })),
        );
        setNotice(labels.sellerCommissionTermsGenerateNeedsFacts);
        return;
      }
      if (!res.ok || !data.ok || typeof data.bodyHtml !== "string") {
        setNotice(labels.sellerCommissionTermsGenerateFailed);
        return;
      }
      setDocument((prev) => ({
        ...prev,
        language: selectedLanguage,
        title:
          (typeof data.title === "string" && data.title.trim()) ||
          prev.title.trim() ||
          labels.sellerCommissionTermsDefaultTitle,
        bodyHtml: data.bodyHtml!,
      }));
      setNotice(
        `${labels.sellerCommissionTermsGenerateApplied} ${labels.sellerCommissionTermsLegalReviewNote}`,
      );
    } catch {
      setNotice(labels.sellerCommissionTermsGenerateFailed);
    } finally {
      setGenerating(false);
    }
  }

  function toggleTranslateTarget(id: string) {
    setTranslateTargets((prev) =>
      prev.includes(id) ? prev.filter((row) => row !== id) : [...prev, id],
    );
  }

  async function onTranslatePrepare() {
    if (translateTargets.length === 0) {
      setNotice(labels.sellerCommissionTermsTranslateSelectTargets);
      return;
    }
    setNotice(null);
    try {
      // Persist selected business languages (source + targets) via shared Core/GLC surfaces.
      await fetch("/api/app/sales-partner/seller-commission-terms/business-languages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceLocale: selectedLanguage,
          selectedLocales: [selectedLanguage, ...translateTargets],
        }),
      });
      const prepareRes = await fetch(
        "/api/app/sales-partner/seller-commission-terms/translate/prepare",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            documentId:
              document.documentId ||
              `seller_commission_terms:${document.organizationId ?? "local"}`,
            sourceLocale: selectedLanguage,
            title: document.title,
            bodyHtml: document.bodyHtml,
            targetLocales: translateTargets.slice(0, 3),
          }),
        },
      );
      const prepared = (await prepareRes.json().catch(() => null)) as {
        ok?: boolean;
        paidStartAllowed?: boolean;
      } | null;
      if (!prepareRes.ok || !prepared?.ok) {
        setNotice(labels.sellerCommissionTermsTranslateGated);
        return;
      }
      if (!prepared.paidStartAllowed) {
        setNotice(labels.sellerCommissionTermsTranslateGated);
        return;
      }

      const startRes = await fetch(
        "/api/app/sales-partner/seller-commission-terms/translate/start",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            yesToken: "YES_KC_DOC_PAID_TRANSLATION_PROOF_V1",
            documentId:
              document.documentId ||
              `seller_commission_terms:${document.organizationId ?? "local"}`,
            sourceLocale: selectedLanguage,
            title: document.title,
            bodyHtml: document.bodyHtml,
            targetLocales: translateTargets.slice(0, 3),
          }),
        },
      );
      const started = (await startRes.json().catch(() => null)) as {
        ok?: boolean;
        drafts?: Array<{ targetLocale: string; title: string; bodyHtml: string }>;
        mock?: boolean;
        autoPublished?: boolean;
      } | null;
      if (!startRes.ok || !started?.ok || started.mock === true) {
        setNotice(labels.sellerCommissionTermsTranslateGated);
        return;
      }
      const first = started.drafts?.[0];
      if (first) {
        setDocument((prev) => ({
          ...prev,
          language: first.targetLocale,
          title: first.title,
          bodyHtml: first.bodyHtml,
        }));
        setSelectedLanguage(first.targetLocale);
      }
      setNotice(
        `${labels.sellerCommissionTermsTranslatePrepare} · ${labels.sellerCommissionTermsLegalReviewNote}`,
      );
    } catch {
      setNotice(labels.sellerCommissionTermsTranslateGated);
    }
  }

  async function onSaveDraft() {
    const normalized = normalizeSellerCommissionTermsDraft({
      title: document.title,
      bodyHtml: document.bodyHtml,
      language: selectedLanguage,
    });
    if (!normalized.ok) {
      setNotice(labels.sellerCommissionTermsInvalid);
      return;
    }
    if (!writesActivated) {
      setNotice(labels.sellerCommissionTermsSaveBlocked);
      return;
    }
    setSaving(true);
    setNotice(null);
    const previous = document;
    try {
      const res = await fetch("/api/app/sales-partner/seller-commission-terms", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_draft",
          title: normalized.title,
          bodyHtml: normalized.bodyHtml,
          language: normalized.language,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        persisted?: boolean;
        draft?: unknown;
        writesActivated?: boolean;
        notice?: string;
      } | null;
      if (typeof data?.writesActivated === "boolean") {
        setWritesActivated(data.writesActivated);
      }
      if (data?.persisted === true) {
        const draft = parseSellerCommissionTermsDocument(data.draft);
        if (draft) {
          setDocument(draft);
          setBaseline(draft);
        } else {
          setBaseline({
            ...previous,
            title: normalized.title,
            bodyHtml: normalized.bodyHtml,
            language: normalized.language,
          });
        }
        setNotice(labels.sellerCommissionTermsDraftSaved);
      } else {
        setDocument(previous);
        setNotice(labels.sellerCommissionTermsSaveBlocked);
      }
    } catch {
      setDocument(previous);
      setNotice(labels.retry);
    } finally {
      setSaving(false);
    }
  }

  async function onPublish() {
    const normalized = normalizeSellerCommissionTermsDraft({
      title: document.title,
      bodyHtml: document.bodyHtml,
      language: selectedLanguage,
    });
    if (!normalized.ok) {
      setNotice(labels.sellerCommissionTermsInvalid);
      return;
    }
    if (!writesActivated) {
      setNotice(labels.sellerCommissionTermsPublishBlocked);
      return;
    }
    setPendingConfirm({
      kind: "publish",
      body: labels.sellerCommissionTermsPublishConfirm.replace(
        "{language}",
        languageOptions.find((row) => row.id === selectedLanguage)?.label ?? selectedLanguage,
      ),
    });
  }

  async function publishConfirmed() {
    const normalized = normalizeSellerCommissionTermsDraft({
      title: document.title,
      bodyHtml: document.bodyHtml,
      language: selectedLanguage,
    });
    if (!normalized.ok) {
      setNotice(labels.sellerCommissionTermsInvalid);
      return;
    }
    if (!writesActivated) {
      setNotice(labels.sellerCommissionTermsPublishBlocked);
      return;
    }
    setPublishing(true);
    setNotice(null);
    const previous = document;
    try {
      const res = await fetch("/api/app/sales-partner/seller-commission-terms", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish",
          title: normalized.title,
          bodyHtml: normalized.bodyHtml,
          language: normalized.language,
          confirmation: true,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        persisted?: boolean;
        draft?: unknown;
        published?: unknown;
        readiness?: SellerCommissionTermsReadiness;
        writesActivated?: boolean;
      } | null;
      if (typeof data?.writesActivated === "boolean") {
        setWritesActivated(data.writesActivated);
      }
      if (data?.persisted === true) {
        const draft = parseSellerCommissionTermsDocument(data.draft);
        const pub = parseSellerCommissionTermsDocument(data.published);
        if (draft) {
          setDocument(draft);
          setBaseline(draft);
        }
        setPublished(pub);
        setReadiness(
          data.readiness ??
            evaluateSellerCommissionTermsReadiness(pub, { coreAvailable: true }),
        );
        setNotice(labels.sellerCommissionTermsPublished);
      } else {
        setDocument(previous);
        setNotice(labels.sellerCommissionTermsPublishBlocked);
      }
    } catch {
      setDocument(previous);
      setNotice(labels.retry);
    } finally {
      setPublishing(false);
    }
  }

  if (loading && !document.bodyHtml && !document.title) {
    return (
      <div className="flex min-h-[160px] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  const draftPresent = !sellerCommissionTermsBodyIsEmpty(document.bodyHtml) || document.title.trim().length > 0;
  const statusKind =
    published?.status === "published"
      ? ("completed" as const)
      : draftPresent
        ? ("waiting" as const)
        : ("needs_attention" as const);
  const statusLabel =
    published?.status === "published"
      ? labels.sellerCommissionTermsStatusPublished
      : draftPresent
        ? labels.sellerCommissionTermsStatusDraft
        : labels.sellerCommissionTermsStatusMissing;

  const previewDoc: SellerCommissionTermsDocument = {
    ...document,
    status: "draft",
    language: selectedLanguage,
    version: document.version,
    companyDisplayName: document.companyDisplayName ?? labels.sellerCommissionTermsCompanyFallback,
    effectiveAt: null,
  };

  const missingTranslateTargets = languageOptions
    .filter((row) => row.id !== selectedLanguage)
    .filter((row) => row.id !== published?.language);

  return (
    <div className="space-y-6">
      <SettingsSectionCard>
        <div
          className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-[color:var(--aipify-border)] bg-[#FBF8FF] px-3 py-2.5 text-sm"
          role="status"
        >
          <AipifyStatusBadge kind={statusKind} label={statusLabel} />
          {dirty ? (
            <span className="text-[color:var(--aipify-text-secondary)]">
              {labels.sellerCommissionTermsUnsavedChanges}
            </span>
          ) : null}
          <span className="text-[color:var(--aipify-text-secondary)]">
            {labels.sellerCommissionTermsLanguage}:{" "}
            <span className="font-medium text-[color:var(--aipify-text-primary)]">
              {languageOptions.find((row) => row.id === selectedLanguage)?.label ?? selectedLanguage}
            </span>
          </span>
          {published?.version != null ? (
            <span className="text-[color:var(--aipify-text-secondary)]">
              {labels.sellerCommissionTermsVersionLabel.replace(
                "{version}",
                String(published.version),
              )}
              {published.effectiveAt
                ? ` · ${labels.sellerCommissionTermsEffectiveLabel.replace("{date}", published.effectiveAt)}`
                : ""}
            </span>
          ) : null}
          {readiness?.blocksRecruitment ? (
            <span className="text-[color:var(--aipify-text-secondary)]">
              {labels.sellerCommissionTermsRecruitmentBlocked}
            </span>
          ) : (
            <span className="text-[color:var(--aipify-text-secondary)]">
              {labels.sellerCommissionTermsRecruitmentReady}
            </span>
          )}
        </div>

        {!writesActivated ? (
          <SettingsGatedCallout
            title={labels.sellerCommissionTermsActivationTitle}
            body={labels.sellerCommissionTermsActivationBody}
            statusLabel={labels.settingsBadgeNotActivated}
          />
        ) : null}

        <p className="mb-4 text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.sellerCommissionTermsFinancialSeparation}{" "}
          <Link
            href="/app/sales-partner/sales?tab=products"
            className="font-medium text-[#6366F1] underline-offset-2 hover:underline"
          >
            {labels.sellerCommissionTermsProductsLink}
          </Link>
        </p>

        <div className="grid gap-4">
          <label className="block space-y-1">
            <span className="text-sm font-medium">{labels.sellerCommissionTermsDocTitle}</span>
            <input
              value={document.title}
              onChange={(e) => setDocument((prev) => ({ ...prev, title: e.target.value }))}
              className="mt-1 w-full min-h-11 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-2.5 text-sm"
              maxLength={200}
              disabled={loading}
            />
          </label>

          <ContentLanguageCombobox
            value={selectedLanguage}
            options={languageOptions}
            onChange={requestLanguageChange}
            label={labels.sellerCommissionTermsLanguage}
            searchLabel={labels.sellerCommissionTermsLanguageSearch}
            noMatchLabel={labels.sellerCommissionTermsLanguageNoMatch}
            listLabel={labels.sellerCommissionTermsLanguageList}
            disabled={loading || saving || publishing}
          />
          {contentLocalesSource === "bootstrap" ? (
            <p className="text-xs text-[color:var(--aipify-text-muted)]">
              {labels.sellerCommissionTermsLocaleFallbackNote}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={requestGenerateCompleteTerms}
              disabled={loading || saving || publishing || generating}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#7C3AED] px-3 text-sm font-medium text-white disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" aria-hidden />
              {generating
                ? labels.sellerCommissionTermsGenerateCompleteBusy
                : labels.sellerCommissionTermsGenerateComplete}
            </button>
            <button
              type="button"
              onClick={applyStarterTemplate}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium"
            >
              {labels.sellerCommissionTermsUseStarter}
            </button>
            <button
              type="button"
              onClick={openKompisHelp}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium text-[#7C3AED]"
            >
              <Sparkles className="h-4 w-4" aria-hidden />
              {labels.sellerCommissionTermsKompisHelp}
            </button>
            <button
              type="button"
              onClick={() => setTranslateOpen((v) => !v)}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium"
            >
              <Languages className="h-4 w-4" aria-hidden />
              {labels.sellerCommissionTermsTranslateWithKompis}
            </button>
            <button
              type="button"
              onClick={() => setPreviewOpen((v) => !v)}
              className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium"
            >
              {previewOpen
                ? labels.sellerCommissionTermsHidePreview
                : labels.sellerCommissionTermsShowPreview}
            </button>
          </div>

          {translateOpen ? (
            <div className="space-y-3 rounded-xl border border-[color:var(--aipify-border)] bg-white p-4">
              <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                {labels.sellerCommissionTermsTranslateTitle}
              </p>
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.sellerCommissionTermsTranslateBody}
              </p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {missingTranslateTargets.map((row) => (
                  <li key={row.id}>
                    <label className="flex min-h-10 items-center gap-2 rounded-lg border border-[color:var(--aipify-border)] px-3 text-sm">
                      <input
                        type="checkbox"
                        checked={translateTargets.includes(row.id)}
                        onChange={() => toggleTranslateTarget(row.id)}
                      />
                      <span>{row.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-[color:var(--aipify-text-muted)]">
                {labels.sellerCommissionTermsTranslateCount.replace(
                  "{count}",
                  String(translateTargets.length),
                )}
              </p>
              {!translationGate.paidCallsAllowed ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                  {labels.sellerCommissionTermsTranslateGated}
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => void onTranslatePrepare()}
                className="inline-flex min-h-10 items-center rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 text-sm font-semibold text-white disabled:opacity-50"
                disabled={translateTargets.length === 0}
              >
                {labels.sellerCommissionTermsTranslatePrepare}
              </button>
            </div>
          ) : null}

          <AipifyRichTextEditor
            valueHtml={document.bodyHtml}
            onChange={(bodyHtml) => setDocument((prev) => ({ ...prev, bodyHtml }))}
            labels={{
              toolbarAria: labels.sellerCommissionTermsToolbarAria,
              bold: labels.sellerCommissionTermsBold,
              italic: labels.sellerCommissionTermsItalic,
              underline: labels.sellerCommissionTermsUnderline,
              heading: labels.sellerCommissionTermsHeading,
              bulletList: labels.sellerCommissionTermsBulletList,
              numberedList: labels.sellerCommissionTermsNumberedList,
              alignLeft: labels.sellerCommissionTermsAlignLeft,
              alignCenter: labels.sellerCommissionTermsAlignCenter,
              alignRight: labels.sellerCommissionTermsAlignRight,
              link: labels.sellerCommissionTermsLink,
              linkPrompt: labels.sellerCommissionTermsLinkPrompt,
              undo: labels.sellerCommissionTermsUndo,
              redo: labels.sellerCommissionTermsRedo,
            }}
          />
        </div>

        {previewOpen ? (
          <div className="mt-6 space-y-2">
            <h3 className="text-sm font-semibold">
              {labels.sellerCommissionTermsDraftPreviewTitle}
            </h3>
            <p className="text-xs text-[color:var(--aipify-text-secondary)]">
              {labels.sellerCommissionTermsDraftPreviewNote}
            </p>
            <SellerCommissionTermsDocumentCard
              document={previewDoc}
              labels={{
                versionLabel: labels.sellerCommissionTermsVersionLabel,
                effectiveLabel: labels.sellerCommissionTermsEffectiveLabel,
                companyFallback: labels.sellerCommissionTermsCompanyFallback,
                openFullDocument: labels.sellerCommissionTermsOpenDocument,
                closeDocument: labels.sellerCommissionTermsCloseDocument,
              }}
            />
          </div>
        ) : null}

        {notice ? (
          <p className="mt-4 text-sm text-[color:var(--aipify-text-secondary)]" role="status">
            {notice}
          </p>
        ) : null}
        {clarifications.length > 0 ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[color:var(--aipify-text-secondary)]">
            {clarifications.map((row) => (
              <li key={row.key}>
                {row.question}
                {PRODUCTS_CLARIFICATION_KEYS.has(row.key) ? (
                  <>
                    {" "}
                    <Link
                      href="/app/sales-partner/sales?tab=products"
                      className="font-medium text-[#6366F1] underline-offset-2 hover:underline"
                    >
                      {labels.sellerCommissionTermsProductsLink}
                    </Link>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}

        <SettingsActionFooter note={notice ?? undefined}>
          <button
            type="button"
            disabled={saving || publishing || loading || !writesActivated}
            onClick={() => void onSaveDraft()}
            className="inline-flex min-h-9 items-center justify-center rounded-[10px] border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)] disabled:opacity-50"
            title={!writesActivated ? labels.sellerCommissionTermsSaveBlocked : undefined}
          >
            {saving ? labels.sellerCommissionTermsSaving : labels.sellerCommissionTermsSaveDraft}
          </button>
          <button
            type="button"
            disabled={saving || publishing || loading || !writesActivated}
            onClick={() => void onPublish()}
            className="inline-flex min-h-9 items-center justify-center rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white shadow-sm disabled:opacity-50"
            title={!writesActivated ? labels.sellerCommissionTermsPublishBlocked : undefined}
          >
            {publishing
              ? labels.sellerCommissionTermsPublishing
              : labels.sellerCommissionTermsPublish}
          </button>
        </SettingsActionFooter>
      </SettingsSectionCard>

      {published ? (
        <SettingsSectionCard
          title={labels.sellerCommissionTermsPublishedTitle}
          description={labels.sellerCommissionTermsPublishedBody}
          icon={FileText}
        >
          <SellerCommissionTermsDocumentCard
            document={published}
            labels={{
              versionLabel: labels.sellerCommissionTermsVersionLabel,
              effectiveLabel: labels.sellerCommissionTermsEffectiveLabel,
              companyFallback: labels.sellerCommissionTermsCompanyFallback,
              openFullDocument: labels.sellerCommissionTermsOpenDocument,
              closeDocument: labels.sellerCommissionTermsCloseDocument,
            }}
          />
        </SettingsSectionCard>
      ) : null}

      <SalesPartnerConfirmDialog
        open={pendingConfirm != null}
        title={labels.confirmAction}
        body={pendingConfirm?.body ?? ""}
        confirmLabel={labels.confirmAction}
        cancelLabel={labels.cancel}
        busy={generating || publishing}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          const current = pendingConfirm;
          setPendingConfirm(null);
          if (!current) return;
          if (current.kind === "switch-language") {
            void loadLanguage(current.language);
            return;
          }
          if (current.kind === "starter") {
            applyStarterTemplateNow();
            return;
          }
          if (current.kind === "generate") {
            void generateCompleteTerms();
            return;
          }
          void publishConfirmed();
        }}
      />
    </div>
  );
}
