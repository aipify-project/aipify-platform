import assert from "node:assert/strict";
import {
  RECRUITMENT_PREVIEW_TTL_MS,
  readRecruitmentPreviewEnvelope,
  wrapRecruitmentPreviewModel,
} from "./recruitment-preview-storage";

const model = { headline: "Test", intro: "Hello" };
const env = wrapRecruitmentPreviewModel(model);
assert.equal(env.v, 1);
assert.equal(typeof env.savedAt, "number");

const fresh = readRecruitmentPreviewEnvelope(JSON.stringify(env), env.savedAt + 1000);
assert.deepEqual(fresh, model);

const expired = readRecruitmentPreviewEnvelope(
  JSON.stringify(env),
  env.savedAt + RECRUITMENT_PREVIEW_TTL_MS + 1,
);
assert.equal(expired, null);

const legacy = readRecruitmentPreviewEnvelope(JSON.stringify(model));
assert.deepEqual(legacy, model);

assert.equal(readRecruitmentPreviewEnvelope(null), null);
assert.equal(readRecruitmentPreviewEnvelope("not-json"), null);

console.log("recruitment-preview-storage.test.ts: ok");
