/**
 * SERVER-ONLY — unified answer-key resolution for all Academy products.
 * Never import from client components.
 */
import { KOMPIS_BEDRIFT_ANSWER_KEY } from "./kompis-bedrift-answer-key";
import { KOMPIS_WEB_ANSWER_KEY } from "./kompis-web-answer-key";
import { SALES_PARTNER_ANSWER_KEY } from "./sales-partner-answer-key";
import type { CspAcademyProductId } from "./types";
import type { CspExamOptionId } from "./types";

const KEYS: Readonly<Record<CspAcademyProductId, Readonly<Record<string, CspExamOptionId>>>> = {
  kompis_web: KOMPIS_WEB_ANSWER_KEY,
  kompis_bedrift: KOMPIS_BEDRIFT_ANSWER_KEY,
  sales_partner: SALES_PARTNER_ANSWER_KEY,
};

/**
 * Returns the answer key restricted to the questions of one exam variant.
 * Throws if a question id has no key (fail closed).
 */
export function getAnswerKeyForQuestions(
  questionIds: readonly string[],
  productId: CspAcademyProductId = "kompis_web",
): Record<string, string> {
  const source = KEYS[productId];
  if (!source) throw new Error(`csp_academy_answer_key_product_unknown:${productId}`);
  const out: Record<string, string> = {};
  for (const id of questionIds) {
    const correct = source[id];
    if (!correct) throw new Error(`csp_academy_answer_key_missing:${id}`);
    out[id] = correct;
  }
  return out;
}

export { KOMPIS_WEB_ANSWER_KEY, KOMPIS_BEDRIFT_ANSWER_KEY, SALES_PARTNER_ANSWER_KEY };
