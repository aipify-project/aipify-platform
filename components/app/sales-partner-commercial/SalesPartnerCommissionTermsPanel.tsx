"use client";

/**
 * Company seller & commission terms administration mount.
 * Agent 1: Core persistence / gates. Agent 7: rich-text editor, preview, Kompis assist.
 * Product-level rates stay under Sales → Products & commission — not edited here.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Scale } from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import {
  SettingsActionFooter,
  SettingsGatedCallout,
  SettingsSectionCard,
} from "@/components/app/sales-partner-commercial/settings/SalesPartnerSettingsChrome";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { SELLER_COMMISSION_TERMS_STARTER_SECTION_KEYS } from "@/lib/sales-partner-commercial-product/seller-commission-terms";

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
  } | null;
  published?: {
    title?: string;
    versionNumber?: number;
    publishedAt?: string | null;
  } | null;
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
  const [title, setTitle] = useState(labels.commissionTermsDefaultTitle);
  const [bodyHtml, setBodyHtml] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  async function reload() {
    const res = await fetch("/api/app/sales-partner/commission-terms", {
      credentials: "same-origin",
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as WorkspaceResponse | null;
    setWritesActivated(data?.writesActivated === true);
    setPublicationStatus(
      typeof data?.publicationStatus === "string" ? data.publicationStatus : "missing",
    );
    setRecruitmentReady(data?.recruitmentGate?.ok === true);
    setPublishedVersion(
      typeof data?.published?.versionNumber === "number" ? data.published.versionNumber : null,
    );
    if (data?.draft?.title) setTitle(data.draft.title);
    else if (data?.published?.title) setTitle(data.published.title);
    if (typeof data?.draft?.bodyHtmlSanitized === "string" && data.draft.bodyHtmlSanitized) {
      setBodyHtml(data.draft.bodyHtmlSanitized);
    } else if (!bodyHtml) {
      setBodyHtml("");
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
          locale,
          bodyHtml,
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
          />
        </label>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium"
            onClick={() => setBodyHtml(starterTemplateHtml(labels))}
          >
            {labels.commissionTermsInsertStarter}
          </button>
          <span className="self-center text-xs text-[color:var(--aipify-text-muted)]">
            {labels.commissionTermsEditorHint}
          </span>
        </div>

        {/* Agent 7 replaces this control with the shared rich-text editor. */}
        <label className="mt-3 block space-y-1.5">
          <span className="text-sm font-medium text-[color:var(--aipify-text-primary)]">
            {labels.commissionTermsBodyField}
          </span>
          <textarea
            value={bodyHtml}
            onChange={(e) => setBodyHtml(e.target.value)}
            rows={16}
            className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 font-mono text-xs leading-relaxed"
            spellCheck={false}
          />
        </label>

        {notice ? (
          <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]" role="status">
            {notice}
          </p>
        ) : null}

        <SettingsActionFooter note={labels.commissionTermsPublishNote}>
          <button
            type="button"
            onClick={onSaveDraft}
            disabled={saving || publishing}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[color:var(--aipify-border)] px-4 text-sm font-medium"
          >
            {saving ? labels.commissionTermsSaving : labels.commissionTermsSaveDraft}
          </button>
          <button
            type="button"
            onClick={onPublish}
            disabled={saving || publishing}
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[color:var(--aipify-brand)] px-4 text-sm font-medium text-white"
          >
            {publishing ? labels.commissionTermsPublishing : labels.commissionTermsPublish}
          </button>
        </SettingsActionFooter>
      </SettingsSectionCard>

      <SettingsSectionCard
        title={labels.commissionTermsPreviewTitle}
        description={labels.commissionTermsPreviewSubtitle}
        icon={Scale}
      >
        <article
          className="prose prose-sm max-w-none rounded-xl border border-[color:var(--aipify-border)] bg-white p-4 text-[color:var(--aipify-text-primary)]"
          dangerouslySetInnerHTML={{ __html: bodyHtml }}
        />
      </SettingsSectionCard>
    </div>
  );
}
