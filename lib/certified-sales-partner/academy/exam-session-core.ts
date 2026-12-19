/**
 * SERVER-ONLY: Core Academy exam-session RPCs (Staging/Production after YES apply).
 * Cookie lock remains a secondary APP gate; Core session is authoritative for
 * multi-device / companion worker checks via csp_get_academy_exam_session_for_auth.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { resolveCoreAcademyCourseId, resolveCoreAcademyCourseKey } from "./core-course";
import { parseIssuedPositions } from "./core-mapping";
import {
  CSP_EXAM_KOMPIS_LOCK_REASON,
  CSP_EXAM_KOMPIS_LOCK_TTL_MS,
  type CspExamKompisLockPayload,
} from "./exam-kompis-lock";

export const CSP_BEGIN_ACADEMY_EXAM_SESSION_RPC = "csp_begin_academy_exam_session" as const;
export const CSP_END_ACADEMY_EXAM_SESSION_RPC = "csp_end_academy_exam_session" as const;
export const CSP_GET_ACADEMY_EXAM_SESSION_RPC = "csp_get_academy_exam_session_for_auth" as const;

export type CoreExamSessionState =
  | { available: false; reason: "rpc_unavailable" | "error" }
  | { available: true; active: false }
  | {
      available: true;
      active: true;
      sessionId: string;
      courseId: string;
      productKey: string;
      mode: "practice" | "certification";
      startedAt: number;
      expiresAt: number;
      issuedPositions: number[];
    };

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function parseExpiresAt(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string" && raw.trim()) {
    const ms = Date.parse(raw);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

function isMissingRpcError(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes("could not find the function") ||
    (m.includes("function") && m.includes("does not exist")) ||
    m.includes("pgrst202") ||
    m.includes("42883")
  );
}

/** Service-role read of active Core session for any auth user (companion / cross-device). */
export async function getCoreExamSessionForAuth(authUserId: string): Promise<CoreExamSessionState> {
  try {
    const admin = createServiceRoleClient();
    const { data, error } = await admin.rpc(CSP_GET_ACADEMY_EXAM_SESSION_RPC, {
      p_auth_user_id: authUserId,
    });
    if (error) {
      if (isMissingRpcError(error.message ?? "")) {
        return { available: false, reason: "rpc_unavailable" };
      }
      return { available: false, reason: "error" };
    }
    const row = asRecord(data);
    if (row.ok === false) return { available: false, reason: "error" };
    if (row.active !== true) return { available: true, active: false };
    const mode = row.mode === "practice" || row.mode === "certification" ? row.mode : null;
    const expiresAt = parseExpiresAt(row.expires_at);
    const startedAt = parseExpiresAt(row.started_at) ?? Date.now();
    if (
      !mode ||
      expiresAt == null ||
      typeof row.session_id !== "string" ||
      typeof row.course_id !== "string" ||
      typeof row.product_key !== "string"
    ) {
      return { available: false, reason: "error" };
    }
    return {
      available: true,
      active: true,
      sessionId: row.session_id,
      courseId: row.course_id,
      productKey: row.product_key,
      mode,
      startedAt,
      expiresAt,
      issuedPositions: parseIssuedPositions(row.issued_positions),
    };
  } catch {
    return { available: false, reason: "rpc_unavailable" };
  }
}

export function coreSessionToLockPayload(
  authUserId: string,
  session: Extract<CoreExamSessionState, { active: true }>,
  courseKey: string,
): CspExamKompisLockPayload {
  return {
    v: 1,
    userId: authUserId,
    productKey: session.productKey,
    courseKey: courseKey || session.productKey,
    mode: session.mode,
    startedAt: session.startedAt,
    expiresAt: session.expiresAt,
  };
}

/** Build lock payload from Core session, resolving course_key when possible. */
export async function coreSessionToLockPayloadResolved(
  authUserId: string,
  session: Extract<CoreExamSessionState, { active: true }>,
): Promise<CspExamKompisLockPayload> {
  const courseKey =
    (await resolveCoreAcademyCourseKey(session.courseId)) ?? session.productKey;
  return coreSessionToLockPayload(authUserId, session, courseKey);
}

/**
 * Begin Core session with the authenticated partner client (auth.uid() required).
 * Returns rpc_unavailable when the YES pack is not applied on this environment.
 */
export async function beginCoreExamSession(
  supabase: SupabaseClient,
  input: {
    courseKey: string;
    productKey: string;
    mode: "practice" | "certification";
    ttlSeconds?: number;
  },
): Promise<
  | { ok: true; session: Extract<CoreExamSessionState, { active: true }> }
  | { ok: false; error: string; rpcUnavailable?: boolean }
> {
  const courseId = await resolveCoreAcademyCourseId(input.courseKey);
  if (!courseId) return { ok: false, error: "course_not_found" };

  const ttlSeconds = Math.max(
    300,
    Math.min(
      Math.floor((input.ttlSeconds ?? CSP_EXAM_KOMPIS_LOCK_TTL_MS / 1000) || 14400),
      28800,
    ),
  );

  try {
    const { data, error } = await supabase.rpc(CSP_BEGIN_ACADEMY_EXAM_SESSION_RPC, {
      p_course_id: courseId,
      p_product_key: input.productKey,
      p_mode: input.mode,
      p_ttl_seconds: ttlSeconds,
    });
    if (error) {
      if (isMissingRpcError(error.message ?? "")) {
        return { ok: false, error: "rpc_unavailable", rpcUnavailable: true };
      }
      return { ok: false, error: "begin_failed" };
    }
    const row = asRecord(data);
    if (row.ok !== true || row.active !== true) {
      return { ok: false, error: typeof row.error === "string" ? row.error : "begin_rejected" };
    }
    const expiresAt = parseExpiresAt(row.expires_at) ?? Date.now() + ttlSeconds * 1000;
    const startedAt = parseExpiresAt(row.started_at) ?? Date.now();
    if (typeof row.session_id !== "string" || typeof row.course_id !== "string") {
      return { ok: false, error: "begin_invalid_payload" };
    }
    return {
      ok: true,
      session: {
        available: true,
        active: true,
        sessionId: row.session_id,
        courseId: row.course_id,
        productKey: typeof row.product_key === "string" ? row.product_key : input.productKey,
        mode: input.mode,
        startedAt,
        expiresAt,
        issuedPositions: parseIssuedPositions(row.issued_positions),
      },
    };
  } catch {
    return { ok: false, error: "rpc_unavailable", rpcUnavailable: true };
  }
}

export async function endCoreExamSession(
  supabase: SupabaseClient,
  reason: "submitted" | "abandoned" | "expired" = "submitted",
): Promise<{ ok: true } | { ok: false; error: string; rpcUnavailable?: boolean }> {
  try {
    const { data, error } = await supabase.rpc(CSP_END_ACADEMY_EXAM_SESSION_RPC, {
      p_reason: reason,
    });
    if (error) {
      if (isMissingRpcError(error.message ?? "")) {
        return { ok: false, error: "rpc_unavailable", rpcUnavailable: true };
      }
      return { ok: false, error: "end_failed" };
    }
    const row = asRecord(data);
    if (row.ok === false) {
      return { ok: false, error: typeof row.error === "string" ? row.error : "end_rejected" };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "rpc_unavailable", rpcUnavailable: true };
  }
}

export { CSP_EXAM_KOMPIS_LOCK_REASON };
