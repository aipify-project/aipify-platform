"use client";

import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { buildSalesPartnerOnboardingModel } from "@/lib/sales-partner-commercial-product";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";

type Props = {
  labels: SalesPartnerCommercialLabels;
  /** Core must confirm entitlement — never invent true. */
  licenseActive?: boolean;
};

function stepKind(
  status: string,
): "completed" | "waiting" | "needs_attention" {
  if (status === "available") return "completed";
  if (status === "depends_agent") return "needs_attention";
  return "waiting";
}

export function SalesPartnerOnboardingPanel({ labels, licenseActive = false }: Props) {
  const model = buildSalesPartnerOnboardingModel({ licenseActive });

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{labels.onboardingTitle}</h1>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.onboardingSubtitle}
        </p>
        <p className="text-sm text-[color:var(--aipify-text-muted)]" role="status">
          {model.licenseActive
            ? labels.onboardingLicenseActive
            : labels.onboardingLicenseInactive}
        </p>
      </header>

      <ul className="space-y-2">
        {model.steps.map((step) => {
          const title = labels.onboardingSteps[step.id] ?? step.id;
          const statusLabel =
            step.status === "available"
              ? labels.statusAvailable
              : step.status === "depends_agent"
                ? labels.statusDepends
                : labels.onboardingBlocked;
          return (
            <li
              key={step.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-3"
            >
              <div>
                <p className="text-sm font-semibold">{title}</p>
                {step.href &&
                (step.status === "available" ||
                  step.status === "blocked_until_branding_writer") ? (
                  <Link href={step.href} className="mt-1 inline-block text-sm font-medium underline">
                    {labels.onboardingOpen}
                  </Link>
                ) : null}
              </div>
              <AipifyStatusBadge kind={stepKind(step.status)} label={statusLabel} />
            </li>
          );
        })}
      </ul>

      <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.onboardingNoFalseComplete}</p>

      <ProductOfAipifyFooter module="sales_partner" contentKey="onboarding" />
    </div>
  );
}
