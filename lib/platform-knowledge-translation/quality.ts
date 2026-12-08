export type KnowledgeTranslationQualityIssue = {
  code:
    | "empty_title"
    | "empty_body"
    | "copied_source"
    | "truncated"
    | "placeholder_lost"
    | "number_changed";
  field: "title" | "body";
};

const PLACEHOLDER = /(\{\{[^}]+\}\}|\{[a-zA-Z0-9_.]+\}|%[sd])/g;

export function validateTranslatedKnowledgeFields(input: {
  sourceTitle: string;
  sourceBody: string;
  translatedTitle: string;
  translatedBody: string;
}): KnowledgeTranslationQualityIssue[] {
  const issues: KnowledgeTranslationQualityIssue[] = [];
  const title = input.translatedTitle.trim();
  const body = input.translatedBody.trim();

  if (!title) issues.push({ code: "empty_title", field: "title" });
  if (!body) issues.push({ code: "empty_body", field: "body" });

  if (
    title &&
    title === input.sourceTitle.trim() &&
    body &&
    body === input.sourceBody.trim()
  ) {
    issues.push({ code: "copied_source", field: "body" });
  }

  if (
    input.sourceBody.trim().length > 80 &&
    body.length > 0 &&
    body.length < input.sourceBody.trim().length * 0.35
  ) {
    issues.push({ code: "truncated", field: "body" });
  }

  const sourcePlaceholders = input.sourceBody.match(PLACEHOLDER) ?? [];
  for (const token of sourcePlaceholders) {
    if (!body.includes(token) && !title.includes(token)) {
      issues.push({ code: "placeholder_lost", field: "body" });
      break;
    }
  }

  const sourceNumbers = input.sourceBody.match(/\d+(?:[.,]\d+)?/g) ?? [];
  const bodyNumbers = body.match(/\d+(?:[.,]\d+)?/g) ?? [];
  if (sourceNumbers.length > 0 && sourceNumbers.join("|") !== bodyNumbers.join("|")) {
    // Soft flag — numbers may legitimately localize separators; keep as review signal.
    if (sourceNumbers.length !== bodyNumbers.length) {
      issues.push({ code: "number_changed", field: "body" });
    }
  }

  return issues;
}
