import assert from "node:assert/strict";
import {
  createTwoFactorChallengeExclusive,
  getLastTwoFactorChallengeIdForTests,
  invalidateTwoFactorChallengeLatch,
  resetTwoFactorChallengeLatchForTests,
} from "./request-challenge";

async function main() {
  resetTwoFactorChallengeLatchForTests();

  let fetches = 0;
  const fetcher = async () => {
    fetches += 1;
    return { ok: true as const, challengeId: `chal-${fetches}` };
  };

  const first = await createTwoFactorChallengeExclusive(fetcher);
  assert.equal(first.ok, true);
  assert.equal(fetches, 1);

  const reused = await createTwoFactorChallengeExclusive(fetcher);
  assert.equal(reused.ok, true);
  if (reused.ok && first.ok) {
    assert.equal(reused.challengeId, first.challengeId);
  }
  assert.equal(fetches, 1, "must reuse last challenge without reminting");
  assert.equal(getLastTwoFactorChallengeIdForTests(), first.ok ? first.challengeId : null);

  invalidateTwoFactorChallengeLatch();
  const forced = await createTwoFactorChallengeExclusive(fetcher, { forceNew: true });
  assert.equal(forced.ok, true);
  assert.equal(fetches, 2);

  resetTwoFactorChallengeLatchForTests();
  let calls = 0;
  const delayed = () =>
    new Promise<{ ok: true; challengeId: string }>((resolve) => {
      calls += 1;
      setTimeout(() => resolve({ ok: true, challengeId: `id-${calls}` }), 20);
    });
  const [a, b] = await Promise.all([
    createTwoFactorChallengeExclusive(delayed),
    createTwoFactorChallengeExclusive(delayed),
  ]);
  assert.equal(calls, 1);
  assert.deepEqual(a, b);

  console.log("request-challenge.test.ts: ok");
}

void main();
