/**
 * Browser-side MFA challenge latch — remounts share one in-flight create
 * and reuse the last successful challenge id so verify does not race with
 * a second mint that expires the challenge under the in-flight verify.
 */

export type ChallengeCreateResult =
  | { ok: true; challengeId: string }
  | { ok: false; error?: string };

type ChallengeFetcher = () => Promise<ChallengeCreateResult>;

let inflight: Promise<ChallengeCreateResult> | null = null;
let lastOkChallengeId: string | null = null;

export function resetTwoFactorChallengeLatchForTests(): void {
  inflight = null;
  lastOkChallengeId = null;
}

export function getLastTwoFactorChallengeIdForTests(): string | null {
  return lastOkChallengeId;
}

export async function createTwoFactorChallengeExclusive(
  fetchChallenge: ChallengeFetcher,
  options?: { forceNew?: boolean },
): Promise<ChallengeCreateResult> {
  if (!options?.forceNew && lastOkChallengeId) {
    return { ok: true, challengeId: lastOkChallengeId };
  }

  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const result = await fetchChallenge();
      if (result.ok) {
        lastOkChallengeId = result.challengeId;
      }
      return result;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

/** After challengeNotFound / expiry, drop cache so the next mint can succeed. */
export function invalidateTwoFactorChallengeLatch(): void {
  lastOkChallengeId = null;
}
