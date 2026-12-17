/**
 * SERVER-ONLY entry point for the CSP Academy answer keys and practice rationales.
 * Import path for server code: `@/lib/certified-sales-partner/academy/server`.
 * Never import this from client components — it is intentionally NOT exported from the public index.
 */
export {
  KOMPIS_WEB_ANSWER_KEY,
  KOMPIS_BEDRIFT_ANSWER_KEY,
  SALES_PARTNER_ANSWER_KEY,
  getAnswerKeyForQuestions,
} from "./answer-keys";

export { KOMPIS_BEDRIFT_RATIONALES } from "./kompis-bedrift-rationales";
export { SALES_PARTNER_RATIONALES } from "./sales-partner-rationales";
export { checkPracticeAnswer } from "./practice-feedback";
