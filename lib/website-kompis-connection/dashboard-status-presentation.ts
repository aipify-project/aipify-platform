/**
 * Dashboard connection-status presentation.
 * Feature owner: CUSTOMER APP
 *
 * Authoritative product / workspace license facts come from
 * `ConnectionStatusSummary` (org context + entitlement + domain capacity).
 * Answer-plan quota (`WebsiteKompisLicenseQuotaRead`) is additive only when
 * `known_plan` — never replace an owned product with "no plan assigned".
 */

import { renewalPresentation } from "@/lib/commercial-packages/portfolio-presentation";
import type { WebsiteKompisLicenseQuotaRead } from "@/lib/website-kompis-plans/license-quota-read";
import type { WebsiteKompisPlanLabels } from "@/lib/website-kompis-plans/labels";
import type { WebsiteKompisConnectionLabels } from "@/lib/website-kompis-connection/labels";
import type { ConnectionStatusSummary } from "@/lib/website-kompis-connection/status-model";

export type DashboardConnectionFactTone = "positive" | "neutral" | "attention" | "muted";

export type DashboardConnectionFact = {
  id: string;
  label: string;
  value: string;
  tone: DashboardConnectionFactTone;
};

export type DashboardConnectionStatusModel = {
  aggregateActive: boolean;
  productOwned: boolean;
  facts: DashboardConnectionFact[];
  /** Soft note when product is owned but answer-plan quota is incomplete. */
  answerPlanNote: string | null;
};

function licenseStatusLabel(
  status: string | null,
  labels: WebsiteKompisConnectionLabels,
): string {
  const key = (status ?? "").trim().toLowerCase();
  if (key === "active") return labels.licenseStatusValue.active;
  if (key === "paused") return labels.licenseStatusValue.paused;
  if (key === "suspended") return labels.licenseStatusValue.suspended;
  if (key === "cancelled") return labels.licenseStatusValue.cancelled;
  if (key === "expired") return labels.licenseStatusValue.expired;
  if (key === "lifetime") return labels.licenseStatusValue.active;
  if (!key) return labels.licenseStatusValue.unknown;
  return labels.licenseStatusValue.unknown;
}

function billingModelLabel(
  input: {
    licenseStatus: string | null;
    planName: string | null;
  },
  labels: {
    monthly: string;
    annual: string;
    lifetime: string;
  },
): string | null {
  const renewal = renewalPresentation({
    statusKey: null,
    licenseStatus: input.licenseStatus,
    renewalDate: null,
    planName: input.planName,
  });
  if (renewal === "lifetime") return labels.lifetime;
  const name = (input.planName ?? "").toLowerCase();
  if (
    name.includes("årlig") ||
    name.includes("annual") ||
    name.includes("yearly") ||
    name.includes("12 mån") ||
    name.includes("12 man")
  ) {
    return labels.annual;
  }
  if (
    name.includes("måned") ||
    name.includes("month") ||
    name.includes("månads") ||
    name.includes("månedlig")
  ) {
    return labels.monthly;
  }
  return null;
}

/**
 * Build Tilkoblingsstatus facts from connection summary + optional answer quota.
 * Never surfaces `unknownPlanTitle` when the product module is enabled.
 */
export function buildDashboardConnectionStatusModel(input: {
  summary: ConnectionStatusSummary;
  quotaRead: WebsiteKompisLicenseQuotaRead;
  connectionLabels: WebsiteKompisConnectionLabels;
  planLabels: WebsiteKompisPlanLabels;
  domainCountLabel: string;
  billingModelLabels: {
    label: string;
    monthly: string;
    annual: string;
    lifetime: string;
  };
  answerPlanOwnedPending: string;
}): DashboardConnectionStatusModel {
  const { summary, quotaRead, connectionLabels: c, planLabels: p } = input;
  const productOwned = summary.productEnabled === true;
  const aggregateActive = summary.aggregate === "active";
  const facts: DashboardConnectionFact[] = [];

  facts.push({
    id: "connection",
    label: c.title,
    value: c.aggregate[summary.aggregate],
    tone: aggregateActive ? "positive" : summary.aggregate === "action_required" || summary.aggregate === "error" ? "attention" : "neutral",
  });

  facts.push({
    id: "product",
    label: c.licenseProduct,
    value: productOwned
      ? c.licenseProductOn
      : summary.productEnabled === false
        ? c.licenseProductOff
        : c.licenseProductUnknown,
    tone: productOwned ? "positive" : summary.productEnabled === false ? "attention" : "muted",
  });

  if (summary.planName?.trim()) {
    facts.push({
      id: "workspace_plan",
      label: c.licensePlan,
      value: summary.planName.trim(),
      tone: productOwned || aggregateActive ? "positive" : "neutral",
    });
  }

  const licenseValue = licenseStatusLabel(summary.licenseStatus, c);
  if (summary.licenseStatus || productOwned) {
    facts.push({
      id: "license",
      label: c.licenseStatus,
      value: licenseValue,
      tone:
        (summary.licenseStatus ?? "").toLowerCase() === "active" ||
        (summary.licenseStatus ?? "").toLowerCase() === "lifetime" ||
        productOwned
          ? "positive"
          : "neutral",
    });
  }

  const billing = billingModelLabel(
    { licenseStatus: summary.licenseStatus, planName: summary.planName },
    input.billingModelLabels,
  );
  if (billing) {
    facts.push({
      id: "billing_model",
      label: input.billingModelLabels.label,
      value: billing,
      tone: "neutral",
    });
  }

  if (summary.capacity.kind === "known" && summary.capacity.total != null) {
    const used = summary.capacity.used;
    const total = summary.capacity.total;
    facts.push({
      id: "capacity",
      label: c.capacityTotal,
      value: `${used} / ${total}`,
      tone: summary.capacity.status === "ok" ? "positive" : "attention",
    });
  }

  facts.push({
    id: "domains",
    label: c.domainsTitle,
    value: input.domainCountLabel,
    tone: summary.domains.length > 0 ? "positive" : "muted",
  });

  let answerPlanNote: string | null = null;

  if (quotaRead.kind === "known_plan") {
    facts.push({
      id: "answer_plan",
      label: p.assignment.planLabel,
      value: p.plans[quotaRead.plan].name,
      tone: "positive",
    });
    facts.push({
      id: "answers_remaining",
      label: p.assignment.remainingLabel,
      value: String(quotaRead.remaining),
      tone: quotaRead.acceptsNewAnswers ? "positive" : "attention",
    });
    if (quotaRead.periodKey === "lifetime") {
      facts.push({
        id: "answer_period",
        label: p.assignment.periodLabel,
        value: p.assignment.periodLifetime,
        tone: "neutral",
      });
    }
  } else if (productOwned && (quotaRead.kind === "unknown_plan" || quotaRead.kind === "unavailable")) {
    // Product is licensed — do not show "Ingen Kompis Web-plan er tildelt".
    answerPlanNote = input.answerPlanOwnedPending;
  } else if (quotaRead.kind === "no_module" && !productOwned) {
    facts.push({
      id: "answer_plan",
      label: p.assignment.planLabel,
      value: p.assignment.noModuleTitle,
      tone: "muted",
    });
  }

  return {
    aggregateActive,
    productOwned,
    facts,
    answerPlanNote,
  };
}
