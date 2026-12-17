/**
 * Server-authoritative Kompis pause while a CSP Academy exam attempt is active.
 *
 * Cookie carries an HMAC-signed payload bound to auth user id. Companion enqueue
 * and related ask paths must reject when the lock is active. Core in-progress
 * attempt RPCs (Agent 1) may supersede this app lock when applied; until then
 * this is the APP-layer enforcement gate.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { CSP_KOMPIS_DISABLED_DURING_EXAM } from "../academy-quiz";

export const CSP_EXAM_KOMPIS_LOCK_COOKIE = "aipify_csp_exam_kompis_lock" as const;
export const CSP_EXAM_KOMPIS_LOCK_EVENT = "aipify:csp-exam-kompis-lock" as const;

/** Max exam session duration before the lock expires (formal expiry). */
export const CSP_EXAM_KOMPIS_LOCK_TTL_MS = 4 * 60 * 60 * 1000;

export const CSP_EXAM_KOMPIS_LOCK_REASON = CSP_KOMPIS_DISABLED_DURING_EXAM;

/** Env keys tried in order for HMAC (dedicated first, then existing server secrets). */
export const CSP_EXAM_LOCK_SECRET_ENVS = [
  "AIPIFY_CSP_EXAM_LOCK_SECRET",
  "AIPIFY_CSP_BANK_ENCRYPTION_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;

export type CspExamKompisLockPayload = {
  readonly v: 1;
  readonly userId: string;
  readonly productKey: string;
  readonly courseKey: string;
  readonly mode: "practice" | "certification";
  readonly startedAt: number;
  readonly expiresAt: number;
};

export type CspExamKompisLockCheck =
  | { active: false }
  | {
      active: true;
      reason: typeof CSP_EXAM_KOMPIS_LOCK_REASON;
      payload: CspExamKompisLockPayload;
      /** Present when the cookie was invalid/tampered — fail closed. */
      failClosed?: boolean;
    };

function resolveSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  for (const key of CSP_EXAM_LOCK_SECRET_ENVS) {
    const raw = (env[key] ?? "").trim();
    if (raw.length >= 16) return raw;
  }
  return null;
}

function b64urlEncode(buf: Buffer | string): string {
  const b = typeof buf === "string" ? Buffer.from(buf, "utf8") : buf;
  return b.toString("base64url");
}

function b64urlDecode(value: string): Buffer | null {
  try {
    return Buffer.from(value, "base64url");
  } catch {
    return null;
  }
}

function sign(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body, "utf8").digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export function buildExamKompisLockPayload(input: {
  userId: string;
  productKey: string;
  courseKey: string;
  mode: "practice" | "certification";
  nowMs?: number;
  ttlMs?: number;
}): CspExamKompisLockPayload {
  const now = input.nowMs ?? Date.now();
  const ttl = input.ttlMs ?? CSP_EXAM_KOMPIS_LOCK_TTL_MS;
  return {
    v: 1,
    userId: input.userId,
    productKey: input.productKey,
    courseKey: input.courseKey,
    mode: input.mode,
    startedAt: now,
    expiresAt: now + ttl,
  };
}

/** Seal payload → cookie value. Returns null when no signing secret is configured. */
export function sealExamKompisLock(
  payload: CspExamKompisLockPayload,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const secret = resolveSecret(env);
  if (!secret) return null;
  const body = b64urlEncode(JSON.stringify(payload));
  const sig = sign(body, secret);
  return `${body}.${sig}`;
}

/**
 * Verify cookie for the authenticated user.
 * Tampered/malformed cookies fail closed (active) when a secret exists.
 * Missing cookie → inactive. Expired → inactive.
 */
