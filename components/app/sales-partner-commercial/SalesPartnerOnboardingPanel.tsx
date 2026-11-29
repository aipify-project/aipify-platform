"use client";

import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { buildSalesPartnerOnboardingModel } from "@/lib/sales-partner-commercial-product/onboarding";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";

type Props = {
  labels: SalesPartnerCommercialLabels;
};

function stepKind(
  status: "pending" | "blocked" | "unavailable",
): "waiting" | "needs_attention" | "completed" {
  if (status === "pending") return "waiting";
  if (status === "blocked") return "needs_attention";
  return "waiting";
}

export function SalesPartnerOnboardingPanel({ labels }: Props) {
  const model = buildSalesPartnerOnboardingModel();

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{labels.onboardingTitle}</h1>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.onboardingSubtitle}</p>
      </header>

      <div className={AppLayoutClasses.card} role="status">
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.onboardingLicensePending}</p>
      </div>

      <ul className="space-y-2">
        {model.steps.map((step) => (
          <li
            key={step.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-3"
          >
            <span className="text-sm font-medium">
              {labels.onboardingSteps[step.id] ?? step.id}
            </span>
            <div className="flex items-center gap-2">
              <AipifyStatusBadge
                kind={stepKind(step.status)}
                label={
                  step.status === "pending"
                    ? labels.onboardingStatusPending
                    : step.status === "blocked"
                      ? labels.onboardingStatusBlocked
                      : labels.onboardingStatusUnavailable
                }
              />
              {step.href ? (
                <Link
                  href={step.href}
                  className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-1.5 text-xs font-semibold"
                >
                  {labels.onboardingOpen}
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ul>

      <ProductOfAipifyFooter module="sales_partner" contentKey="commercial_onboarding" />
    </div>
  );
}
