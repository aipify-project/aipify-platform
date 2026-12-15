/**
 * Browser-side MFA challenge latch — remounts share one in-flight create
 * so React remounts do not expire the active challenge before verify.
 */

export type ChallengeCreateResult =
  | { ok: true; challengeId: string }
  | { ok: false; error?: string };

type ChallengeFetcher = () => Promise<ChallengeCreateResult>;

let inflight: Promise<ChallengeCreateResult> | null = null;

export function resetTwoFactorChallengeLatchForTests(): void {
  inflight = null;
}

export async function createTwoFactorChallengeExclusive(
  fetchChallenge: ChallengeFetcher,
): Promise<ChallengeCreateResult> {
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      return await fetchChallenge();
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}
