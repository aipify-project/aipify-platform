/**
 * SERVER-ONLY: canonical Academy questions from csp_academy_questions.
 * Public reads never select answer_key. Practice/submit scoring stays on the server.
 * Does not create a parallel question database.
 */
import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import type { CspExamOptionId } from "./types";
import {
  answerKeyCorrect,
  companyQuestionId,
  parseCompanyQuestionRef,
  publicQuestionFromCoreRow,
  type CorePublicExamQuestion,
} from "./core-question-parse";
import { resolveAcademyCatalogTitle } from "./product-labels";

export type { CorePublicExamQuestion };
export {
  companyQuestionId,
  parseCompanyQuestionRef,
  publicQuestionFromCoreRow,
};

const OPTION_IDS: readonly CspExamOptionId[] = ["a", "b", "c", "d"];

function courseTitleFromBlocks(blocks: unknown, productKey: string, courseKey?: string | null): string {
  if (blocks && typeof blocks === "object" && !Array.isArray(blocks)) {
    const map = blocks as Record<string, unknown>;
    const localized = map.en ?? map.no;
    if (typeof localized === "string" && localized.trim()) {
      return resolveAcademyCatalogTitle({
        title: localized.trim(),
        productKey,
        courseKey,
        locale: "en",
      });
    }
  }
  return resolveAcademyCatalogTitle({
    title: productKey,
    productKey,
    courseKey,
    locale: "en",
  });
}

export async function loadPublishedCoreCourse(input: {
  courseKey?: string | null;
  productKey?: string | null;
  /** Public verification may resolve issued certificates after a course is unpublished. */
  publishedOnly?: boolean;
}): Promise<{
  id: string;
  courseKey: string;
  productKey: string;
  issuerKind: string;
  issuerOrganizationId: string | null;
  passScore: number;
  title: string;
} | null> {
  try {
    const admin = createServiceRoleClient();
    if (!input.courseKey && !input.productKey) return null;
    const publishedOnly = input.publishedOnly !== false;
    let course: Record<string, unknown> | null = null;
    if (input.courseKey) {
      let query = admin
        .from("csp_academy_courses")
        .select(
          "id, course_key, product_id, issuer_kind, issuer_organization_id, pass_score, published, title_blocks",
        )
        .eq("course_key", input.courseKey);
      if (publishedOnly) query = query.eq("published", true);
      const { data } = await query.maybeSingle();
      course = data;
    }
    if (!course?.id) {
      if (!input.productKey) return null;
      const { data: product } = await admin
        .from("csp_sales_products")
        .select("id, product_key")
        .eq("product_key", input.productKey)
        .maybeSingle();
      if (!product?.id) return null;
      let byProductQuery = admin
        .from("csp_academy_courses")
        .select(
          "id, course_key, product_id, issuer_kind, issuer_organization_id, pass_score, published, title_blocks",
        )
        .eq("product_id", product.id);
      if (publishedOnly) byProductQuery = byProductQuery.eq("published", true);
      const { data: byProduct } = await byProductQuery.maybeSingle();
      if (!byProduct?.id) return null;
      return {
        id: byProduct.id,
        courseKey: String(byProduct.course_key),
        productKey: String(product.product_key),
        issuerKind: String(byProduct.issuer_kind ?? "platform"),
        issuerOrganizationId:
          typeof byProduct.issuer_organization_id === "string"
            ? byProduct.issuer_organization_id
            : null,
        passScore: typeof byProduct.pass_score === "number" ? byProduct.pass_score : Number.NaN,
        title: courseTitleFromBlocks(
          byProduct.title_blocks,
          String(product.product_key),
          String(byProduct.course_key),
        ),
      };
    }

    let productKey = input.productKey?.trim() || "";
    if (!productKey && typeof course.product_id === "string") {
      const { data: product } = await admin
        .from("csp_sales_products")
        .select("product_key")
        .eq("id", course.product_id)
        .maybeSingle();
      productKey = typeof product?.product_key === "string" ? product.product_key : "";
    }
    if (!productKey) productKey = String(course.course_key);

    return {
      id: String(course.id),
      courseKey: String(course.course_key),
      productKey,
      issuerKind: String(course.issuer_kind ?? "platform"),
      issuerOrganizationId:
        typeof course.issuer_organization_id === "string" ? course.issuer_organization_id : null,
      passScore: typeof course.pass_score === "number" ? course.pass_score : Number.NaN,
      title: courseTitleFromBlocks(course.title_blocks, productKey, String(course.course_key)),
    };
  } catch {
    return null;
  }
}

/** Public exam questions — no answer keys. */
export async function loadCorePublicExamQuestions(
  courseId: string,
  locale: string,
): Promise<CorePublicExamQuestion[]> {
  const admin = createServiceRoleClient();
  const { data, error } = await admin
    .from("csp_academy_questions")
    .select("id, position, question_blocks")
    .eq("course_id", courseId)
    .order("position", { ascending: true });
  if (error || !Array.isArray(data)) return [];
  return data
    .map((row) =>
      publicQuestionFromCoreRow(
        {
          id: String(row.id),
          position: typeof row.position === "number" ? row.position : 0,
          question_blocks: row.question_blocks,
        },
        locale,
      ),
    )
    .filter((row): row is CorePublicExamQuestion => Boolean(row))
    .map((row) => ({ ...row, id: companyQuestionId(row.position, row.id) }));
}

export async function checkCorePracticeAnswer(input: {
  courseId: string;
  questionId: string;
  selectedOptionId: string;
}): Promise<
  | { correct: boolean; correctOptionId: CspExamOptionId }
  | { error: string }
> {
  const selected = input.selectedOptionId.trim().toLowerCase();
  if (!OPTION_IDS.includes(selected as CspExamOptionId)) {
    return { error: "invalid_option_id" };
  }
  const ref = parseCompanyQuestionRef(input.questionId);
  const admin = createServiceRoleClient();
  let query = admin
    .from("csp_academy_questions")
    .select("id, position, answer_key")
    .eq("course_id", input.courseId);
  if (ref.uuid) query = query.eq("id", ref.uuid);
  else if (ref.position) query = query.eq("position", ref.position);
  else return { error: "invalid_question_id" };

  const { data, error } = await query.maybeSingle();
  if (error || !data) return { error: "unknown_question" };
  const correctOptionId = answerKeyCorrect(data.answer_key);
  if (!correctOptionId) return { error: "answer_key_unavailable" };
  return { correct: selected === correctOptionId, correctOptionId };
}

export function toCoreAnswersFromCompanyIds(
  answers: ReadonlyMap<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, option] of answers) {
    const ref = parseCompanyQuestionRef(id);
    if (ref.position) out[String(ref.position)] = option;
    else if (ref.uuid) out[ref.uuid] = option;
  }
  return out;
}
