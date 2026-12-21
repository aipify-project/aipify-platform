/**
 * Honest Studio exam-count display.
 * Configured count is a stored positive integer.
 * NULL / 0 follow the live Core draw contract; they are not a configured exam size.
 * Legacy Core draw for stored 0 is documented separately and is not shown as configured.
 */

export type AcademyExamCountDisplay =
  | { kind: "configured"; count: number }
  | { kind: "not_configured" }
  | { kind: "unverified" };

export function academyStudioConfiguredExamCount(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (!Number.isInteger(value) || value < 1) return null;
  return value;
}

export function academyStudioExamCountDisplay(input: {
  storedStudioCount: unknown;
  storedCoreCount?: unknown;
}): AcademyExamCountDisplay {
  const studio = academyStudioConfiguredExamCount(input.storedStudioCount);
  if (studio != null) return { kind: "configured", count: studio };
  const core = academyStudioConfiguredExamCount(input.storedCoreCount);
  if (core != null) return { kind: "configured", count: core };
  if (input.storedStudioCount == null || input.storedStudioCount === 0) {
    return { kind: "not_configured" };
  }
  return { kind: "unverified" };
}

/**
 * Live Core draw used by seller exams while stored count is 0.
 * This is not a configured Studio exam count and must not be written back as one.
 */
export function academyLegacyIssuedDrawCount(input: {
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
