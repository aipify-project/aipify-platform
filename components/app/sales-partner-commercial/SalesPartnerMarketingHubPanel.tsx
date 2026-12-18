"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Link2, Image, FolderOpen, GraduationCap, Megaphone } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { SharedMarketingBannerLibraryPanel } from "@/components/shared-marketing/SharedMarketingBannerLibraryPanel";
import { SalesPartnerMaterialsLibraryPanel } from "@/components/app/sales-partner-commercial/SalesPartnerMaterialsLibraryPanel";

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
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!licenseActive) return;
    if (tab !== "links") return;
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    (async () => {
      try {
        const res = await fetch("/api/app/sales-partner/sales-links", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as { links?: unknown[] } | null;
        if (!cancelled) setLinkCount(Array.isArray(data?.links) ? data.links.length : 0);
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

  const tiles: Array<{
    id: MarketingSubTab;
    label: string;
    href: string;
    icon: typeof Link2;
  }> = [
    {
      id: "links",
      label: labels.marketingTabLinks,
      href: "/app/sales-partner/marketing?tab=links",
      icon: Link2,
    },
    {
      id: "banners",
      label: labels.marketingTabBanners,
      href: "/app/sales-partner/marketing?tab=banners",
      icon: Image,
    },
    {
      id: "materials",
      label: labels.marketingTabMaterials,
      href: "/app/sales-partner/marketing?tab=materials",
      icon: FolderOpen,
    },
    {
      id: "learning",
      label: labels.marketingTabLearning,
      href: "/app/sales-partner/marketing?tab=learning",
      icon: GraduationCap,
    },
  ];

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="rounded-xl border border-[#E0E3EB] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
            <Megaphone className="h-[18px] w-[18px]" aria-hidden />
          </span>
          <div className="min-w-0 space-y-1">
            <h1 className="text-2xl font-semibold text-[#172033]">{labels.marketingTitle}</h1>
            <p className="max-w-3xl text-sm text-[#64748B]">{labels.marketingSubtitle}</p>
          </div>
        </div>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label={labels.marketingTitle}>
        {tiles.map((t) => {
          const selected = t.id === tab;
          const Icon = t.icon;
          return (
            <Link
              key={t.id}
              href={t.href}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${
                selected
                  ? "border-2 border-[#16A34A] bg-white"
                  : "border border-[#E0E3EB] bg-white"
              }`}
              aria-current={selected ? "page" : undefined}
            >
              <Icon className="h-4 w-4 text-[#7950DF]" aria-hidden />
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
          }}
        />
      ) : tab === "materials" ? (
        <SalesPartnerMaterialsLibraryPanel
          labels={{
            title: labels.marketingMaterialsTitle,
            body: labels.marketingMaterialsBody,
            empty: labels.marketingMaterialsEmpty,
            isolated: labels.marketingMaterialsIsolated,
            uploadCta: labels.marketingMaterialsUploadCta,
            uploadBlocked: labels.marketingMaterialsUploadBlocked,
            preview: labels.marketingMaterialsPreview,
            download: labels.marketingMaterialsDownload,
            publish: labels.marketingMaterialsPublish,
            withdraw: labels.marketingMaterialsWithdraw,
            statusDraft: labels.marketingMaterialsStatusDraft,
            statusPublished: labels.marketingMaterialsStatusPublished,
            statusArchived: labels.marketingMaterialsStatusArchived,
            categoryLabel: labels.marketingMaterialsCategoryLabel,
            storagePending: labels.marketingMaterialsStoragePending,
            retry: labels.retry,
            categories: {
              product_image: labels.marketingMaterialsCategoryProductImage,
              campaign_image: labels.marketingMaterialsCategoryCampaignImage,
              sales_material: labels.marketingMaterialsCategorySalesMaterial,
              document_pdf: labels.marketingMaterialsCategoryDocumentPdf,
              presentation: labels.marketingMaterialsCategoryPresentation,
              other_allowed: labels.marketingMaterialsCategoryOther,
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
          {tab === "learning" ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-2">
                  <h2 className="font-semibold">{labels.marketingLearningTitle}</h2>
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                    {labels.marketingLearningBody}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/app/sales-partner/marketing?tab=materials"
                    className="inline-flex items-center gap-2 rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-2 text-sm font-semibold text-white"
                  >
                    {labels.marketingMaterialsUploadCta}
                  </Link>
                  <Link
                    href="/app/academy"
                    className="inline-flex items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium"
                  >
                    {labels.marketingLearningTitle}
                  </Link>
                </div>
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
