"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Copy, ExternalLink, Image, FolderOpen, GraduationCap, Link2, Megaphone } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { SalesPartnerConfirmDialog } from "@/components/app/sales-partner-commercial/SalesPartnerConfirmDialog";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import type { MerchantSalesLinkListItem } from "@/lib/sales-partner-commercial-product/merchant-sales-links";
import { SharedMarketingBannerLibraryPanel } from "@/components/shared-marketing/SharedMarketingBannerLibraryPanel";
import { SalesPartnerMaterialsLibraryPanel } from "@/components/app/sales-partner-commercial/SalesPartnerMaterialsLibraryPanel";

type MarketingSubTab = "links" | "banners" | "materials" | "learning";

type Props = {
  labels: SalesPartnerCommercialLabels;
  licenseActive: boolean;
};

function asLinkRows(raw: unknown): MerchantSalesLinkListItem[] {
  if (!Array.isArray(raw)) return [];
  const out: MerchantSalesLinkListItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (typeof row.id !== "string" || typeof row.label !== "string") continue;
    out.push({
      id: row.id,
      label: row.label,
      destination_url: typeof row.destination_url === "string" ? row.destination_url : null,
      destination_path: typeof row.destination_path === "string" ? row.destination_path : null,
      status: typeof row.status === "string" ? row.status : "active",
      share_path: typeof row.share_path === "string" ? row.share_path : null,
      created_at: typeof row.created_at === "string" ? row.created_at : null,
    });
  }
  return out;
}

function statusLabel(status: string, labels: SalesPartnerCommercialLabels): string {
  if (status === "revoked") return labels.marketingLinksStatusRevoked;
  return labels.marketingLinksStatusActive;
}

