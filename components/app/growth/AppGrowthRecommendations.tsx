"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GraduationCap, Handshake, ShoppingBag } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import type { AppGrowthSellerCardKind } from "@/lib/app/growth/eligibility";
import type { PublishedAppGrowthItem } from "@/lib/app/growth/published";

const DISMISS_KEY = "aipify.app.growth.dismissed";

export type AppGrowthRecommendationLabels = {
  sellerTitle: string;
  sellerBody: string;
  sellerCta: string;
  storeTitle: string;
  storeBody: string;
  storeCta: string;
  pendingTitle: string;
  pendingBody: string;
  pendingCta: string;
  academyTitle: string;
  academyBody: string;
  academyCta: string;
  activeTitle: string;
  activeBody: string;
  activeCta: string;
  blockedTitle: string;
  blockedBody: string;
  blockedCta: string;
  unavailableTitle: string;
  unavailableBody: string;
  dismiss: string;
  publishedUnavailable: string;
};

function readDismissed(): string[] {
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function AppGrowthRecommendations({
  labels,
  sellerCard,
  published,
  publishedUnavailable,
}: {
  labels: AppGrowthRecommendationLabels;
  sellerCard: AppGrowthSellerCardKind;
  published: PublishedAppGrowthItem[];
  publishedUnavailable: boolean;
}) {
  const [dismissed, setDismissed] = useState<string[]>([]);

  useEffect(() => {
    setDismissed(readDismissed());
  }, []);

  function dismiss(id: string) {
    const next = Array.from(new Set([...dismissed, id]));
    setDismissed(next);
    window.localStorage.setItem(DISMISS_KEY, JSON.stringify(next));
  }

  const seller = sellerCardCopy(sellerCard, labels);
  const showStore = !dismissed.includes("store");
  const showSeller = !dismissed.includes("seller");

  return (
    <div className="space-y-4">
      {showSeller ? (
        <GrowthCard
          icon={sellerCard === "academy" ? "academy" : "seller"}
          title={seller.title}
          body={seller.body}
          href={seller.href}
          cta={seller.cta}
          dismissLabel={labels.dismiss}
          onDismiss={() => dismiss("seller")}
        />
      ) : null}
      {showStore ? (
        <GrowthCard
          icon="store"
          title={labels.storeTitle}
          body={labels.storeBody}
          href="/app/store"
          cta={labels.storeCta}
          dismissLabel={labels.dismiss}
          onDismiss={() => dismiss("store")}
        />
      ) : null}
      {published.map((item) =>
        dismissed.includes(item.id) ? null : (
          <GrowthCard
            key={item.id}
            icon="store"
            title={item.title}
            body={item.body}
            href={item.href}
            cta={item.ctaLabel}
            dismissLabel={labels.dismiss}
            onDismiss={() => dismiss(item.id)}
          />
        ),
      )}
      {publishedUnavailable ? (
        <p className="text-sm text-[var(--aipify-text-muted)]">{labels.publishedUnavailable}</p>
      ) : null}
    </div>
  );
}

function sellerCardCopy(kind: AppGrowthSellerCardKind, labels: AppGrowthRecommendationLabels) {
  if (kind === "pending") {
    return { title: labels.pendingTitle, body: labels.pendingBody, cta: labels.pendingCta, href: "/growth-partners" };
  }
  if (kind === "academy") {
    return { title: labels.academyTitle, body: labels.academyBody, cta: labels.academyCta, href: "/app/sales-partner" };
  }
  if (kind === "active") {
    return { title: labels.activeTitle, body: labels.activeBody, cta: labels.activeCta, href: "/app/sales-partner" };
  }
  if (kind === "blocked") {
    return { title: labels.blockedTitle, body: labels.blockedBody, cta: labels.blockedCta, href: "/app/support/knowledge" };
  }
  if (kind === "unavailable") {
    return {
      title: labels.unavailableTitle,
      body: labels.unavailableBody,
      cta: labels.blockedCta,
      href: "/app/support/knowledge",
    };
  }
  return { title: labels.sellerTitle, body: labels.sellerBody, cta: labels.sellerCta, href: "/growth-partners" };
}

function GrowthCard({
  icon,
  title,
  body,
  href,
  cta,
  dismissLabel,
  onDismiss,
}: {
  icon: "seller" | "store" | "academy";
  title: string;
  body: string;
  href: string;
  cta: string;
  dismissLabel: string;
  onDismiss: () => void;
}) {
  const Icon = icon === "store" ? ShoppingBag : icon === "academy" ? GraduationCap : Handshake;
  return (
    <section className={AppLayoutClasses.card}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
            <Icon aria-hidden className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-[var(--aipify-text-primary)]">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--aipify-text-secondary)]">{body}</p>
            <Link
              href={href}
              className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
            >
              {cta}
            </Link>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="text-sm font-medium text-[var(--aipify-text-muted)] hover:text-[var(--aipify-text-primary)]"
        >
          {dismissLabel}
        </button>
      </div>
    </section>
  );
}
