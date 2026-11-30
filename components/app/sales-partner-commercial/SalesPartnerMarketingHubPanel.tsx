"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { SharedMarketingBannerLibraryPanel } from "@/components/shared-marketing/SharedMarketingBannerLibraryPanel";

type MarketingSubTab = "links" | "banners" | "materials" | "learning";

type Props = {
  labels: SalesPartnerCommercialLabels;
  licenseActive: boolean;
};

/**
 * Marketing tab — Sales links · Banners · Materials · Learning.
 */
export function SalesPartnerMarketingHubPanel({ labels, licenseActive }: Props) {
  const params = useSearchParams();
  const tab = useMemo((): MarketingSubTab => {
    const raw = params.get("tab");
    if (raw === "banners" || raw === "materials" || raw === "learning") return raw;
    return "links";
  }, [params]);

  const [loading, setLoading] = useState(false);
  const [linkCount, setLinkCount] = useState<number | null>(null);
  const [materialCount, setMaterialCount] = useState<number | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!licenseActive) return;
    if (tab === "banners") return;
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    (async () => {
      try {
        if (tab === "links") {
          const res = await fetch("/api/app/sales-partner/sales-links", {
            credentials: "same-origin",
            cache: "no-store",
          });
          const data = (await res.json().catch(() => null)) as { links?: unknown[] } | null;
          if (!cancelled) setLinkCount(Array.isArray(data?.links) ? data.links.length : 0);
        } else if (tab === "materials") {
          const res = await fetch("/api/app/sales-partner/materials", {
            credentials: "same-origin",
            cache: "no-store",
          });
          const data = (await res.json().catch(() => null)) as { materials?: unknown[] } | null;
          if (!cancelled) {
            setMaterialCount(Array.isArray(data?.materials) ? data.materials.length : 0);
          }
        }
      } catch {
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [licenseActive, tab]);

  const tiles: Array<{ id: MarketingSubTab; label: string; href: string }> = [
    { id: "links", label: labels.marketingTabLinks, href: "/app/sales-partner/marketing?tab=links" },
    {
      id: "banners",
      label: labels.marketingTabBanners,
      href: "/app/sales-partner/marketing?tab=banners",
    },
    {
      id: "materials",
      label: labels.marketingTabMaterials,
      href: "/app/sales-partner/marketing?tab=materials",
    },
    {
      id: "learning",
      label: labels.marketingTabLearning,
      href: "/app/sales-partner/marketing?tab=learning",
    },
  ];

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{labels.marketingTitle}</h1>
        <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.marketingSubtitle}
        </p>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label={labels.marketingTitle}>
        {tiles.map((t) => {
          const selected = t.id === tab;
          return (
            <Link
              key={t.id}
              href={t.href}
              className={`rounded-xl px-3 py-2 text-sm font-medium ${
                selected
                  ? "border-2 border-emerald-500 bg-white"
                  : "border border-[color:var(--aipify-border)] bg-white"
              }`}
              aria-current={selected ? "page" : undefined}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {!licenseActive ? (
        <p className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3 text-sm">
          {labels.licenseUnavailable}
        </p>
      ) : tab === "banners" ? (
        <SharedMarketingBannerLibraryPanel
          programKind="tenant_commercial"
          labels={{
            title: labels.marketingBannerLibraryTitle,
            subtitle: labels.marketingBannerLibrarySubtitle,
            channelsTitle: labels.marketingBannerChannelsTitle,
            formatsTitle: labels.marketingBannerFormatsTitle,
            uploadTitle: labels.marketingBannerUploadTitle,
            uploadHint: labels.marketingBannerUploadHint,
            createPackage: labels.marketingBannerCreatePackage,
            writesBlocked: labels.marketingBannerWritesBlocked,
            formatReadyNote: labels.marketingBannerFormatReadyNote,
            emptyCampaigns: labels.marketingBannerEmptyCampaigns,
            programKindLabel: labels.marketingBannerProgramKind,
            programTenant: labels.marketingBannerProgramTenant,
            programGrowth: labels.marketingBannerProgramGrowth,
            programAipify: labels.marketingBannerProgramAipify,
            noticeCorePending: labels.marketingBannerNoticeCorePending,
            noticeWriterClosed: labels.marketingBannerNoticeWriterClosed,
            noticeStorageClosed: labels.marketingBannerNoticeStorageClosed,
            noticePublishClosed: labels.marketingBannerNoticePublishClosed,
            noticeEmptyVerified: labels.marketingBannerNoticeEmptyVerified,
            noticeUnavailable: labels.marketingBannerNoticeUnavailable,
            dimensionMismatch: labels.marketingBannerDimensionMismatch,
            dimensionOk: labels.marketingBannerDimensionOk,
            campaignsTitle: labels.marketingBannerCampaignsTitle,
            statusDraft: labels.marketingBannerStatusDraft,
            statusPublished: labels.marketingBannerStatusPublished,
            statusWithdrawn: labels.marketingBannerStatusWithdrawn,
            shelf: {
              title: labels.marketingBannerShelfTitle,
              subtitle: labels.marketingBannerShelfSubtitle,
              emptyTitle: labels.marketingBannerShelfEmptyTitle,
              emptyBody: labels.marketingBannerShelfEmptyBody,
              download: labels.marketingBannerShelfDownload,
              copyText: labels.marketingBannerShelfCopyText,
              copyLink: labels.marketingBannerShelfCopyLink,
              share: labels.marketingBannerShelfShare,
              channelReady: labels.marketingBannerShelfChannelReady,
              channelPending: labels.marketingBannerShelfChannelPending,
              personalLinkMissing: labels.marketingBannerShelfPersonalLinkMissing,
              copied: labels.marketingBannerShelfCopied,
              shareUnavailable: labels.marketingBannerShelfShareUnavailable,
            },
          }}
        />
      ) : (
        <section className={`${AppLayoutClasses.card} space-y-3`}>
          {loading ? (
            <div className="flex min-h-[80px] items-center justify-center">
              <AipifyLoader centered />
            </div>
          ) : null}
          {loadError ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.retry}</p>
          ) : null}
          {tab === "links" ? (
            <>
              <h2 className="font-semibold">{labels.marketingLinksTitle}</h2>
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.marketingLinksBody}
              </p>
              {!loading && linkCount === 0 ? (
                <div className="space-y-3 rounded-xl border border-dashed border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/30 px-4 py-4">
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                    {labels.marketingLinksEmpty}
                  </p>
                  <Link
                    href="/app/sales-partner/sellers?tab=applications"
                    className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-3 text-sm font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                  >
                    {labels.marketingInviteSellersCta}
                  </Link>
                </div>
              ) : null}
            </>
          ) : null}
          {tab === "materials" ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-2">
                  <h2 className="font-semibold">{labels.marketingMaterialsTitle}</h2>
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                    {labels.marketingMaterialsBody}
                  </p>
                </div>
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center gap-2 rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-2 text-sm font-semibold text-white opacity-50"
                  title={labels.marketingMaterialsUploadBlocked}
                >
                  {labels.marketingMaterialsUploadCta}
                </button>
              </div>
              {!loading && materialCount === 0 ? (
                <div className="space-y-2 rounded-xl border border-dashed border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/30 px-4 py-4">
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                    {labels.marketingMaterialsEmpty}
                  </p>
                  <p className="text-sm text-[color:var(--aipify-text-muted)]">
                    {labels.marketingMaterialsUploadBlocked}
                  </p>
                </div>
              ) : null}
              <p className="text-xs text-[color:var(--aipify-text-muted)]">
                {labels.marketingMaterialsIsolated}
              </p>
            </>
          ) : null}
          {tab === "learning" ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-2">
                  <h2 className="font-semibold">{labels.marketingLearningTitle}</h2>
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                    {labels.marketingLearningBody}
                  </p>
                </div>
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center gap-2 rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-2 text-sm font-semibold text-white opacity-50"
                  title={labels.marketingLearningCreateBlocked}
                >
                  {labels.marketingLearningTitle}
                </button>
              </div>
              <div className="space-y-2 rounded-xl border border-dashed border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/30 px-4 py-4">
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.marketingLearningEmpty}
                </p>
                <p className="text-sm text-[color:var(--aipify-text-muted)]">
                  {labels.marketingLearningCreateBlocked}
                </p>
                <p className="text-xs text-[color:var(--aipify-text-muted)]">
                  {labels.marketingLearningNoExam}
                </p>
              </div>
            </>
          ) : null}
        </section>
      )}

      <ProductOfAipifyFooter module="sales_partner" contentKey="marketing_hub" />
    </div>
  );
}
