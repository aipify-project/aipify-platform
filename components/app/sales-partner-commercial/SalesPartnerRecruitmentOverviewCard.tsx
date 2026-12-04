"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, ExternalLink, Pencil, Share2 } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";
import type { RecruitmentLandingDraft } from "@/lib/sales-partner-commercial-product/recruitment-landing";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import {
  SalesPartnerSetupChecklist,
  type SetupChecklistItemState,
} from "@/components/app/sales-partner-commercial/SalesPartnerSetupChecklist";

/**
 * Seller workspace entry — shared APP shell.
 * V10: /login?next=/app/sales-partner alone is NOT proof of seller-role access;
 * owner must verify with an approved seller account separately.
 */
export const SALES_PARTNER_SELLER_SIGN_IN_PATH =
  `/login?next=${encodeURIComponent(SALES_PARTNER_COMMERCIAL_SURFACE_BASE)}` as const;

type Props = {
  labels: SalesPartnerCommercialLabels;
  /** When false, only the recruitment + seller login cards are shown. */
  showSetupChecklist?: boolean;
  onChecklistChange?: (items: SetupChecklistItemState[]) => void;
  /** Core-verified invite activity: true when active or pending invitations > 0; false when verified zero; null unknown. */
  inviteComplete?: boolean | null;
};

function absoluteFromPath(path: string): string {
  if (path.startsWith("http")) return path;
  if (typeof window !== "undefined") return `${window.location.origin}${path}`;
  return path;
}

function IconTextButton({
  onClick,
  href,
  children,
  primary = false,
  selected = false,
}: {
  onClick?: () => void;
  href?: string;
  children: React.ReactNode;
  primary?: boolean;
  selected?: boolean;
}) {
  const className = `inline-flex min-h-10 items-center gap-2 rounded-[10px] px-3 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] ${
    primary
      ? "bg-[var(--app-primary)] text-white"
      : selected
        ? "border-2 border-[#16954B] bg-white"
        : "border border-[color:var(--aipify-border)] bg-white"
  }`;
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className}>
      {children}
    </button>
  );
}

export function SalesPartnerRecruitmentOverviewCard({
  labels,
  showSetupChecklist = true,
  onChecklistChange,
  inviteComplete = null,
}: Props) {
  const [landing, setLanding] = useState<RecruitmentLandingDraft | null>(null);
  const [landingKnown, setLandingKnown] = useState(false);
  const [materialsComplete, setMaterialsComplete] = useState<boolean | null>(null);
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
        if (!cancelled) {
          if (data?.landing) setLanding(data.landing);
          setLandingKnown(true);
        }
      } catch {
        if (!cancelled) {
          setLanding(null);
          setLandingKnown(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/app/sales-partner/materials", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          found?: boolean;
          materials?: unknown[];
        } | null;
        if (cancelled) return;
        if (!res.ok || !data?.found) {
          setMaterialsComplete(null);
          return;
        }
        setMaterialsComplete(Array.isArray(data.materials) && data.materials.length > 0);
      } catch {
        if (!cancelled) setMaterialsComplete(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const editorHref = `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/settings?tab=recruitment`;
  const isPublished = landing?.status === "published";
  const publicUrl =
    isPublished && landing?.publicPath ? absoluteFromPath(landing.publicPath) : null;
  const sellerSignInUrl = absoluteFromPath(SALES_PARTNER_SELLER_SIGN_IN_PATH);

  const copyText = useCallback(
    async (value: string) => {
      try {
        await navigator.clipboard.writeText(value);
        setCopyNotice(labels.recruitmentLinkCopied);
      } catch {
        setCopyNotice(labels.retry);
      }
    },
    [labels.recruitmentLinkCopied, labels.retry],
  );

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
        /* fall through */
      }
    }
    await copyText(publicUrl);
  }, [publicUrl, landing?.programDisplayName, labels.recruitmentTitle, copyText]);

  const checklist: SetupChecklistItemState[] = [
    {
      id: "recruitment",
      complete: landingKnown ? isPublished : null,
    },
    // Commission/store stay unknown until Core readers prove completion (no invented checks).
    { id: "commission", complete: null },
    { id: "store", complete: null },
    { id: "materials", complete: materialsComplete },
    { id: "invite", complete: inviteComplete },
  ];

  useEffect(() => {
    onChecklistChange?.(checklist);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landingKnown, isPublished, materialsComplete, inviteComplete, onChecklistChange]);

  return (
    <div className="space-y-4">
      {/* APP-D10 — two separate cards on one row (stack on mobile) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={`${AppLayoutClasses.card} space-y-4`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <h2 className="font-semibold">{labels.recruitmentLinkTitle}</h2>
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
              <p className="break-all rounded-lg border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/40 px-3 py-2 text-sm">
                {publicUrl}
              </p>
              <div className="flex flex-wrap gap-2">
                <IconTextButton onClick={() => void copyText(publicUrl)}>
                  <Copy className="h-4 w-4" aria-hidden />
                  {labels.recruitmentCopyLink}
                </IconTextButton>
                <IconTextButton href={publicUrl}>
                  <ExternalLink className="h-4 w-4" aria-hidden />
                  {labels.recruitmentOpenPage}
                </IconTextButton>
                <IconTextButton selected onClick={() => void shareLink()}>
                  <Share2 className="h-4 w-4" aria-hidden />
                  {labels.recruitmentShare}
                </IconTextButton>
                <Link
                  href={editorHref}
                  className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-3 text-sm font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                  {labels.recruitmentEdit}
                </Link>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Link
                href={editorHref}
                className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-3 text-sm font-medium text-white"
              >
                <Pencil className="h-4 w-4" aria-hidden />
                {labels.overviewSetupRecruitment}
              </Link>
            </div>
          )}
        </section>

        <section className={`${AppLayoutClasses.card} space-y-4`}>
          <div className="space-y-1">
            <h2 className="font-semibold">{labels.recruitmentSellerPortalTitle}</h2>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.recruitmentSellerPortalBody}
            </p>
          </div>
          <p className="break-all rounded-lg border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/40 px-3 py-2 text-sm">
            {sellerSignInUrl}
          </p>
          <div className="flex flex-wrap gap-2">
            <IconTextButton onClick={() => void copyText(sellerSignInUrl)}>
              <Copy className="h-4 w-4" aria-hidden />
              {labels.recruitmentSellerPortalCopy}
            </IconTextButton>
            <IconTextButton selected href={SALES_PARTNER_SELLER_SIGN_IN_PATH}>
              <ExternalLink className="h-4 w-4" aria-hidden />
              {labels.recruitmentSellerPortalOpen}
            </IconTextButton>
          </div>
        </section>
      </div>

      {showSetupChecklist ? (
        <SalesPartnerSetupChecklist labels={labels} items={checklist} />
      ) : null}

      {copyNotice ? (
        <p className="text-xs text-[color:var(--aipify-text-muted)]" role="status">
          {copyNotice}
        </p>
      ) : null}
    </div>
  );
}
