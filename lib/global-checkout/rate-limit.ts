/**
 * Public checkout abuse protection — reuses shared public-form rate limit backend.
 */

import {
  createMemoryRateLimitBackend,
  resolveSharedRateLimitBackend,
  type SharedRateLimitBackend,
  type SharedRateLimitDecision,
} from "@/lib/public-forms/shared-rate-limit";

export const PUBLIC_CHECKOUT_RATE = {
  limit: 12,
  windowSeconds: 15 * 60,
} as const;

export async function enforcePublicCheckoutRateLimit(input: {
  ipHash: string;
  backend?: SharedRateLimitBackend | null;
}): Promise<SharedRateLimitDecision> {
  const backend = input.backend ?? resolveSharedRateLimitBackend();
  if (!backend) {
    // Fail closed when distributed limiter is unavailable (same as support intake).
    // Tests may inject memory backend.
    return { ok: false, status: 503, unavailable: true };
  }
  try {
    const key = `public-checkout:session:${input.ipHash}`;
    const result = await backend.increment(key, PUBLIC_CHECKOUT_RATE.windowSeconds);
    if (result.count > PUBLIC_CHECKOUT_RATE.limit) {
      return {
        ok: false,
        status: 429,
        retryAfterSeconds: result.ttlSeconds,
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, status: 503, unavailable: true };
  }
}

export function createPublicCheckoutTestRateLimitBackend(): SharedRateLimitBackend {
  return createMemoryRateLimitBackend();
}
