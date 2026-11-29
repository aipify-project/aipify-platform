"use client";

import { useEffect, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import type { ProductOfAipifyAnalyticsOverview } from "@/lib/aipify-product-attribution/platform-analytics";

export type ProductOfAipifyAnalyticsLabels = {
  title: string;
  subtitle: string;
  unavailableTitle: string;
  unavailableBody: string;
  scannersNote: string;
  coverageTitle: string;
  wired: string;
  partial: string;
  notVerified: string;
  frozen: string;
  retry: string;
};

type Props = {
  labels: ProductOfAipifyAnalyticsLabels;
};

export function ProductOfAipifyAnalyticsPanel({ labels }: Props) {
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [overview, setOverview] = useState<ProductOfAipifyAnalyticsOverview | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/aipify/product-attribution/analytics", { cache: "no-store" });
        const body = (await res.json().catch(() => null)) as {
          overview?: ProductOfAipifyAnalyticsOverview;
        } | null;
        if (cancelled) return;
        if (!res.ok || !body?.overview) {
          setPhase("error");
          return;
        }
        setOverview(body.overview);
        setPhase("ready");
      } catch {
        if (!cancelled) setPhase("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (phase === "loading") {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  if (phase === "error" || !overview) {
    return (
      <section className={AppLayoutClasses.card}>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.retry}</p>
      </section>
    );
  }

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-1">
        <h2 className="text-xl font-semibold">{labels.title}</h2>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.subtitle}</p>
      </header>

      <section className={AppLayoutClasses.card} aria-live="polite">
        <div className="flex flex-wrap items-center gap-3">
          <AipifyStatusBadge
            status={overview.available ? "completed" : "waiting"}
            label={overview.available ? labels.wired : labels.unavailableTitle}
          />
        </div>
        {!overview.available ? (
          <>
            <p className="mt-3 text-sm font-semibold">{labels.unavailableTitle}</p>
            <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.unavailableBody}
            </p>
            <p className="mt-2 text-xs text-[color:var(--aipify-text-muted)]">{labels.scannersNote}</p>
          </>
        ) : null}
      </section>

      <section className={AppLayoutClasses.card}>
        <h3 className="font-semibold">{labels.coverageTitle}</h3>
        <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <li>
            {labels.wired}: {overview.coverage.wired}
          </li>
          <li>
            {labels.partial}: {overview.coverage.partial}
          </li>
          <li>
            {labels.notVerified}: {overview.coverage.notVerified}
          </li>
          <li>
            {labels.frozen}: {overview.coverage.frozen}
          </li>
        </ul>
      </section>
    </div>
  );
}
