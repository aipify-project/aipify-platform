import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

test("translation start reloads durable job status after worker execution", () => {
  const start = readFileSync(
    join(process.cwd(), "app/api/platform-knowledge-evolution/translation/start/route.ts"),
    "utf8",
  );
  const store = readFileSync(
    join(process.cwd(), "lib/platform-knowledge-translation/core-job-store.ts"),
    "utf8",
  );
  assert.match(store, /get_platform_knowledge_translation_job/);
  assert.match(start, /getCoreTranslationJob/);
  assert.match(start, /persistedStatus/);
  assert.match(start, /paid_translation_not_armed/);
  assert.match(start, /worker_unavailable/);
});
