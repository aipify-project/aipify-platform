"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import {
  SalesPartnerRecruitmentLandingView,
  type RecruitmentLandingViewLabels,
  type RecruitmentLandingViewModel,
} from "@/components/app/sales-partner-commercial/SalesPartnerRecruitmentLandingView";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import {
  RECRUITMENT_PREVIEW_MESSAGE_TYPE,
  RECRUITMENT_PREVIEW_STORAGE_KEY,
  readRecruitmentPreviewEnvelope,
} from "@/lib/sales-partner-commercial-product/recruitment-preview-storage";

type Props = {
  /** Selected recruitment content locale — independent of APP UI locale. */
  contentLocale?: string;
  labels: RecruitmentLandingViewLabels & {
    unavailable: string;
    backToEditor: string;
  };
};

function tryReadStorage(): RecruitmentLandingViewModel | null {
  try {
    const fromLocal = readRecruitmentPreviewEnvelope(
      typeof localStorage !== "undefined"
        ? localStorage.getItem(RECRUITMENT_PREVIEW_STORAGE_KEY)
        : null,
    );
    if (fromLocal) return fromLocal as RecruitmentLandingViewModel;
  } catch {
    /* ignore */
  }
  try {
    const fromSession = readRecruitmentPreviewEnvelope(
      typeof sessionStorage !== "undefined"
        ? sessionStorage.getItem(RECRUITMENT_PREVIEW_STORAGE_KEY)
        : null,
    );
    if (fromSession) return fromSession as RecruitmentLandingViewModel;
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * Full-page authenticated draft preview.
 * Reads localStorage (shared across tabs) + opener postMessage — not sessionStorage alone.
 */
export function SalesPartnerRecruitmentPreviewClient({ labels, contentLocale }: Props) {
  const [model, setModel] = useState<RecruitmentLandingViewModel | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let settled = false;
    const apply = (next: RecruitmentLandingViewModel | null) => {
      if (settled || !next) return;
      settled = true;
      setModel(next);
      setReady(true);
    };

    apply(tryReadStorage());

    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; model?: RecruitmentLandingViewModel } | null;
      if (!data || data.type !== RECRUITMENT_PREVIEW_MESSAGE_TYPE || !data.model) return;
      apply(data.model);
    }
    window.addEventListener("message", onMessage);

    // Ask opener to re-send if storage was empty (Safari private / blocked storage).
    try {
      if (!settled && window.opener && !window.opener.closed) {
        window.opener.postMessage(
          { type: `${RECRUITMENT_PREVIEW_MESSAGE_TYPE}.request` },
          window.location.origin,
        );
      }
    } catch {
      /* ignore */
    }

    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        setModel(tryReadStorage());
        setReady(true);
      }
    }, 400);

    return () => {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(timer);
    };
  }, []);

  if (!ready) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  if (!model) {
    return (
      <main className={`${AppLayoutClasses.pageWidth} space-y-4 py-10`}>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.unavailable}</p>
        <Link
          href="/app/sales-partner/settings?tab=recruitment"
          className="inline-flex text-sm font-medium text-[color:var(--aipify-companion-purple)] underline"
        >
          {labels.backToEditor}
        </Link>
      </main>
    );
  }

  return (
    <main
      lang={contentLocale || undefined}
      className={`${AppLayoutClasses.pageWidth} space-y-6 py-8`}
    >
      <SalesPartnerRecruitmentLandingView model={model} preview labels={labels} />
      <div className="flex flex-wrap gap-3">
        <Link
          href="/app/sales-partner/settings?tab=recruitment"
          className="inline-flex min-h-10 items-center rounded-[10px] border border-[color:var(--aipify-border)] px-4 text-sm font-medium"
        >
          {labels.backToEditor}
        </Link>
      </div>
      <ProductOfAipifyFooter module="sales_partner" contentKey="recruitment_preview" />
    </main>
  );
}
