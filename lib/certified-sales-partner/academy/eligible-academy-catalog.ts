/**
 * Eligible Academy course catalog for the seller hub.
 *
 * Prefer Core RPC `csp_list_eligible_academy_courses` when available so Platform/APP
 * published courses appear without frontend registration or redeploy.
 * Until Agent 1 lands that RPC, fall back to the three published Aipify tracks with
 * platform issuer identity (honest fallback — not a fake empty catalog).
 */
import { COMPANY_CONFIG } from "@/lib/company/company.config";
import {
  ACADEMY_VISIBLE_PRODUCT_TABS,
  buildAcademyProductPresentation,
} from "./product-presentation";
import { academyCourseDisplayTitle, resolveAcademyCatalogTitle } from "./product-labels";
import type { CspAcademyProductId } from "./types";

export type EligibleAcademyCourseIssuer = {
  kind: "platform" | "company";
  legalName: string;
  organizationNumber: string | null;
  country: string | null;
  logoUrl: string | null;
};

export type EligibleAcademyCourse = {
  /** Stable course key from Core (or built-in track key). */
  courseKey: string;
  /** Product family key used for certification / deep links. */
  productKey: string;
  title: string;
  summary: string;
  chapterCount: number;
  examQuestionCount: number;
  passCorrect: number;
  passScorePct: number;
  artworkUrl: string | null;
  issuer: EligibleAcademyCourseIssuer;
  /** Core issuer organization for company courses; null for platform tracks. */
  issuerOrganizationId: string | null;
  /** True when lesson/exam content is available in this APP build. */
  contentAvailable: boolean;
  source: "core_rpc" | "builtin_fallback";
};

export type EligibleAcademyCatalogResult = {
  ready: boolean;
  courses: EligibleAcademyCourse[];
  /** When Core RPC is missing, UI may show fallback notice. */
  usingFallback: boolean;
  error: string | null;
};

const COURSE_ART: Record<CspAcademyProductId, string> = {
  kompis_web: "/brand/academy/kompis_web.svg",
  kompis_bedrift: "/brand/academy/kompis_bedrift.svg",
  sales_partner: "/brand/academy/sales_partner.svg",
};

function platformIssuer(): EligibleAcademyCourseIssuer {
  return {
    kind: "platform",
    legalName: COMPANY_CONFIG.legalCompanyName,
    organizationNumber: COMPANY_CONFIG.organizationNumber,
    country: COMPANY_CONFIG.country,
    logoUrl: null,
  };
}

function builtinFallbackCourses(
  locale: string,
  blurbs: Record<CspAcademyProductId, string>,
): EligibleAcademyCourse[] {
  return ACADEMY_VISIBLE_PRODUCT_TABS.map((productKey) => {
    const presentation = buildAcademyProductPresentation(productKey, locale);
    return {
      courseKey: `${productKey}_v1`,
      productKey,
      title: academyCourseDisplayTitle(productKey, locale),
      summary: blurbs[productKey] ?? "",
      chapterCount: presentation.lessons.length,
      examQuestionCount: presentation.questionsPerAttempt,
      passCorrect: presentation.passCorrect,
      passScorePct: presentation.passScorePct,
      artworkUrl: COURSE_ART[productKey],
      issuer: platformIssuer(),
      issuerOrganizationId: null,
      contentAvailable: true,
      source: "builtin_fallback" as const,
    };
  });
}

