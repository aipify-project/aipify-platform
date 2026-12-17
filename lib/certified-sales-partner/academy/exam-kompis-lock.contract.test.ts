import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("academy start activates exam Kompis lock", () => {
  const src = read("app/api/certified-sales-partner/academy/start/route.ts");
  assert.match(src, /activateExamKompisLock/);
  assert.match(src, /cancelPendingCompanionQueueForExamUser/);
  assert.match(src, /exam_kompis_lock/);
});

test("academy submit clears exam Kompis lock", () => {
  const src = read("app/api/certified-sales-partner/academy/submit/route.ts");
  assert.match(src, /clearExamKompisLock/);
  assert.match(src, /exam_kompis_lock:\s*\{\s*active:\s*false/);
});

test("companion enqueue rejects during exam lock", () => {
  const src = read("app/api/aipify/companion/chat/enqueue/route.ts");
  assert.match(src, /assertCompanionAllowedDuringExam/);
  assert.match(src, /status:\s*examGate\.status/);
});

test("companion shell syncs exam lock", () => {
  const shell = read("components/app/companion-experience/CompanionShell.tsx");
  assert.match(shell, /CompanionExamKompisLockSync/);
  const provider = read("components/app/companion-experience/CompanionExperienceProvider.tsx");
  assert.match(provider, /fetchExamKompisLockState/);
});

test("exam lock candidate SQL exists for Agent 1 YES", () => {
  const sql = read(
    "supabase/candidates/20261217180000_csp_academy_active_exam_session_v1.sql",
  );
  assert.match(sql, /csp_academy_active_exam_sessions/);
  assert.match(sql, /CANDIDATE ONLY/);
});