function statusKind(status: string): "waiting" | "completed" | "information" {
  if (status === "revoked") return "information";
  return "completed";
}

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
  const [links, setLinks] = useState<MerchantSalesLinkListItem[]>([]);
  const [writesActivated, setWritesActivated] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [draftLabel, setDraftLabel] = useState("");
  const [draftUrl, setDraftUrl] = useState("");
  const [draftPath, setDraftPath] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);

  async function loadLinks() {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch("/api/app/sales-partner/sales-links", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        links?: unknown;
        writes_activated?: boolean;
      } | null;
      if (!res.ok || data?.ok !== true) {
        setLoadError(true);
        setLinks([]);
        return;
      }
      setLinks(asLinkRows(data.links));
      setWritesActivated(data.writes_activated === true);
    } catch {
      setLoadError(true);
      setLinks([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!licenseActive) return;
    if (tab !== "links") return;
    void loadLinks();
  }, [licenseActive, tab]);

  async function copyShare(path: string, id: string) {
    try {
      const absolute =
        typeof window !== "undefined" && path.startsWith("/")
          ? `${window.location.origin}${path}`
          : path;
      await navigator.clipboard.writeText(absolute);
      setCopiedId(id);
    } catch {
      setCopiedId(null);
    }
  }

  async function createLink() {
    if (!writesActivated || saving) return;
    setSaving(true);
    setSaveNotice(null);
    try {
      const res = await fetch("/api/app/sales-partner/sales-links", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: draftLabel,
          destinationUrl: draftUrl,
          destinationPath: draftPath,
          idempotencyKey: `sales-link:${draftLabel.trim()}:${draftUrl.trim()}`,
        }),
      });
      const data = (await res.json().catch(() => null)) as { saved?: boolean; persisted?: boolean } | null;
      if (!res.ok || data?.saved !== true || data?.persisted !== true) {
        setSaveNotice(labels.marketingLinksCreateFailed);
        return;
      }
      setDraftLabel("");
      setDraftUrl("");
      setDraftPath("");
      setSaveNotice(labels.marketingLinksCreateSaved);
      await loadLinks();
    } catch {
      setSaveNotice(labels.marketingLinksCreateFailed);
    } finally {
      setSaving(false);
    }
  }

  async function revokeLink() {
    if (!revokeId || !writesActivated || revoking) return;
    setRevoking(true);
    try {
      const res = await fetch("/api/app/sales-partner/sales-links", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          linkId: revokeId,
          confirmation: true,
          idempotencyKey: `sales-link-revoke:${revokeId}`,
        }),
      });
      const data = (await res.json().catch(() => null)) as { saved?: boolean; persisted?: boolean } | null;
      if (!res.ok || data?.saved !== true || data?.persisted !== true) {
        setSaveNotice(labels.marketingLinksRevokeFailed);
        return;
      }
      setRevokeId(null);
      await loadLinks();
    } catch {
      setSaveNotice(labels.marketingLinksRevokeFailed);
    } finally {
      setRevoking(false);
    }
  }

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
      label: labels.marketingTabAcademy,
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
            preview: labels.marketingBannerPreview,
            download: labels.marketingBannerDownload,
            retry: labels.marketingBannerRetry,
            unavailable: labels.marketingBannerUnavailable,
            statusPublished: labels.marketingBannerStatusPublished,
            statusDraft: labels.marketingBannerStatusDraft,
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
          {tab === "links" && !loading ? (
            <>
              <h2 className="font-semibold">{labels.marketingLinksTitle}</h2>
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.marketingLinksBody}
              </p>
              {loadError ? (
                <div className="space-y-3">
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                    {labels.marketingLinksUnavailable}
                  </p>
                  <button
                    type="button"
                    className="inline-flex min-h-10 items-center rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm font-medium"
                    onClick={() => void loadLinks()}
                  >
                    {labels.retry}
                  </button>
                </div>
              ) : null}
              {!loadError && links.length === 0 ? (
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
              {!loadError && links.length > 0 ? (
                <ul className="space-y-3">
                  {links.map((link) => (
                    <li
                      key={link.id}
                      className="rounded-2xl border border-[color:var(--aipify-border)] bg-white p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                            {link.label}
                          </p>
                          {link.destination_url ? (
                            <p className="break-all text-sm text-[color:var(--aipify-text-secondary)]">
                              {link.destination_url}
                              {link.destination_path ? ` ${link.destination_path}` : ""}
                            </p>
                          ) : null}
                        </div>
                        <AipifyStatusBadge
                          kind={statusKind(link.status)}
                          label={statusLabel(link.status, labels)}
                        />
                      </div>
                      {link.share_path ? (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <code className="block break-all text-sm text-[color:var(--aipify-text-secondary)]">
                            {link.share_path}
                          </code>
                          <a
                            href={link.share_path}
                            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm font-medium"
                          >
                            <ExternalLink className="h-4 w-4" aria-hidden />
                            {labels.sellerProductsOpenLink}
                          </a>
                          <button
                            type="button"
                            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#7C3AED] px-3 text-sm font-medium text-white"
                            onClick={() => void copyShare(link.share_path!, link.id)}
                          >
                            <Copy className="h-4 w-4" aria-hidden />
                            {copiedId === link.id
                              ? labels.sellerProductsCopied
                              : labels.sellerProductsCopy}
                          </button>
                        </div>
                      ) : (
                        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
                          {labels.sellerProductsLinkUnavailable}
                        </p>
                      )}
                      {writesActivated && link.status !== "revoked" ? (
                        <button
                          type="button"
                          className="mt-3 inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm font-medium"
                          onClick={() => setRevokeId(link.id)}
                        >
                          {labels.marketingLinksRevoke}
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
              {!loadError ? (
                <div className="space-y-3 rounded-xl border border-[color:var(--aipify-border)] bg-white p-4">
                  <h3 className="text-sm font-semibold">{labels.marketingLinksCreateTitle}</h3>
                  {!writesActivated ? (
                    <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                      {labels.marketingLinksWritesBlocked}
                    </p>
                  ) : null}
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="text-sm">
                      <span className="text-[color:var(--aipify-text-secondary)]">
                        {labels.marketingLinksLabel}
                      </span>
                      <input
                        className="mt-1 w-full rounded-xl border px-3 py-2"
                        value={draftLabel}
                        disabled={!writesActivated || saving}
                        onChange={(e) => setDraftLabel(e.target.value)}
                      />
                    </label>
                    <label className="text-sm">
                      <span className="text-[color:var(--aipify-text-secondary)]">
                        {labels.marketingLinksDestinationUrl}
                      </span>
                      <input
                        className="mt-1 w-full rounded-xl border px-3 py-2"
                        value={draftUrl}
                        disabled={!writesActivated || saving}
                        onChange={(e) => setDraftUrl(e.target.value)}
                      />
                    </label>
                    <label className="text-sm md:col-span-2">
                      <span className="text-[color:var(--aipify-text-secondary)]">
                        {labels.marketingLinksDestinationPath}
                      </span>
                      <input
                        className="mt-1 w-full rounded-xl border px-3 py-2"
                        value={draftPath}
                        disabled={!writesActivated || saving}
                        onChange={(e) => setDraftPath(e.target.value)}
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    className="inline-flex min-h-10 items-center rounded-[10px] bg-[var(--app-primary)] px-3 text-sm font-medium text-white disabled:opacity-50"
                    disabled={!writesActivated || saving || !draftLabel.trim() || !draftUrl.trim()}
                    onClick={() => void createLink()}
                  >
                    {labels.marketingLinksCreateCta}
                  </button>
                  {saveNotice ? (
                    <p className="text-sm text-[color:var(--aipify-text-secondary)]">{saveNotice}</p>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}
          {tab === "learning" ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-2">
                  <h2 className="font-semibold">{labels.marketingAcademyTitle}</h2>
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                    {labels.marketingAcademyBody}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/app/academy/studio"
                    className="inline-flex items-center gap-2 rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-2 text-sm font-semibold text-white"
                  >
                    {labels.marketingAcademyStudioCta}
                  </Link>
                  <Link
                    href="/app/academy"
                    className="inline-flex items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium"
                  >
                    {labels.marketingAcademyLearnerCta}
                  </Link>
                </div>
              </div>
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.marketingAcademyMaterialsHint}
              </p>
            </>
          ) : null}
        </section>
      )}

      <SalesPartnerConfirmDialog
        open={Boolean(revokeId)}
        title={labels.marketingLinksRevokeTitle}
        body={labels.marketingLinksRevokeBody}
        confirmLabel={labels.marketingLinksRevoke}
        cancelLabel={labels.cancel}
        busy={revoking}
        onConfirm={() => void revokeLink()}
        onCancel={() => {
          if (!revoking) setRevokeId(null);
        }}
      />

      <ProductOfAipifyFooter module="sales_partner" contentKey="marketing_hub" />
    </div>
  );
}
