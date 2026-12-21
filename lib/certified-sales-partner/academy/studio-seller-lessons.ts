/**
 * Maps linked Academy Studio modules onto seller lesson presentation.
 * Returns null until Core adoption has stored lesson_id modules.
 */
import { LOCALES, type Locale } from "@/lib/i18n/config";
import type { CspAcademyLesson, CspAcademyProductId, CspLocaleBlock } from "./types";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function localeBlockFrom(raw: unknown, fallback: string): CspLocaleBlock {
  const row = asRecord(raw);
  const en = typeof row.en === "string" && row.en.trim() ? row.en : fallback;
  const block = {} as Record<Locale, string>;
  for (const locale of LOCALES) {
    const value = row[locale];
    block[locale] = typeof value === "string" && value.trim() ? value : en;
  }
  return block;
}

function paragraphsFromBody(body: string, localeBlocks: unknown): CspLocaleBlock[] {
  const bodies = asRecord(localeBlocks);
  const english = typeof bodies.en === "string" && bodies.en.trim() ? bodies.en : body;
  const englishParts = english.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean);
  if (englishParts.length === 0) return [];
  return englishParts.map((enPart, index) => {
    const block = {} as Record<Locale, string>;
    for (const locale of LOCALES) {
      const localized = typeof bodies[locale] === "string" ? String(bodies[locale]) : english;
      const parts = localized.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean);
      block[locale] = parts[index] || enPart;
    }
    return block;
  });
}

export function lessonsFromStudioModules(input: {
  productId: CspAcademyProductId;
  modules: Array<{ module_order?: number | null; title?: string | null; content?: unknown }>;
}): CspAcademyLesson[] | null {
  const lessons: CspAcademyLesson[] = [];
  for (const moduleRow of input.modules) {
    const content = asRecord(moduleRow.content);
    const lessonId = typeof content.lesson_id === "string" ? content.lesson_id.trim() : "";
    const title = typeof moduleRow.title === "string" ? moduleRow.title.trim() : "";
    const body = typeof content.body === "string" ? content.body : "";
    if (!lessonId || !title) continue;
    const paragraphs = paragraphsFromBody(body, content.bodies);
    if (paragraphs.length === 0) continue;
    lessons.push({
      id: lessonId,
      productId: input.productId,
      order: typeof moduleRow.module_order === "number" ? moduleRow.module_order : lessons.length + 1,
      title: localeBlockFrom(content.titles, title),
      body: paragraphs,
      containsPlannedCatalogFacts: content.contains_planned_catalog_facts === true,
    });
  }
  if (lessons.length === 0) return null;
  return lessons.sort((a, b) => a.order - b.order);
}
