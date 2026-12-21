"use client";

import { GraduationCap, ShoppingBag, Store, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import type { PublishedGrowthCard } from "@/lib/app-growth/published-content";
import { productStoreHref, sellerApplyHref } from "@/lib/app-growth/destinations";
import type { AppGrowthSellerState } from "@/lib/app-growth/seller-state";

export type AppGrowthRecommendationLabels = {
  sellerTitle: string;
  sellerBody: string;
  sellerCta: string;
  sellerPendingTitle: string;
  sellerPendingBody: string;
  sellerPendingCta: string;
  sellerApprovedTitle: string;
  sellerApprovedBody: string;
  sellerApprovedCta: string;
  sellerCertifiedTitle: string;
  sellerCertifiedBody: string;
  sellerCertifiedCta: string;
  sellerBlockedTitle: string;
  sellerBlockedBody: string;
  sellerBlockedCta: string;
  productTitle: string;
  productBody: string;
  productCta: string;
  academyCta: string;
  dismiss: string;
};

type GrowthPayload = {
  published?: PublishedGrowthCard[];
  seller_state?: AppGrowthSellerState;
  academy_open?: boolean;
};

function sellerCopy(
  state: AppGrowthSellerState,
  labels: AppGrowthRecommendationLabels,
): { title: string; body: string; cta: string; href: string; showAcademy: boolean } {
  if (state === "certified") {
    return {
      title: labels.sellerCertifiedTitle,
      body: labels.sellerCertifiedBody,
      cta: labels.sellerCertifiedCta,
      href: "/app/sales-partner",
      showAcademy: true,
    };
  }
  if (state === "approved") {
    return {
      title: labels.sellerApprovedTitle,
      body: labels.sellerApprovedBody,
      cta: labels.sellerApprovedCta,
      href: "/app/sales-partner/academy",
      showAcademy: true,
    };
  }
  if (state === "pending") {
    return {
      title: labels.sellerPendingTitle,
      body: labels.sellerPendingBody,
      cta: labels.sellerPendingCta,
      href: "/app/sales-partner",
      showAcademy: false,
    };
  }
  if (state === "blocked") {
    return {
      title: labels.sellerBlockedTitle,
      body: labels.sellerBlockedBody,
      cta: labels.sellerBlockedCta,
      href: "/app/sales-partner",
      showAcademy: false,
    };
  }
  return {
    title: labels.sellerTitle,
    body: labels.sellerBody,
    cta: labels.sellerCta,
    href: "",
    showAcademy: false,
  };
}

export function AppGrowthRecommendations({
  labels,
  locale,
  showSellerCard,
  showAcademyCta: _showAcademyCta,
}: {
  labels: AppGrowthRecommendationLabels;
  locale: string;
  showSellerCard: boolean;
  showAcademyCta: boolean;
}) {
  const [published, setPublished] = useState<PublishedGrowthCard[]>([]);
  const [sellerState, setSellerState] = useState<AppGrowthSellerState>("none");
  const [academyOpen, setAcademyOpen] = useState(false);
  const [dismissed, setDismissed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/app/bind-registration-source", { method: "POST", cache: "no-store" }).catch(
      () => undefined,
    );
    void fetch("/api/app/growth-recommendations", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as GrowthPayload;
      })
      .then((payload) => {
        if (cancelled || !payload) return;
        if (payload.published) setPublished(payload.published);
        if (payload.seller_state) setSellerState(payload.seller_state);
        setAcademyOpen(payload.academy_open === true);
      })
      .catch(() => {
        if (!cancelled) setPublished([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const sellerPublished = useMemo(
    () => published.find((card) => card.placement === "seller_program"),
    [published],
  );
  const productPublished = useMemo(
    () => published.find((card) => card.placement === "product_discovery"),
    [published],
  );

  const fallbackSeller = sellerCopy(sellerState, labels);
  const sellerHref =
    sellerPublished?.href || fallbackSeller.href || sellerApplyHref(locale);
  const sellerTitle = sellerPublished?.title ?? fallbackSeller.title;
  const sellerBody = sellerPublished?.body ?? fallbackSeller.body;
  const sellerCta = sellerPublished?.ctaLabel ?? fallbackSeller.cta;
  const academyVisible = academyOpen && sellerState !== "blocked";
  const rawProductHref = productPublished?.href ?? productStoreHref();
  const productHref =
    rawProductHref === "/app/store" || rawProductHref.startsWith("/app/software")
      ? productStoreHref()
      : rawProductHref;
  const sellerIsInternal = sellerHref.startsWith("/app");

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      {showSellerCard && !dismissed.seller ? (
        <section className={AppLayoutClasses.card}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
                <Store aria-hidden className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--aipify-text-primary)]">
                  {sellerTitle}
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--aipify-text-secondary)]">
                  {sellerBody}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {sellerIsInternal ? (
                    <Link
                      href={sellerHref}
                      className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
                    >
                      {sellerCta}
                    </Link>
                  ) : (
                    <a
                      href={sellerHref}
                      className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
                    >
                      {sellerCta}
                    </a>
                  )}
                  {academyVisible ? (
                    <Link
                      href="/app/sales-partner/academy"
                      className="inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
                    >
                      <GraduationCap aria-hidden className="mr-2 h-4 w-4" />
                      {labels.academyCta}
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="rounded-lg p-2 text-[var(--aipify-text-muted)]"
              aria-label={labels.dismiss}
              onClick={() => setDismissed((prev) => ({ ...prev, seller: true }))}
            >
              <X aria-hidden className="h-4 w-4" />
            </button>
          </div>
        </section>
      ) : null}

      {!dismissed.products ? (
        <section className={AppLayoutClasses.card}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
                <ShoppingBag aria-hidden className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--aipify-text-primary)]">
                  {productPublished?.title ?? labels.productTitle}
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--aipify-text-secondary)]">
                  {productPublished?.body ?? labels.productBody}
                </p>
                <Link
                  href={productHref.startsWith("/app") ? productHref : productStoreHref()}
                  className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
                >
                  {productPublished?.ctaLabel ?? labels.productCta}
                </Link>
              </div>
            </div>
            <button
              type="button"
              className="rounded-lg p-2 text-[var(--aipify-text-muted)]"
              aria-label={labels.dismiss}
              onClick={() => setDismissed((prev) => ({ ...prev, products: true }))}
            >
              <X aria-hidden className="h-4 w-4" />
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