export function readExamKompisLock(
  cookieValue: string | null | undefined,
  userId: string,
  opts?: { nowMs?: number; env?: NodeJS.ProcessEnv },
): CspExamKompisLockCheck {
  const now = opts?.nowMs ?? Date.now();
  const env = opts?.env ?? process.env;
  const secret = resolveSecret(env);
  const raw = typeof cookieValue === "string" ? cookieValue.trim() : "";

  if (!raw) return { active: false };

  if (!secret) {
    // Cannot safely establish state with a present cookie and no secret → fail closed.
    return {
      active: true,
      reason: CSP_EXAM_KOMPIS_LOCK_REASON,
      failClosed: true,
      payload: {
        v: 1,
        userId,
        productKey: "unknown",
        courseKey: "unknown",
        mode: "certification",
        startedAt: now,
        expiresAt: now + CSP_EXAM_KOMPIS_LOCK_TTL_MS,
      },
    };
  }

  const dot = raw.lastIndexOf(".");
  if (dot <= 0) {
    return {
      active: true,
      reason: CSP_EXAM_KOMPIS_LOCK_REASON,
      failClosed: true,
      payload: {
        v: 1,
        userId,
        productKey: "unknown",
        courseKey: "unknown",
        mode: "certification",
        startedAt: now,
        expiresAt: now + CSP_EXAM_KOMPIS_LOCK_TTL_MS,
      },
    };
  }

  const body = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expected = sign(body, secret);
  if (!safeEqual(sig, expected)) {
    return {
      active: true,
      reason: CSP_EXAM_KOMPIS_LOCK_REASON,
      failClosed: true,
      payload: {
        v: 1,
        userId,
        productKey: "unknown",
        courseKey: "unknown",
        mode: "certification",
        startedAt: now,
        expiresAt: now + CSP_EXAM_KOMPIS_LOCK_TTL_MS,
      },
    };
  }

  const decoded = b64urlDecode(body);
  if (!decoded) {
    return {
      active: true,
      reason: CSP_EXAM_KOMPIS_LOCK_REASON,
      failClosed: true,
      payload: {
        v: 1,
        userId,
        productKey: "unknown",
        courseKey: "unknown",
        mode: "certification",
        startedAt: now,
        expiresAt: now + CSP_EXAM_KOMPIS_LOCK_TTL_MS,
      },
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(decoded.toString("utf8"));
  } catch {
    return {
      active: true,
      reason: CSP_EXAM_KOMPIS_LOCK_REASON,
      failClosed: true,
      payload: {
        v: 1,
        userId,
        productKey: "unknown",
        courseKey: "unknown",
        mode: "certification",
        startedAt: now,
        expiresAt: now + CSP_EXAM_KOMPIS_LOCK_TTL_MS,
      },
    };
  }

  const rec = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  if (
    !rec ||
    rec.v !== 1 ||
    typeof rec.userId !== "string" ||
    typeof rec.productKey !== "string" ||
    typeof rec.courseKey !== "string" ||
    (rec.mode !== "practice" && rec.mode !== "certification") ||
    typeof rec.startedAt !== "number" ||
    typeof rec.expiresAt !== "number"
  ) {
    return {
      active: true,
      reason: CSP_EXAM_KOMPIS_LOCK_REASON,
      failClosed: true,
      payload: {
        v: 1,
        userId,
        productKey: "unknown",
        courseKey: "unknown",
        mode: "certification",
        startedAt: now,
        expiresAt: now + CSP_EXAM_KOMPIS_LOCK_TTL_MS,
      },
    };
  }

  const payload: CspExamKompisLockPayload = {
    v: 1,
    userId: rec.userId,
    productKey: rec.productKey,
    courseKey: rec.courseKey,
    mode: rec.mode,
    startedAt: rec.startedAt,
    expiresAt: rec.expiresAt,
  };

  if (payload.userId !== userId) {
    return {
      active: true,
      reason: CSP_EXAM_KOMPIS_LOCK_REASON,
      failClosed: true,
      payload,
    };
  }

  if (payload.expiresAt <= now) {
    return { active: false };
  }

  return { active: true, reason: CSP_EXAM_KOMPIS_LOCK_REASON, payload };
}

export function examKompisLockCookieOptions(expiresAt: number): {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  expires: Date;
} {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  };
}
