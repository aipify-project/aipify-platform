/** Client-safe exam Kompis lock constants and helpers (no node:crypto). */

export const CSP_EXAM_KOMPIS_LOCK_EVENT = "aipify:csp-exam-kompis-lock" as const;
export const CSP_EXAM_KOMPIS_LOCK_REASON = "kompis_disabled_during_exam" as const;

export type CspExamKompisLockClientState = {
  active: boolean;
  reason?: string | null;
  product_key?: string;
  course_key?: string;
  expires_at?: number;
};

export function dispatchExamKompisLockEvent(state: CspExamKompisLockClientState): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(CSP_EXAM_KOMPIS_LOCK_EVENT, {
      detail: state,
    }),
  );
}

export async function fetchExamKompisLockState(): Promise<CspExamKompisLockClientState> {
  try {
    const res = await fetch("/api/certified-sales-partner/academy/exam-lock", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as {
      active?: unknown;
      reason?: unknown;
      product_key?: unknown;
      course_key?: unknown;
      expires_at?: unknown;
    };
    if (data.active === true) {
      return {
        active: true,
        reason: typeof data.reason === "string" ? data.reason : CSP_EXAM_KOMPIS_LOCK_REASON,
        product_key: typeof data.product_key === "string" ? data.product_key : undefined,
        course_key: typeof data.course_key === "string" ? data.course_key : undefined,
        expires_at: typeof data.expires_at === "number" ? data.expires_at : undefined,
      };
    }
    return { active: false, reason: null };
  } catch {
    // Network failure while checking — fail closed for integrity.
    return { active: true, reason: CSP_EXAM_KOMPIS_LOCK_REASON };
  }
}

export async function abandonExamKompisLock(): Promise<boolean> {
  try {
    const res = await fetch("/api/certified-sales-partner/academy/exam-lock", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "abandon" }),
    });
    if (!res.ok) return false;
    dispatchExamKompisLockEvent({ active: false, reason: null });
    return true;
  } catch {
    return false;
  }
}
