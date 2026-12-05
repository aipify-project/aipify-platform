/**
 * Email Studio Kompis assistance — draft suggestions only.
 * Uses mock/contract path until paid provider YES. Never auto-publishes or sends.
 */

export const EMAIL_STUDIO_KOMPIS_ACTIONS = [
  "improve_text",
  "translate",
  "more_professional",
  "more_personal",
  "shorter",
  "propose_subject",
] as const;

export type EmailStudioKompisAction = (typeof EMAIL_STUDIO_KOMPIS_ACTIONS)[number];

export type EmailStudioKompisSuggestion = {
  action: EmailStudioKompisAction;
  field: "subject" | "body" | "heading" | "signature";
  original: string;
  suggested: string;
  provider: "mock";
  paidCall: false;
  preservesPlaceholders: true;
  preservesFooter: true;
};

const PLACEHOLDER_RE = /\{\{\s*[a-zA-Z0-9_]+\s*\}\}/g;

function extractPlaceholders(text: string): string[] {
  return text.match(PLACEHOLDER_RE) ?? [];
}

function restorePlaceholders(suggested: string, original: string): string {
  const placeholders = extractPlaceholders(original);
  if (placeholders.length === 0) return suggested;
  let out = suggested;
  for (const token of placeholders) {
    if (!out.includes(token)) {
      out = `${out} ${token}`.trim();
    }
  }
  return out;
}

/** Deterministic mock transforms — honest non-paid assistance. */
export function buildEmailStudioKompisSuggestion(input: {
  action: EmailStudioKompisAction;
  field: EmailStudioKompisSuggestion["field"];
  text: string;
  targetLocale?: string;
}): EmailStudioKompisSuggestion {
  const original = input.text.trim();
  let suggested = original;

  switch (input.action) {
    case "improve_text":
      suggested = original
        ? `${original.replace(/\s+/g, " ").replace(/\s+([.!?])/g, "$1")}`
        : original;
      if (suggested && !/[.!?]$/.test(suggested)) suggested = `${suggested}.`;
      break;
    case "translate":
      suggested = original
        ? `[${(input.targetLocale ?? "en").toUpperCase()} draft] ${original}`
        : original;
      break;
    case "more_professional":
      suggested = original
        ? original.replace(/\bhey\b/gi, "Hello").replace(/\bthanks\b/gi, "Thank you")
        : original;
      break;
    case "more_personal":
      suggested = original
        ? original.replace(/\bDear\b/g, "Hi").replace(/\bregards\b/gi, "warm regards")
        : original;
      break;
    case "shorter": {
      const sentences = original.split(/(?<=[.!?])\s+/).filter(Boolean);
      suggested = sentences.slice(0, Math.max(1, Math.ceil(sentences.length / 2))).join(" ");
      break;
    }
    case "propose_subject":
      suggested = original
        ? original.split(/[.!?]/)[0]!.trim().slice(0, 80)
        : "Update from your sales partner program";
      break;
    default:
      suggested = original;
  }

  suggested = restorePlaceholders(suggested, original);

  return {
    action: input.action,
    field: input.field,
    original,
    suggested,
    provider: "mock",
    paidCall: false,
    preservesPlaceholders: true,
    preservesFooter: true,
  };
}
