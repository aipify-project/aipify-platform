"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";
import type { RecruitmentLandingDraft } from "@/lib/sales-partner-commercial-product/recruitment-landing";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = { labels: SalesPartnerCommercialLabels };

export function SalesPartnerRecruitmentOverviewCard({ labels }: Props) {
  const [landing, setLanding] = useState<RecruitmentLandingDraft | null>(null);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/app/sales-partner/recruitment", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          landing?: RecruitmentLandingDraft;
        } | null;
        if (!cancelled && data?.landing) setLanding(data.landing);
      } catch {
        if (!cancelled) setLanding(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const editorHref = `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/settings?tab=recruitment`;
  const isPublished = landing?.status === "published";
  const publicUrl =
    isPublished && landing?.publicPath
      ? landing.publicPath.startsWith("http")
        ? landing.publicPath
        : typeof window !== "undefined"
          ? `${window.location.origin}${landing.publicPath}`
          : landing.publicPath
      : null;

  const copyLink = useCallback(async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopyNotice(labels.recruitmentLinkCopied);
    } catch {
      setCopyNotice(labels.retry);
    }
  }, [publicUrl, labels.recruitmentLinkCopied, labels.retry]);

  const shareLink = useCallback(async () => {
    if (!publicUrl) return;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: landing?.programDisplayName || labels.recruitmentTitle,
          url: publicUrl,
        });
        return;
      } catch {
        /* fall through to copy */
      }
    }
    await copyLink();
  }, [publicUrl, landing?.programDisplayName, labels.recruitmentTitle, copyLink]);

  return (
    <section className={`${AppLayoutClasses.card} space-y-3`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <h2 className="font-semibold">{labels.recruitmentCardTitle}</h2>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {isPublished
              ? labels.recruitmentCardPublishedBody
              : labels.recruitmentCardDraftBody}
          </p>
        </div>
        <AipifyStatusBadge
          kind={isPublished ? "completed" : "waiting"}
          label={
            isPublished
              ? labels.recruitmentStatusPublished
              : labels.recruitmentStatusDraft
          }
        />
      </div>

      {isPublished && publicUrl ? (
        <>
          <p className="break-all rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/40 px-3 py-2 text-sm">
            {publicUrl}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copyLink()}
              className="inline-flex min-h-10 items-center rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {labels.recruitmentCopyLink}
            </button>
            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {labels.recruitmentOpenPage}
            </a>
            <button
              type="button"
              onClick={() => void shareLink()}
              className="inline-flex min-h-10 items-center rounded-[10px] border-2 border-[#16954B] bg-white px-3 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {labels.recruitmentShare}
            </button>
            <Link
              href={editorHref}
              className="inline-flex min-h-10 items-center rounded-[10px] bg-[var(--app-primary)] px-3 text-sm font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {labels.recruitmentEdit}
            </Link>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Link
            href={editorHref}
            className="inline-flex min-h-10 items-center rounded-[10px] bg-[var(--app-primary)] px-3 text-sm font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            {labels.overviewSetupRecruitment}
          </Link>
          <Link
            href={editorHref}
            className="inline-flex min-h-10 items-center rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            {labels.recruitmentEdit}
          </Link>
        </div>
      )}

      {copyNotice ? (
        <p className="text-xs text-[color:var(--aipify-text-muted)]" role="status">
          {copyNotice}
        </p>
      ) : null}
    </section>
  );
}
