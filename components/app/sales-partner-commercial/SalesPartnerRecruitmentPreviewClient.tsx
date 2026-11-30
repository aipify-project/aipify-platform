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
import { RECRUITMENT_PREVIEW_STORAGE_KEY } from "@/lib/sales-partner-commercial-product/recruitment-preview-storage";

type Props = {
  labels: RecruitmentLandingViewLabels & {
    unavailable: string;
    backToEditor: string;
  };
};

export function SalesPartnerRecruitmentPreviewClient({ labels }: Props) {
  const [model, setModel] = useState<RecruitmentLandingViewModel | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(RECRUITMENT_PREVIEW_STORAGE_KEY);
      if (raw) setModel(JSON.parse(raw) as RecruitmentLandingViewModel);
    } catch {
      setModel(null);
    } finally {
      setReady(true);
    }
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
    <main className={`${AppLayoutClasses.pageWidth} space-y-6 py-8`}>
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
