/**
 * Canonical Academy question_blocks parser — client-safe, no answer keys.
 * Tolerates locales maps, locale arrays, and string option arrays.
 */
import type { CspExamOptionId } from "./types";

const OPTION_IDS: readonly CspExamOptionId[] = ["a", "b", "c", "d"];
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CorePublicExamQuestion = {
  id: string;
  position: number;
  prompt: string;
  options: { id: CspExamOptionId; text: string }[];
};

function rec(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function optionIdFromIndex(index: number): CspExamOptionId | null {
  return OPTION_IDS[index] ?? null;
}

function parseOptions(raw: unknown): { id: CspExamOptionId; text: string }[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item, index) => {
        if (typeof item === "string" && item.trim()) {
          const id = optionIdFromIndex(index);
          return id ? { id, text: item.trim() } : null;
        }
        const row = rec(item);
        const idRaw = asString(row.id).toLowerCase();
        const id = OPTION_IDS.includes(idRaw as CspExamOptionId)
          ? (idRaw as CspExamOptionId)
          : optionIdFromIndex(index);
        const text = asString(row.text) || asString(row.label) || asString(row.option);
        return id && text ? { id, text } : null;
      })
      .filter((row): row is { id: CspExamOptionId; text: string } => Boolean(row));
  }
  const obj = rec(raw);
  return OPTION_IDS.map((id) => {
    const text = asString(obj[id]);
    return text ? { id, text } : null;
  }).filter((row): row is { id: CspExamOptionId; text: string } => Boolean(row));
}

function localeBlock(blocks: unknown, locale: string): Record<string, unknown> {
  const root = rec(blocks);
  const locales = root.locales;
  if (locales && typeof locales === "object" && !Array.isArray(locales)) {
    const map = locales as Record<string, unknown>;
    return rec(map[locale] ?? map.en ?? map.no);
  }
  if (Array.isArray(locales)) {
    const match =
      locales.find((item) => asString(rec(item).locale) === locale) ??
      locales.find((item) => asString(rec(item).locale) === "en") ??
      locales[0];
    return rec(match);
  }
  if (root[locale] || root.en) return rec(root[locale] ?? root.en);
  return root;
}

export function publicQuestionFromCoreRow(
  row: { id: string; position: number; question_blocks: unknown },
  locale: string,
): CorePublicExamQuestion | null {
  const block = localeBlock(row.question_blocks, locale);
  const prompt =
    asString(block.prompt) ||
    asString(block.question) ||
    asString(block.text) ||
    asString(rec(row.question_blocks).prompt);
  const options = parseOptions(block.options ?? rec(row.question_blocks).options);
  if (!prompt || options.length < 2) return null;
  return { id: row.id, position: row.position, prompt, options };
}

export function companyQuestionId(position: number, uuid: string): string {
  if (Number.isInteger(position) && position > 0) {
    return `cq_${String(position).padStart(2, "0")}`;
  }
  return uuid;
}

export function parseCompanyQuestionRef(
  questionId: string,
): { position: number | null; uuid: string | null } {
  const id = questionId.trim();
  const pos = /^cq_(\d{2,3})$/.exec(id);
  if (pos) return { position: Number.parseInt(pos[1], 10), uuid: null };
  if (UUID_RE.test(id)) return { position: null, uuid: id.toLowerCase() };
  return { position: null, uuid: null };
}

export function answerKeyCorrect(answerKey: unknown): CspExamOptionId | null {
  if (typeof answerKey === "string") {
    const value = answerKey.trim().toLowerCase();
    return OPTION_IDS.includes(value as CspExamOptionId) ? (value as CspExamOptionId) : null;
  }
  const obj = rec(answerKey);
  const correct = asString(obj.correct).toLowerCase();
  return OPTION_IDS.includes(correct as CspExamOptionId) ? (correct as CspExamOptionId) : null;
}
