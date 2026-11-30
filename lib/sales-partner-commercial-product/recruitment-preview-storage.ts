/**
 * Full-page recruitment operator preview — same-origin only.
 * sessionStorage is per-tab (Safari private + window.open fails).
 * Use localStorage with TTL + opener postMessage fallback.
 */

export const RECRUITMENT_PREVIEW_STORAGE_KEY = "aipify.sp.recruitment.preview.v1" as const;
export const RECRUITMENT_PREVIEW_MESSAGE_TYPE = "aipify.sp.recruitment.preview.v1" as const;
/** Preview payloads expire after 30 minutes. */
export const RECRUITMENT_PREVIEW_TTL_MS = 30 * 60 * 1000;

export type RecruitmentPreviewEnvelope = {
  v: 1;
  savedAt: number;
  model: unknown;
};

export function wrapRecruitmentPreviewModel(model: unknown): RecruitmentPreviewEnvelope {
  return { v: 1, savedAt: Date.now(), model };
}

export function readRecruitmentPreviewEnvelope(
  raw: string | null,
  nowMs: number = Date.now(),
): unknown | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as RecruitmentPreviewEnvelope | Record<string, unknown>;
    if (
      parsed &&
      typeof parsed === "object" &&
      "v" in parsed &&
      (parsed as RecruitmentPreviewEnvelope).v === 1 &&
      typeof (parsed as RecruitmentPreviewEnvelope).savedAt === "number"
    ) {
      const env = parsed as RecruitmentPreviewEnvelope;
      if (nowMs - env.savedAt > RECRUITMENT_PREVIEW_TTL_MS) return null;
      return env.model ?? null;
    }
    // Legacy unwrapped sessionStorage payload
    return parsed;
  } catch {
    return null;
  }
}

export function writeRecruitmentPreviewToLocalStorage(model: unknown): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    localStorage.setItem(
      RECRUITMENT_PREVIEW_STORAGE_KEY,
      JSON.stringify(wrapRecruitmentPreviewModel(model)),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearRecruitmentPreviewStorage(): void {
  try {
    localStorage?.removeItem(RECRUITMENT_PREVIEW_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  try {
    sessionStorage?.removeItem(RECRUITMENT_PREVIEW_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
