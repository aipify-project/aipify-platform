"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FileText, Sparkles } from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AipifyRichTextEditor } from "@/components/shared/rich-text/AipifyRichTextEditor";
import {
  SettingsActionFooter,
  SettingsGatedCallout,
  SettingsSectionCard,
} from "@/components/app/sales-partner-commercial/settings/SalesPartnerSettingsChrome";
import { SellerCommissionTermsDocumentCard } from "@/components/app/sales-partner-commercial/SellerCommissionTermsDocumentCard";
import { listCustomerActiveGlobalLocales } from "@/lib/global-language-center/locale-registry";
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
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";

type Props = { labels: SalesPartnerCommercialLabels; locale?: string };

/**
 * Company-owned seller & commission terms administration.
 * Replaces the general numeric commission settings surface.
 * Product rates remain under Sales → Products & commission.
 */
export function SalesPartnerSellerCommissionTermsAdminPanel({
  labels,
  locale = "en",
}: Props) {
  const [document, setDocument] = useState<SellerCommissionTermsDocument>(
    emptySellerCommissionTermsDocument(locale),
  );
  const [published, setPublished] = useState<SellerCommissionTermsDocument | null>(null);
  const [readiness, setReadiness] = useState<SellerCommissionTermsReadiness | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [writesActivated, setWritesActivated] = useState(
    SELLER_COMMISSION_TERMS_WRITES_ACTIVATED,
  );

  const languageOptions = useMemo(
    () =>
      listCustomerActiveGlobalLocales().map((row) => ({
        id: row.id,
        label: row.nativeName || row.displayName || row.id,
      })),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/app/sales-partner/seller-commission-terms?language=${encodeURIComponent(locale)}`,
          { credentials: "same-origin", cache: "no-store" },
        );
        const data = (await res.json().catch(() => null)) as {
          draft?: unknown;
          published?: unknown;
          readiness?: SellerCommissionTermsReadiness;
          writesActivated?: boolean;
        } | null;
        if (cancelled) return;
        if (typeof data?.writesActivated === "boolean") {
          setWritesActivated(data.writesActivated);
        }
        const draft = parseSellerCommissionTermsDocument(data?.draft);
        const pub = parseSellerCommissionTermsDocument(data?.published);
        if (draft) setDocument(draft);
        else setDocument(emptySellerCommissionTermsDocument(locale));
        setPublished(pub);
        setReadiness(
          data?.readiness ??
            evaluateSellerCommissionTermsReadiness(pub, { coreAvailable: true }),
        );
      } catch {
        if (!cancelled) setNotice(labels.retry);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [labels.retry, locale]);

  function applyStarterTemplate() {
    setDocument((prev) => ({
      ...prev,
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

  async function onSaveDraft() {
    const normalized = normalizeSellerCommissionTermsDraft({
      title: document.title,
      bodyHtml: document.bodyHtml,
      language: document.language,
    });
    if (!normalized.ok) {
      setNotice(labels.sellerCommissionTermsInvalid);
      return;
    }
    setSaving(true);
    setNotice(null);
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
        if (draft) setDocument(draft);
        setNotice(labels.sellerCommissionTermsDraftSaved);
      } else {
        setNotice(labels.sellerCommissionTermsSaveBlocked);
      }
    } finally {
      setSaving(false);
    }
  }

  async function onPublish() {
    const normalized = normalizeSellerCommissionTermsDraft({
      title: document.title,
      bodyHtml: document.bodyHtml,
      language: document.language,
    });
    if (!normalized.ok) {
      setNotice(labels.sellerCommissionTermsInvalid);
      return;
    }
    setPublishing(true);
    setNotice(null);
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
        if (draft) setDocument(draft);
        setPublished(pub);
        setReadiness(
          data.readiness ??
            evaluateSellerCommissionTermsReadiness(pub, { coreAvailable: true }),
        );
        setNotice(labels.sellerCommissionTermsPublished);
      } else {
        setNotice(labels.sellerCommissionTermsPublishBlocked);
      }
    } finally {
      setPublishing(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[160px] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  const statusKind =
    published?.status === "published"
      ? ("completed" as const)
      : document.bodyHtml.trim()
        ? ("waiting" as const)
        : ("needs_attention" as const);
  const statusLabel =
    published?.status === "published"
      ? labels.sellerCommissionTermsStatusPublished
      : document.bodyHtml.trim()
        ? labels.sellerCommissionTermsStatusDraft
        : labels.sellerCommissionTermsStatusMissing;

  const previewDoc: SellerCommissionTermsDocument = {
    ...document,
    status: "published",
    version: document.version ?? 1,
    companyDisplayName: document.companyDisplayName ?? labels.sellerCommissionTermsCompanyFallback,
    effectiveAt: document.effectiveAt ?? new Date().toISOString(),
  };

  return (
    <div className="space-y-6">
      <SettingsSectionCard
        title={labels.sellerCommissionTermsTitle}
        description={labels.sellerCommissionTermsSubtitle}
        icon={FileText}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <AipifyStatusBadge kind={statusKind} label={statusLabel} />
          {readiness?.blocksRecruitment ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.sellerCommissionTermsRecruitmentBlocked}
            </p>
          ) : (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.sellerCommissionTermsRecruitmentReady}
            </p>
          )}
        </div>

        {!writesActivated ? (
          <SettingsGatedCallout
            title={labels.settingsBadgeRequiresActivation}
            body={labels.sellerCommissionTermsSaveBlocked}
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
            />
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-medium">{labels.sellerCommissionTermsLanguage}</span>
            <select
              value={document.language}
              onChange={(e) =>
                setDocument((prev) => ({ ...prev, language: e.target.value.toLowerCase() }))
              }
              className="mt-1 w-full min-h-11 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-2.5 text-sm"
            >
              {languageOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={applyStarterTemplate}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium"
            >
              {labels.sellerCommissionTermsUseStarter}
            </button>
            <a
              href={FOUNDATION_NAV_BINDINGS.kompisOperatorPreserved}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium text-[#7C3AED]"
            >
              <Sparkles className="h-4 w-4" aria-hidden />
              {labels.sellerCommissionTermsKompisHelp}
            </a>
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
            <h3 className="text-sm font-semibold">{labels.sellerCommissionTermsPreviewTitle}</h3>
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
          <p className="mt-4 text-sm text-[color:var(--aipify-text-secondary)]">{notice}</p>
        ) : null}

        <SettingsActionFooter note={notice ?? undefined}>
          <button
            type="button"
            disabled={saving || publishing}
            onClick={() => void onSaveDraft()}
            className="inline-flex min-h-9 items-center justify-center rounded-[10px] border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)] disabled:opacity-50"
          >
            {labels.sellerCommissionTermsSaveDraft}
          </button>
          <button
            type="button"
            disabled={saving || publishing || !writesActivated}
            onClick={() => void onPublish()}
            className="inline-flex min-h-9 items-center justify-center rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white shadow-sm disabled:opacity-50"
            title={!writesActivated ? labels.sellerCommissionTermsPublishBlocked : undefined}
          >
            {labels.sellerCommissionTermsPublish}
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
    </div>
  );
}
