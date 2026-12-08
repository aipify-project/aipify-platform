import { validateTranslatedKnowledgeFields } from "./quality";

/**
 * Deterministic mock translator for CI / Staging fixtures.
 * Never used for Production mass runs. Marks output clearly as mock draft.
 */
export function mockTranslateKnowledgeUnit(input: {
  sourceTitle: string;
  sourceBody: string;
  targetLocale: string;
}): {
  title: string;
  body: string;
  issues: ReturnType<typeof validateTranslatedKnowledgeFields>;
} {
  const title = `[${input.targetLocale}] ${input.sourceTitle}`.trim();
  const body = `[${input.targetLocale} draft]\n\n${input.sourceBody}`.trim();
  const issues = validateTranslatedKnowledgeFields({
    sourceTitle: input.sourceTitle,
    sourceBody: input.sourceBody,
    translatedTitle: title,
    translatedBody: body,
  });
  return { title, body, issues };
}
