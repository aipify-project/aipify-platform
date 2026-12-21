/**
 * Issued Academy exam size from stored course metadata and the live question bank.
 * Matches Core `_csp_academy_issued_question_count` without exposing answers.
 */
export function issuedAcademyExamQuestionCount(input: {
  productKey: string;
  storedCount: number;
  bankCount: number;
}): number {
  const bank = Math.max(0, Math.floor(input.bankCount));
  const stored = Math.max(0, Math.floor(input.storedCount));
  if (bank < 1) return stored;
  if (stored > 0) return Math.min(stored, bank);
  if (input.productKey.trim().toLowerCase() === "kompis_web") {
    return Math.min(15, bank);
  }
  return bank;
}
