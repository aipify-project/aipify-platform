/**
 * Human-readable payment-operations audit presentation.
 * Never dump raw JSON or secret-bearing values into primary UI.
 */

const SENSITIVE_KEY =
  /(secret|token|password|api[_-]?key|authorization|credential|private)/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function formatPrimitive(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "—";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return "—";
    if (trimmed.length > 120) return `${trimmed.slice(0, 117)}…`;
    return trimmed;
  }
  return "—";
}

/** Flatten one level of before/after maps into business-readable lines. */
export function formatAuditChangeLines(
  value: Record<string, unknown> | null | undefined,
): string[] {
  if (!value || Object.keys(value).length === 0) return [];
  const lines: string[] = [];
  for (const [rawKey, rawVal] of Object.entries(value)) {
    const key = rawKey.trim();
    if (!key) continue;
    if (SENSITIVE_KEY.test(key)) {
      lines.push(`${key}: [masked]`);
      continue;
    }
    if (isPlainObject(rawVal)) {
      const nested = Object.entries(rawVal)
        .slice(0, 6)
        .map(([nk, nv]) =>
          SENSITIVE_KEY.test(nk) ? `${nk}=[masked]` : `${nk}=${formatPrimitive(nv)}`,
        )
        .join(", ");
      lines.push(`${key}: ${nested || "—"}`);
      continue;
    }
    if (Array.isArray(rawVal)) {
      lines.push(`${key}: ${rawVal.length} item(s)`);
      continue;
    }
    lines.push(`${key}: ${formatPrimitive(rawVal)}`);
  }
  return lines.slice(0, 12);
}

export function summarizeAuditChange(
  value: Record<string, unknown> | null | undefined,
  emptyLabel: string,
): string {
  const lines = formatAuditChangeLines(value);
  return lines.length > 0 ? lines.join(" · ") : emptyLabel;
}
