/**
 * Parse Core grounded completion payloads for authenticated Kompis.
 * Presentation-safe leaf — no server-only / secrets.
 */

function extractJsonObjectText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return trimmed;
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) return trimmed.slice(start, end + 1);
  return trimmed;
}

/** Extract customer-facing answer from Core grounded JSON (or plain text fallback). */
export function extractGroundedAskAnswerText(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(extractJsonObjectText(trimmed)) as Record<string, unknown>;
    const answer =
      typeof parsed.answer === "string"
        ? parsed.answer.trim()
        : typeof parsed.text === "string"
          ? parsed.text.trim()
          : "";
    if (answer) return answer.slice(0, 4000);
  } catch {
    // Plain text completions are acceptable when the provider omits JSON.
  }
  if (trimmed.startsWith("{") && trimmed.includes('"answer"')) {
    return null;
  }
  return trimmed.slice(0, 4000);
}
