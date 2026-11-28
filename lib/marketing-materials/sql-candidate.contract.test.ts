import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  MARKETING_MATERIALS_SQL_CANDIDATE_PATH,
  MARKETING_MATERIALS_SQL_CANDIDATE_SHA256,
  MARKETING_MATERIALS_STORAGE_SQL_CANDIDATE_PATH,
  MARKETING_MATERIALS_STORAGE_SQL_CANDIDATE_SHA256,
} from "./constants";

function digest(rel: string): string {
  const sql = readFileSync(join(process.cwd(), rel), "utf8");
  return createHash("sha256").update(sql).digest("hex");
}

const master = digest(MARKETING_MATERIALS_SQL_CANDIDATE_PATH);
assert.equal(master, MARKETING_MATERIALS_SQL_CANDIDATE_SHA256);
assert.match(
  readFileSync(join(process.cwd(), MARKETING_MATERIALS_SQL_CANDIDATE_PATH), "utf8"),
  /PREPARED_ONLY/,
);
assert.match(
  readFileSync(join(process.cwd(), MARKETING_MATERIALS_SQL_CANDIDATE_PATH), "utf8"),
  /mm_material_favorites/,
);
assert.doesNotMatch(
  readFileSync(join(process.cwd(), MARKETING_MATERIALS_SQL_CANDIDATE_PATH), "utf8"),
  /grant execute[\s\S]*service_role/i,
);

const storage = digest(MARKETING_MATERIALS_STORAGE_SQL_CANDIDATE_PATH);
assert.equal(storage, MARKETING_MATERIALS_STORAGE_SQL_CANDIDATE_SHA256);
assert.match(
  readFileSync(join(process.cwd(), MARKETING_MATERIALS_STORAGE_SQL_CANDIDATE_PATH), "utf8"),
  /PREPARED_ONLY/,
);

console.log("marketing-materials/sql-candidate.contract.test.ts: ok");
console.log(`master_sha256=${master}`);
console.log(`storage_sha256=${storage}`);
