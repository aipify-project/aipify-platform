/**
 * Eligible Academy course catalog for the seller hub.
 *
 * Authoritative source is Core RPC `csp_list_eligible_academy_courses`.
 * Missing Core payload fails closed. Do not invent an operational fallback catalog.
 */
import { COMPANY_CONFIG } from "@/lib/company/company.config";
import { resolveAcademyCatalogTitle } from "./product-labels";

export type EligibleAcademyCourseIssuer = {
  kind: "platform" | "company";
  legalName: string;
  organizationNumber: string | null;
  country: string | null;
  logoUrl: string | null;
};

export type EligibleAcademyCourse = {
  /** Stable course key from Core. */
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
  source: "core_rpc";
};

export type EligibleAcademyCatalogResult = {
  ready: boolean;
  courses: EligibleAcademyCourse[];
  /** Always false after Core catalog is the only operational source. */
  usingFallback: boolean;
  error: string | null;
};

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
 * Build catalog for hub from the Core RPC payload.
 * Without a Core payload the catalog is unavailable.
 */
export function buildEligibleAcademyCatalog(input: {
  locale: string;
  blurbs?: Record<string, string>;
  corePayload?: unknown;
}): EligibleAcademyCatalogResult {
  if (input.corePayload == null) {
    return {
      ready: false,
      courses: [],
      usingFallback: false,
      error: "catalog_unavailable",
    };
  }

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
  if (!list) {
    return {
      ready: false,
      courses: [],
      usingFallback: false,
      error: "catalog_unavailable",
    };
  }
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

/** RPC name Agent 1 must implement (security definer, partner-scoped, published only). */
export const CSP_LIST_ELIGIBLE_ACADEMY_COURSES_RPC = "csp_list_eligible_academy_courses" as const;
