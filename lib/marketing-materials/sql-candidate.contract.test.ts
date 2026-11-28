import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  MARKETING_MATERIALS_SQL_CANDIDATE_PATH,
  MARKETING_MATERIALS_SQL_CANDIDATE_SHA256,
  MARKETING_MATERIALS_SQL_CANDIDATE_V2_PATH,
  MARKETING_MATERIALS_SQL_CANDIDATE_V2_SHA256,
  MARKETING_MATERIALS_STORAGE_EXECUTABLE_PATH,
  MARKETING_MATERIALS_STORAGE_EXECUTABLE_SHA256,
  MARKETING_MATERIALS_STORAGE_SQL_CANDIDATE_PATH,
  MARKETING_MATERIALS_STORAGE_SQL_CANDIDATE_SHA256,
} from "./constants";

function digest(rel: string): string {
  const sql = readFileSync(join(process.cwd(), rel), "utf8");
  return createHash("sha256").update(sql).digest("hex");
}

const v1 = digest(MARKETING_MATERIALS_SQL_CANDIDATE_PATH);
assert.equal(v1, MARKETING_MATERIALS_SQL_CANDIDATE_SHA256);
assert.match(readFileSync(join(process.cwd(), MARKETING_MATERIALS_SQL_CANDIDATE_PATH), "utf8"), /PREPARED_ONLY/);

const v2 = digest(MARKETING_MATERIALS_SQL_CANDIDATE_V2_PATH);
assert.equal(v2, MARKETING_MATERIALS_SQL_CANDIDATE_V2_SHA256);
assert.match(
  readFileSync(join(process.cwd(), MARKETING_MATERIALS_SQL_CANDIDATE_V2_PATH), "utf8"),
  /v_partner := public\._csp_messages_partner_for_auth/,
);
assert.doesNotMatch(
  readFileSync(join(process.cwd(), MARKETING_MATERIALS_SQL_CANDIDATE_V2_PATH), "utf8"),
  /_csp_messages_partner_for_auth\(auth\.uid\(\)\)\.id/,
);

const storageDoc = digest(MARKETING_MATERIALS_STORAGE_SQL_CANDIDATE_PATH);
assert.equal(storageDoc, MARKETING_MATERIALS_STORAGE_SQL_CANDIDATE_SHA256);

const storageExec = digest(MARKETING_MATERIALS_STORAGE_EXECUTABLE_PATH);
assert.equal(storageExec, MARKETING_MATERIALS_STORAGE_EXECUTABLE_SHA256);
assert.match(
  readFileSync(join(process.cwd(), MARKETING_MATERIALS_STORAGE_EXECUTABLE_PATH), "utf8"),
  /marketing-materials/,
);
assert.match(
  readFileSync(join(process.cwd(), MARKETING_MATERIALS_STORAGE_EXECUTABLE_PATH), "utf8"),
  /PREPARED_ONLY/,
);

console.log("marketing-materials/sql-candidate.contract.test.ts: ok");
console.log(`v1_sha256=${v1}`);
console.log(`v2_sha256=${v2}`);
console.log(`storage_exec_sha256=${storageExec}`);
