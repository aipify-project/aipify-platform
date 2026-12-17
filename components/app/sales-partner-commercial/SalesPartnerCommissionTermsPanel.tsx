"use client";

/**
 * Company seller & commission terms administration — single editor surface.
 * Agent 1: Core persistence / gates. Agent 7: AipifyRichTextEditor + preview reader.
 * Product-level rates stay under Sales → Products & commission — not edited here.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FileText, Scale, Sparkles } from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyRichTextEditor } from "@/components/shared/rich-text/AipifyRichTextEditor";
import {
  SettingsActionFooter,
  SettingsGatedCallout,
  SettingsSectionCard,
} from "@/components/app/sales-partner-commercial/settings/SalesPartnerSettingsChrome";
import { SellerCommissionTermsDocumentCard } from "@/components/app/sales-partner-commercial/SellerCommissionTermsDocumentCard";
import { listCustomerActiveGlobalLocales } from "@/lib/global-language-center/locale-registry";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { SELLER_COMMISSION_TERMS_STARTER_SECTION_KEYS } from "@/lib/sales-partner-commercial-product/seller-commission-terms-ui";
import { sanitizeSellerCommissionTermsHtml } from "@/lib/sales-partner-commercial-product/seller-commission-terms-sanitize";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";

type Props = { labels: SalesPartnerCommercialLabels; locale?: string };

type WorkspaceResponse = {
  ok?: boolean;
  writesActivated?: boolean;
  publicationStatus?: string;
  draft?: {
    title?: string;
    locale?: string;
    bodyHtmlSanitized?: string;
    versionNumber?: number;
    publishedAt?: string | null;
    effectiveAt?: string | null;
  } | null;
  published?: {
    title?: string;
    locale?: string;
    bodyHtmlSanitized?: string;
    versionNumber?: number;
    publishedAt?: string | null;
    effectiveAt?: string | null;
    companyDisplayName?: string;
  } | null;
  history?: Array<{
    versionId?: string;
    versionNumber?: number;
    locale?: string;
    publishedAt?: string | null;
    title?: string;
  }>;
  recruitmentGate?: { ok?: boolean; reason?: string };
  notice?: string;
};

function starterTemplateHtml(labels: SalesPartnerCommercialLabels): string {
  const sections = SELLER_COMMISSION_TERMS_STARTER_SECTION_KEYS.map((key) => {
    const title = labels.commissionTermsStarterSections[key];
    return `<h2>${title}</h2><p></p>`;
  });
  return sections.join("\n");
}

export function SalesPartnerCommissionTermsPanel({ labels, locale = "en" }: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [writesActivated, setWritesActivated] = useState(false);
  const [publicationStatus, setPublicationStatus] = useState("missing");
  const [recruitmentReady, setRecruitmentReady] = useState(false);
  const [publishedVersion, setPublishedVersion] = useState<number | null>(null);
  const [published, setPublished] = useState<WorkspaceResponse["published"]>(null);
  const [history, setHistory] = useState<NonNullable<WorkspaceResponse["history"]>>([]);
  const [title, setTitle] = useState(labels.commissionTermsDefaultTitle);
  const [bodyHtml, setBodyHtml] = useState("");
  const [draftLocale, setDraftLocale] = useState(locale);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const languageOptions = useMemo(
    () =>
      listCustomerActiveGlobalLocales().map((row) => ({
        id: row.id,
        label: row.nativeName || row.displayName || row.id,
      })),
    [],
  );

  async function reload() {
    const res = await fetch(
      `/api/app/sales-partner/commission-terms?language=${encodeURIComponent(draftLocale || locale)}`,
      { credentials: "same-origin", cache: "no-store" },
    );
    const data = (await res.json().catch(() => null)) as WorkspaceResponse | null;
    setWritesActivated(data?.writesActivated === true);
    setPublicationStatus(
      typeof data?.publicationStatus === "string" ? data.publicationStatus : "missing",
    );
    setRecruitmentReady(data?.recruitmentGate?.ok === true);
    setPublished(data?.published ?? null);
    setPublishedVersion(
      typeof data?.published?.versionNumber === "number" ? data.published.versionNumber : null,
    );
    setHistory(Array.isArray(data?.history) ? data.history : []);
    if (data?.draft?.title) setTitle(data.draft.title);
    else if (data?.published?.title) setTitle(data.published.title);
    if (typeof data?.draft?.locale === "string" && data.draft.locale) {
      setDraftLocale(data.draft.locale);
    } else if (typeof data?.published?.locale === "string" && data.published.locale) {
      setDraftLocale(data.published.locale);
    }
    if (typeof data?.draft?.bodyHtmlSanitized === "string" && data.draft.bodyHtmlSanitized) {
      setBodyHtml(data.draft.bodyHtmlSanitized);
    } else if (
      typeof data?.published?.bodyHtmlSanitized === "string" &&
      data.published.bodyHtmlSanitized
    ) {
      setBodyHtml(data.published.bodyHtmlSanitized);
    }
    if (data?.notice === "seller_commission_terms_writer_not_activated") {
      setNotice(labels.commissionTermsSaveBlocked);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await reload();
      } catch {
        if (!cancelled) setNotice(labels.retry);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Initial load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSaveDraft() {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/app/sales-partner/commission-terms", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_draft",
          title,
          locale: draftLocale || locale,
          bodyHtml: sanitizeSellerCommissionTermsHtml(bodyHtml),
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        persisted?: boolean;
        notice?: string;
        issues?: string[];
      } | null;
      if (!data?.ok || !data.persisted) {
        setNotice(
          data?.notice === "seller_commission_terms_writer_not_activated"
            ? labels.commissionTermsSaveBlocked
            : labels.commissionTermsInvalid,
        );
        return;
      }
      setNotice(labels.commissionTermsDraftSaved);
      await reload();
    } catch {
      setNotice(labels.retry);
    } finally {
      setSaving(false);
    }
  }

  async function onPublish() {
    setPublishing(true);
    setNotice(null);
    try {
      const res = await fetch("/api/app/sales-partner/commission-terms", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish",
          confirmation: true,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        persisted?: boolean;
        notice?: string;
        reason?: string;
      } | null;
      if (!data?.ok || !data.persisted) {
        setNotice(
          data?.notice === "seller_commission_terms_writer_not_activated"
            ? labels.commissionTermsSaveBlocked
            : labels.commissionTermsPublishBlocked,
        );
        return;
      }
      setNotice(labels.commissionTermsPublished);
      await reload();
    } catch {
      setNotice(labels.retry);
    } finally {
      setPublishing(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <AipifyLoader centered />
        <span className="sr-only">{labels.commissionTermsTitle}</span>
      </div>
    );
  }

  const previewDoc = {
    title: title.trim() || labels.commissionTermsDefaultTitle,
    bodyHtmlSanitized: sanitizeSellerCommissionTermsHtml(bodyHtml),
    versionNumber: publishedVersion,
    effectiveAt: published?.effectiveAt ?? published?.publishedAt ?? null,
    companyDisplayName: published?.companyDisplayName ?? null,
  };

  return (
    <div className="space-y-4">
      <SettingsSectionCard
        title={labels.commissionTermsTitle}
        description={labels.commissionTermsSubtitle}
        icon={FileText}
      >
        <p className="text-sm text-[color:var(--aipify-text-muted)]">
          {labels.commissionTermsFinancialSeparationNote}
        </p>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-muted)]">
          <Link
            href="/app/sales-partner/sales?tab=products"
            className="font-medium text-[color:var(--aipify-brand)] underline-offset-2 hover:underline"
          >
            {labels.commissionTermsProductRatesLink}
          </Link>
        </p>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-[color:var(--aipify-border)] px-3 py-1">
            {labels.commissionTermsStatusLabel}:{" "}
            {publicationStatus === "published"
              ? labels.commissionTermsStatusPublished
              : publicationStatus === "draft"
                ? labels.commissionTermsStatusDraft
                : labels.commissionTermsStatusMissing}
          </span>
          {publishedVersion != null ? (
            <span className="rounded-full border border-[color:var(--aipify-border)] px-3 py-1">
              {labels.commissionTermsVersionLabel.replace(
                "{version}",
                String(publishedVersion),
              )}
            </span>
          ) : null}
          <span className="rounded-full border border-[color:var(--aipify-border)] px-3 py-1">
            {recruitmentReady
              ? labels.commissionTermsRecruitmentReady
              : labels.commissionTermsRecruitmentBlocked}
          </span>
        </div>

        {!writesActivated ? (
          <div className="mt-4">
            <SettingsGatedCallout
              title={labels.commissionTermsTitle}
              body={labels.commissionTermsSaveBlocked}
              statusLabel={labels.commissionTermsStatusMissing}
            />
          </div>
        ) : null}

        <label className="mt-4 block space-y-1.5">
          <span className="text-sm font-medium text-[color:var(--aipify-text-primary)]">
            {labels.commissionTermsTitleField}
          </span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
            maxLength={200}
            disabled={!writesActivated}
          />
        </label>

        <label className="mt-4 block space-y-1.5">
          <span className="text-sm font-medium text-[color:var(--aipify-text-primary)]">
            {labels.sellerCommissionTermsLanguage}
          </span>
          <select
            value={draftLocale}
            onChange={(e) => setDraftLocale(e.target.value)}
            className="w-full min-h-11 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-2.5 text-sm"
            disabled={!writesActivated}
          >
            {languageOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium"
            onClick={() => setBodyHtml(starterTemplateHtml(labels))}
            disabled={!writesActivated}
          >
            {labels.commissionTermsInsertStarter}
          </button>
          <a
            href={FOUNDATION_NAV_BINDINGS.kompisOperatorPreserved}
            className="inline-flex items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium text-[#7C3AED]"
          >
            <Sparkles className="h-4 w-4" aria-hidden />
            {labels.sellerCommissionTermsKompisHelp}
          </a>
          <button
            type="button"
            className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium"
            onClick={() => setPreviewOpen((v) => !v)}
          >
            {previewOpen
              ? labels.sellerCommissionTermsHidePreview
              : labels.sellerCommissionTermsShowPreview}
          </button>
          <span className="self-center text-xs text-[color:var(--aipify-text-muted)]">
            {labels.commissionTermsEditorHint}
          </span>
        </div>

        <div className="mt-3">
          <span className="mb-1.5 block text-sm font-medium text-[color:var(--aipify-text-primary)]">
            {labels.commissionTermsBodyField}
          </span>
          <AipifyRichTextEditor
            valueHtml={bodyHtml}
            onChange={setBodyHtml}
            disabled={!writesActivated || saving || publishing}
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

        {notice ? (
          <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]" role="status">
            {notice}
          </p>
        ) : null}

        <SettingsActionFooter note={labels.commissionTermsPublishNote}>
          <button
            type="button"
            onClick={() => void onSaveDraft()}
            disabled={saving || publishing || !writesActivated}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[color:var(--aipify-border)] px-4 text-sm font-medium disabled:opacity-50"
          >
            {saving ? labels.commissionTermsSaving : labels.commissionTermsSaveDraft}
          </button>
          <button
            type="button"
            onClick={() => void onPublish()}
            disabled={saving || publishing || !writesActivated}
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[color:var(--aipify-brand)] px-4 text-sm font-medium text-white disabled:opacity-50"
          >
            {publishing ? labels.commissionTermsPublishing : labels.commissionTermsPublish}
          </button>
        </SettingsActionFooter>
      </SettingsSectionCard>

      {previewOpen ? (
        <SettingsSectionCard
          title={labels.commissionTermsPreviewTitle}
          description={labels.commissionTermsPreviewSubtitle}
          icon={Scale}
        >
          <SellerCommissionTermsDocumentCard
            document={previewDoc}
            showFooter={false}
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

      {published?.bodyHtmlSanitized ? (
        <SettingsSectionCard
          title={labels.sellerCommissionTermsPublishedTitle}
          description={labels.sellerCommissionTermsPublishedBody}
          icon={FileText}
        >
          <SellerCommissionTermsDocumentCard
            document={{
              title: published.title ?? labels.commissionTermsDefaultTitle,
              bodyHtmlSanitized: published.bodyHtmlSanitized,
              versionNumber: published.versionNumber,
              effectiveAt: published.effectiveAt ?? published.publishedAt,
              companyDisplayName: published.companyDisplayName,
            }}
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

      {history.length > 0 ? (
        <SettingsSectionCard
          title={labels.sellerCommissionTermsViewerAccepted}
          description={labels.sellerCommissionTermsViewerSubtitle}
          icon={FileText}
        >
          <ul className="space-y-2 text-sm">
            {history.map((row) => (
              <li
                key={row.versionId ?? `${row.versionNumber}-${row.locale}`}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
              >
                <span className="font-medium">{row.title}</span>
                {row.versionNumber != null ? (
                  <span className="text-xs text-[color:var(--aipify-text-muted)]">
                    {labels.commissionTermsVersionLabel.replace(
                      "{version}",
                      String(row.versionNumber),
                    )}
                  </span>
                ) : null}
                {row.locale ? (
                  <span className="text-xs text-[color:var(--aipify-text-muted)]">
                    {row.locale}
                  </span>
                ) : null}
                {row.publishedAt ? (
                  <span className="text-xs text-[color:var(--aipify-text-muted)]">
                    {new Date(row.publishedAt).toLocaleDateString()}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </SettingsSectionCard>
      ) : null}
    </div>
  );
}
