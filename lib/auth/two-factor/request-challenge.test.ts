import assert from "node:assert/strict";
import {
  createTwoFactorChallengeExclusive,
  resetTwoFactorChallengeLatchForTests,
} from "./request-challenge";

async function main() {
  resetTwoFactorChallengeLatchForTests();

  let calls = 0;
  const slow = () =>
    new Promise<{ ok: true; challengeId: string }>((resolve) => {
      calls += 1;
      setTimeout(() => resolve({ ok: true, challengeId: `id-${calls}` }), 20);
    });

  const [a, b] = await Promise.all([
    createTwoFactorChallengeExclusive(slow),
    createTwoFactorChallengeExclusive(slow),
  ]);

  assert.equal(calls, 1);
  assert.deepEqual(a, b);
  assert.equal(a.ok && a.challengeId, "id-1");

  resetTwoFactorChallengeLatchForTests();
  console.log("request-challenge.test.ts: all assertions passed");
}

void main();