function parseCoreCourseRow(row: unknown, locale: string): EligibleAcademyCourse | null {
  if (!row || typeof row !== "object") return null;
  const o = row as Record<string, unknown>;
  const courseKey = typeof o.course_key === "string" ? o.course_key.trim() : "";
  const productKey = typeof o.product_key === "string" ? o.product_key.trim() : "";
  if (!courseKey || !productKey) return null;

  const titleBlocks = o.title_blocks;
  let title =
    typeof o.title === "string" && o.title.trim()
      ? o.title.trim()
      : productKey;
  if (titleBlocks && typeof titleBlocks === "object") {
    const block = titleBlocks as Record<string, unknown>;
    const localized = block[locale] ?? block.en;
    if (typeof localized === "string" && localized.trim()) title = localized.trim();
  }
  title = resolveAcademyCatalogTitle({ title, productKey, courseKey, locale });

  const summaryBlocks = o.summary_blocks;
  let summary = typeof o.summary === "string" ? o.summary : "";
  if (summaryBlocks && typeof summaryBlocks === "object") {
    const block = summaryBlocks as Record<string, unknown>;
    const localized = block[locale] ?? block.en;
    if (typeof localized === "string") summary = localized;
  }

  const issuerObj = o.issuer && typeof o.issuer === "object" ? (o.issuer as Record<string, unknown>) : null;
  const issuerKind = issuerObj?.kind === "company" ? "company" : "platform";
  const issuerLegal =
    typeof issuerObj?.legal_name === "string" && issuerObj.legal_name.trim()
      ? issuerObj.legal_name.trim()
      : issuerKind === "platform"
        ? COMPANY_CONFIG.legalCompanyName
        : "";
  if (!issuerLegal) return null;
  if (issuerKind === "company" && issuerLegal === COMPANY_CONFIG.legalCompanyName) return null;

  return {
    courseKey,
    productKey,
    title,
    summary,
    chapterCount: typeof o.chapter_count === "number" ? o.chapter_count : 0,
    examQuestionCount: typeof o.exam_question_count === "number" ? o.exam_question_count : 0,
    passCorrect: typeof o.pass_correct === "number" ? o.pass_correct : 0,
    passScorePct: typeof o.pass_score === "number" ? o.pass_score : Number.NaN,
    artworkUrl: typeof o.artwork_url === "string" ? o.artwork_url : null,
    issuer: {
      kind: issuerKind,
      legalName: issuerLegal,
      organizationNumber:
        typeof issuerObj?.organization_number === "string" ? issuerObj.organization_number : null,
      country: typeof issuerObj?.country === "string" ? issuerObj.country : null,
      logoUrl: typeof issuerObj?.logo_url === "string" ? issuerObj.logo_url : null,
    },
    issuerOrganizationId:
      typeof o.issuer_organization_id === "string"
        ? o.issuer_organization_id
        : typeof issuerObj?.organization_id === "string"
          ? issuerObj.organization_id
          : null,
    contentAvailable: o.content_available === true,
    source: "core_rpc",
  };
}

/**
 * Build catalog for hub. Pass optional Core RPC payload when the loader has it.
 * Without Core payload → builtin three Aipify tracks (fallback).
 */
export function buildEligibleAcademyCatalog(input: {
  locale: string;
  blurbs: Record<CspAcademyProductId, string>;
  corePayload?: unknown;
}): EligibleAcademyCatalogResult {
  if (input.corePayload != null) {
    const root =
      typeof input.corePayload === "object" && input.corePayload !== null
        ? (input.corePayload as Record<string, unknown>)
        : null;
    if (root && root.ok === false) {
      return {
        ready: false,
        courses: [],
        usingFallback: false,
        error: typeof root.error === "string" ? root.error : "catalog_denied",
      };
    }
    const list = Array.isArray(root?.courses)
      ? root!.courses
      : Array.isArray(input.corePayload)
        ? input.corePayload
        : null;
    if (list) {
      const courses = list
        .map((row) => parseCoreCourseRow(row, input.locale))
        .filter((c): c is EligibleAcademyCourse => Boolean(c));
      return {
        ready: true,
        courses,
        usingFallback: false,
        error: null,
      };
    }
  }

  return {
    ready: true,
    courses: builtinFallbackCourses(input.locale, input.blurbs),
    usingFallback: true,
    error: null,
  };
}

/** RPC name Agent 1 must implement (security definer, partner-scoped, published only). */
export const CSP_LIST_ELIGIBLE_ACADEMY_COURSES_RPC = "csp_list_eligible_academy_courses" as const;
