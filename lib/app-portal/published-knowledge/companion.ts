import type { PlatformKnowledgeAnswer } from "@/lib/companion-platform-knowledge/types";
import { listPublishedAppKnowledgeFromCore } from "./load";
import type { AppPublishedKnowledgeItem } from "./types";

function articleHref(item: AppPublishedKnowledgeItem): string {
  return `/app/support/knowledge/${encodeURIComponent(item.id)}`;
}

function markedSummary(
  item: AppPublishedKnowledgeItem,
  missingTranslationLabel: string,
  originalMarkedLabel: string,
): string {
  const summary = item.summary.trim() || item.title;
  if (!item.translation_missing) return summary;
  const original = item.original_locale ? ` (${item.original_locale})` : "";
  return `${missingTranslationLabel} ${originalMarkedLabel}${original}. ${summary}`;
}

export async function overlayPublishedAppKnowledgeAnswer(input: {
  query: string;
  locale: string;
  answer: PlatformKnowledgeAnswer;
  knowledgeCenterLabel: string;
  missingTranslationLabel: string;
  originalMarkedLabel: string;
}): Promise<PlatformKnowledgeAnswer> {
  const query = input.query.trim();
  if (!query) return input.answer;

  let items: AppPublishedKnowledgeItem[] = [];
  try {
    const list = await listPublishedAppKnowledgeFromCore({
      locale: input.locale,
      limit: 50,
      offset: 0,
    });
    const tokens = query
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((token) => token.length >= 3);
    items = list.items
      .map((item) => {
        const haystack = `${item.title} ${item.summary} ${item.category_key ?? ""}`.toLowerCase();
        const score = tokens.reduce(
          (total, token) => (haystack.includes(token) ? total + 1 : total),
          0,
        );
        return { item, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, 3)
      .map((entry) => entry.item);
  } catch {
    return input.answer;
  }

  const primary = items[0];
  if (!primary) return input.answer;

  const sources = [
    ...input.answer.sources,
    ...items.map((item) => ({
      id: item.id,
      label: item.title,
      kind: "knowledge_center" as const,
      href: articleHref(item),
    })),
  ];
  const actions = [
    {
      labelKey: "customerApp.portalStructure.knowledge.title",
      label: input.knowledgeCenterLabel,
      href: articleHref(primary),
      routeKey: "knowledgeCenter",
      variant: "secondary" as const,
    },
    ...input.answer.actions,
  ];

  const shouldReplace =
    input.answer.confidence === "low" || input.answer.source === "fallback";
  if (!shouldReplace) {
    return {
      ...input.answer,
      sources,
      actions,
    };
  }

  return {
    ...input.answer,
    title: primary.title,
    directAnswer: markedSummary(
      primary,
      input.missingTranslationLabel,
      input.originalMarkedLabel,
    ),
    explanation: primary.summary.trim() || input.answer.explanation,
    source: "knowledge_center",
    sourceId: primary.id,
    confidence: "moderate",
    sources,
    actions,
    showSupportEscalation: true,
  };
}
