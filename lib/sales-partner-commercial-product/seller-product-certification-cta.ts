/**
 * One course/test CTA per company + main product family — never per variant.
 * Uses actual Academy certification status; never invents progress stages.
 */

import {
  evaluateAcademySalesEligibility,
  isAcademyProductId,
} from "@/lib/certified-sales-partner/academy";
import { sellerProductTrainingHref } from "./seller-product-actions";

export type SellerCertificationProgress =
  | "not_started"
  | "in_progress"
  | "ready_for_test"
  | "failed"
  | "passed"
  | "revoked"
  | "unavailable";

export type SellerProductCourseCtaKind =
  | "start_course"
  | "continue_course"
  | "take_test"
  | "retake_test"
  | "certified"
  | "unavailable";

export type SellerProductCourseCta = {
  kind: SellerProductCourseCtaKind;
  href: string | null;
  /** True when the CTA is informational (certified) and should not deep-link as a course start. */
  showAsBadge: boolean;
};

function normalizeCertStatus(raw: string | null | undefined): SellerCertificationProgress {
  const status = String(raw ?? "").trim().toLowerCase();
  if (!status) return "not_started";
  if (status === "passed" || status === "active" || status === "certified") return "passed";
  if (status === "revoked" || status === "expired") return "revoked";
  if (status === "failed" || status === "exam_failed") return "failed";
  if (
    status === "ready_for_exam" ||
    status === "ready_for_test" ||
    status === "course_completed" ||
    status === "exam_ready"
  ) {
    return "ready_for_test";
  }
  if (
    status === "in_progress" ||
    status === "started" ||
    status === "course_in_progress" ||
    status === "learning"
  ) {
    return "in_progress";
  }
  if (status === "not_started" || status === "pending") return "not_started";
  return "unavailable";
}

/**
 * Resolve family-level course CTA from Core certification status for one productKey.
 */
export function resolveSellerProductCourseCta(input: {
  productKey: string;
  certificationStatus: string | null | undefined;
  /** Optional override href when Academy eligibility already resolved a path. */
  certificationHref?: string | null;
}): SellerProductCourseCta {
  const productKey = input.productKey.trim();
  const progress = normalizeCertStatus(input.certificationStatus);

  let href: string | null = null;
  if (isAcademyProductId(productKey)) {
    const academy = evaluateAcademySalesEligibility({
      productKey,
      certifications: [
        {
          productKey,
          status: input.certificationStatus ?? "not_started",
          revoked: progress === "revoked",
        },
      ],
    });
    // Prefer APP seller Academy route over partners portal path.
    href =
      input.certificationHref?.trim() ||
      sellerProductTrainingHref(productKey) ||
      academy.certificationHref;
  } else if (input.certificationHref?.trim()) {
    href = input.certificationHref.trim();
  } else if (productKey) {
    href = sellerProductTrainingHref(productKey);
  }

  switch (progress) {
    case "passed":
      return { kind: "certified", href, showAsBadge: true };
    case "failed":
      return { kind: "retake_test", href, showAsBadge: false };
    case "ready_for_test":
      return { kind: "take_test", href, showAsBadge: false };
    case "in_progress":
      return { kind: "continue_course", href, showAsBadge: false };
    case "revoked":
      return { kind: "start_course", href, showAsBadge: false };
    case "not_started":
      return { kind: "start_course", href, showAsBadge: false };
    default:
      return {
        kind: href ? "start_course" : "unavailable",
        href,
        showAsBadge: false,
      };
  }
}

/** Stable group key so two companies with the same productKey never collide. */
export function sellerProductFamilyGroupKey(companyId: string, productKey: string): string {
  return `${companyId.trim() || "aipify"}::${productKey.trim()}`;
}

export function parseSellerProductFamilyGroupKey(key: string): {
  companyId: string;
  productKey: string;
} {
  const idx = key.indexOf("::");
  if (idx < 0) return { companyId: "aipify", productKey: key };
  return { companyId: key.slice(0, idx), productKey: key.slice(idx + 2) };
}
