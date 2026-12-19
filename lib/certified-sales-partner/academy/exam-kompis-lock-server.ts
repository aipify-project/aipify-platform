/**
 * Next.js cookie + Core exam-session helpers for Academy exam Kompis pause.
 * Server-only — do not import from client components.
 *
 * Prefer Core `csp_*_academy_exam_session` when applied; keep HMAC cookie as
 * same-browser secondary gate. Companion checks Core first so clearing the
 * cookie cannot bypass an active Core session.
 */
import "server-only";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildExamKompisLockPayload,
  CSP_EXAM_KOMPIS_LOCK_COOKIE,
  CSP_EXAM_KOMPIS_LOCK_REASON,
  examKompisLockCookieOptions,
  readExamKompisLock,
  sealExamKompisLock,
  type CspExamKompisLockCheck,
  type CspExamKompisLockPayload,
} from "./exam-kompis-lock";
import {
  beginCoreExamSession,
  coreSessionToLockPayload,
  coreSessionToLockPayloadResolved,
  endCoreExamSession,
  getCoreExamSessionForAuth,
} from "./exam-session-core";

export async function getExamKompisLockForUser(userId: string): Promise<CspExamKompisLockCheck> {
  const core = await getCoreExamSessionForAuth(userId);
  if (core.available && core.active) {
    return {
      active: true,
      reason: CSP_EXAM_KOMPIS_LOCK_REASON,
      payload: await coreSessionToLockPayloadResolved(userId, core),
    };
  }

  const store = await cookies();
  const raw = store.get(CSP_EXAM_KOMPIS_LOCK_COOKIE)?.value ?? null;
  return readExamKompisLock(raw, userId);
}

export async function activateExamKompisLock(input: {
  userId: string;
  productKey: string;
  courseKey: string;
  mode: "practice" | "certification";
  /** Authenticated partner client — required to begin Core session (auth.uid()). */
  supabase?: SupabaseClient;
}): Promise<
  | {
      ok: true;
      payload: CspExamKompisLockPayload;
      issuedPositions: number[];
      sessionId: string | null;
    }
  | { ok: false; error: string }
> {
  let payload = buildExamKompisLockPayload(input);
  let issuedPositions: number[] = [];
  let sessionId: string | null = null;

  if (input.supabase && input.mode === "certification") {
    const existing = await getCoreExamSessionForAuth(input.userId);
    if (
      existing.available &&
      existing.active &&
      existing.mode === "certification" &&
      existing.productKey === input.productKey &&
      existing.issuedPositions.length > 0
    ) {
      payload = coreSessionToLockPayload(input.userId, existing, input.courseKey);
      issuedPositions = existing.issuedPositions;
      sessionId = existing.sessionId;
    } else {
      const coreBegin = await beginCoreExamSession(input.supabase, {
        courseKey: input.courseKey,
        productKey: input.productKey,
        mode: input.mode,
      });
      if (!coreBegin.ok) {
        // Fail closed when Core is present but rejected the begin; cookie-only when RPC absent.
        if (!coreBegin.rpcUnavailable) {
          return { ok: false, error: coreBegin.error };
        }
      } else {
        payload = coreSessionToLockPayload(input.userId, coreBegin.session, input.courseKey);
        issuedPositions = coreBegin.session.issuedPositions;
        sessionId = coreBegin.session.sessionId;
      }
    }
  }

  const sealed = sealExamKompisLock(payload);
  if (!sealed) {
    return { ok: false, error: "exam_lock_secret_missing" };
  }
  const store = await cookies();
  store.set(CSP_EXAM_KOMPIS_LOCK_COOKIE, sealed, examKompisLockCookieOptions(payload.expiresAt));
  return { ok: true, payload, issuedPositions, sessionId };
}

export async function clearExamKompisLock(
  supabase?: SupabaseClient,
  reason: "submitted" | "abandoned" | "expired" = "submitted",
): Promise<void> {
  if (supabase) {
    await endCoreExamSession(supabase, reason);
  }
  const store = await cookies();
  store.set(CSP_EXAM_KOMPIS_LOCK_COOKIE, "", {
    ...examKompisLockCookieOptions(Date.now() - 60_000),
    maxAge: 0,
  });
}

/** Attach Set-Cookie on a NextResponse when cookies() mutation is unavailable. */
export function applyExamKompisLockToResponse(
  response: NextResponse,
  payload: CspExamKompisLockPayload,
): boolean {
  const sealed = sealExamKompisLock(payload);
  if (!sealed) return false;
  response.cookies.set(CSP_EXAM_KOMPIS_LOCK_COOKIE, sealed, examKompisLockCookieOptions(payload.expiresAt));
  return true;
}

export function clearExamKompisLockOnResponse(response: NextResponse): void {
  response.cookies.set(CSP_EXAM_KOMPIS_LOCK_COOKIE, "", {
    ...examKompisLockCookieOptions(Date.now() - 60_000),
    maxAge: 0,
  });
}

/**
 * Reject companion chat when the authenticated user has an active exam lock.
 * Call immediately after auth, before retrieval / model / enqueue.
 */
export async function assertCompanionAllowedDuringExam(userId: string): Promise<
  | { allowed: true }
  | {
      allowed: false;
      reason: typeof CSP_EXAM_KOMPIS_LOCK_REASON;
      status: 423;
      payload: CspExamKompisLockPayload;
    }
> {
  const check = await getExamKompisLockForUser(userId);
  if (!check.active) return { allowed: true };
  return {
    allowed: false,
    reason: check.reason,
    status: 423,
    payload: check.payload,
  };
}

/**
 * Best-effort cancel of in-flight companion queue items for the session user
 * so answers started before the exam lock do not complete.
 * Uses service-role only when available; otherwise no-op (enqueue gate still applies).
 */
export async function cancelPendingCompanionQueueForExamUser(
  _supabase: SupabaseClient,
  authUserId: string,
): Promise<{ cancelled: number }> {
  try {
    const { createServiceRoleClient } = await import("@/lib/supabase/service-role");
    const admin = createServiceRoleClient();
    const { data: appUser } = await admin
      .from("users")
      .select("id")
      .eq("auth_user_id", authUserId)
      .maybeSingle();
    const appUserId =
      appUser && typeof (appUser as { id?: unknown }).id === "string"
        ? (appUser as { id: string }).id
        : null;
    if (!appUserId) return { cancelled: 0 };

    const { data, error } = await admin
      .from("companion_message_queue")
      .select("id")
      .eq("user_id", appUserId)
      .in("status", ["waiting", "processing"])
      .limit(50);
    if (error || !Array.isArray(data)) return { cancelled: 0 };

    let cancelled = 0;
    for (const row of data) {
      const id = typeof (row as { id?: unknown }).id === "string" ? (row as { id: string }).id : null;
      if (!id) continue;
      const { error: cancelError } = await admin.rpc("cancel_companion_queue_item", {
        p_queue_id: id,
      });
      if (!cancelError) cancelled += 1;
    }
    return { cancelled };
  } catch {
    return { cancelled: 0 };
  }
}

export { CSP_EXAM_KOMPIS_LOCK_COOKIE, CSP_EXAM_KOMPIS_LOCK_REASON };
