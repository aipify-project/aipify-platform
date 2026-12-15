/**
 * Privacy-safe in-process rate limits for passwordless auth.
 * Keys are hashed — never store raw email or IP. Multi-instance soft limit only;
 * provider rate limits remain authoritative.
 */

import { createHash } from "node:crypto";
import {
  PASSWORDLESS_RESEND_COOLDOWN_SECONDS,
  PASSWORDLESS_VERIFY_MAX_ATTEMPTS_WINDOW,
} from "./feature";

type Bucket = { count: number; resetAt: number; lastAt: number };

const requestByEmail = new Map<string, Bucket>();
const requestByIp = new Map<string, Bucket>();
const verifyByEmail = new Map<string, Bucket>();

const REQUEST_IP_WINDOW_MS = 15 * 60_000;
const REQUEST_IP_MAX = 20;
const VERIFY_WINDOW_MS = 15 * 60_000;

function hashKey(kind: string, value: string): string {
  return createHash("sha256").update(`${kind}:${value}`).digest("hex").slice(0, 32);
}

function prune(map: Map<string, Bucket>, now: number) {
  for (const [key, bucket] of map) {
    if (bucket.resetAt <= now) map.delete(key);
  }
}

export type RateLimitDecision =
  | { ok: true }
  | { ok: false; reason: "cooldown" | "rate_limited"; retryAfterSeconds: number };

export function assertPasswordlessRequestAllowed(input: {
  email: string;
  ip: string | null;
  nowMs?: number;
}): RateLimitDecision {
  const now = input.nowMs ?? Date.now();
  prune(requestByEmail, now);
  prune(requestByIp, now);

  const emailKey = hashKey("otp_req_email", input.email);
  const emailBucket = requestByEmail.get(emailKey);
  if (emailBucket && now - emailBucket.lastAt < PASSWORDLESS_RESEND_COOLDOWN_SECONDS * 1000) {
    const retryAfterSeconds = Math.ceil(
      (PASSWORDLESS_RESEND_COOLDOWN_SECONDS * 1000 - (now - emailBucket.lastAt)) / 1000,
    );
    return { ok: false, reason: "cooldown", retryAfterSeconds: Math.max(1, retryAfterSeconds) };
  }

  if (input.ip) {
    const ipKey = hashKey("otp_req_ip", input.ip);
    const ipBucket = requestByIp.get(ipKey);
    if (ipBucket && ipBucket.resetAt > now && ipBucket.count >= REQUEST_IP_MAX) {
      return {
        ok: false,
        reason: "rate_limited",
        retryAfterSeconds: Math.max(1, Math.ceil((ipBucket.resetAt - now) / 1000)),
      };
    }
  }

  return { ok: true };
}

export function recordPasswordlessRequest(input: {
  email: string;
  ip: string | null;
  nowMs?: number;
}): void {
  const now = input.nowMs ?? Date.now();
  const emailKey = hashKey("otp_req_email", input.email);
  requestByEmail.set(emailKey, {
    count: 1,
    lastAt: now,
    resetAt: now + PASSWORDLESS_RESEND_COOLDOWN_SECONDS * 1000,
  });

  if (input.ip) {
    const ipKey = hashKey("otp_req_ip", input.ip);
    const existing = requestByIp.get(ipKey);
    if (!existing || existing.resetAt <= now) {
      requestByIp.set(ipKey, {
        count: 1,
        lastAt: now,
        resetAt: now + REQUEST_IP_WINDOW_MS,
      });
    } else {
      requestByIp.set(ipKey, {
        count: existing.count + 1,
        lastAt: now,
        resetAt: existing.resetAt,
      });
    }
  }
}

export function assertPasswordlessVerifyAllowed(input: {
  email: string;
  nowMs?: number;
}): RateLimitDecision {
  const now = input.nowMs ?? Date.now();
  prune(verifyByEmail, now);
  const emailKey = hashKey("otp_verify_email", input.email);
  const bucket = verifyByEmail.get(emailKey);
  if (bucket && bucket.resetAt > now && bucket.count >= PASSWORDLESS_VERIFY_MAX_ATTEMPTS_WINDOW) {
    return {
      ok: false,
      reason: "rate_limited",
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  return { ok: true };
}

export function recordPasswordlessVerifyAttempt(input: {
  email: string;
  nowMs?: number;
}): void {
  const now = input.nowMs ?? Date.now();
  const emailKey = hashKey("otp_verify_email", input.email);
  const existing = verifyByEmail.get(emailKey);
  if (!existing || existing.resetAt <= now) {
    verifyByEmail.set(emailKey, {
      count: 1,
      lastAt: now,
      resetAt: now + VERIFY_WINDOW_MS,
    });
  } else {
    verifyByEmail.set(emailKey, {
      count: existing.count + 1,
      lastAt: now,
      resetAt: existing.resetAt,
    });
  }
}

/** Test helper — clears in-memory buckets. */
export function resetPasswordlessRateLimitForTests(): void {
  requestByEmail.clear();
  requestByIp.clear();
  verifyByEmail.clear();
}
