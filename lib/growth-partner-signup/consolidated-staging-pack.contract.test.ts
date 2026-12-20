import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const sha256 = (path: string) =>
  createHash("sha256").update(readFileSync(join(root, path))).digest("hex");

test("consolidated Staging pack SQL hashes stay pinned to the three packs", () => {
  assert.equal(
    sha256("supabase/migrations/candidates/20261220150000_shared_seller_optional_application_fields_v1.sql"),
    "41eb139af2b8be0e89493ded88a7e0c978218f6f9eecb3644d134c47e5d7d9e7",
  );
  assert.equal(
    sha256("supabase/migrations/candidates/20261220150000_shared_seller_optional_application_fields_v1.verify.sql"),
    "91e4cf9366a40de8904a2244b7235f371e331bdb90242ee61a08ac8b2c480754",
  );
  assert.equal(
    sha256("supabase/migrations/candidates/20261220150000_shared_seller_optional_application_fields_v1.rollback.sql"),
    "be260baa2a05e07d6ef2f349674f66d4f6e737154280e2c1da07532d75d92d6f",
  );
  assert.equal(
    sha256("docs/platform/sql-candidates/20261220120000_platform_knowledge_translation_job_worker_v1.sql"),
    "99e7fa543bf4e22bd7511222f28cafb96bb0c447451ca48b28bcf427c2218fac",
  );
  assert.equal(
    sha256("docs/platform/sql-candidates/20261220133000_platform_knowledge_admin_bounded_list_v1.sql"),
    "63227f09281168da0b390d26b5392d1c694ff9fd05eca069df92cdd23cc2d03b",
  );
  assert.equal(
    sha256("docs/platform/sql-candidates/20261220170000_agent3_v6_kc_staging_consolidated_preflight_readonly.sql"),
    "e77eed07e6334e281b9dbcc176b6bea4647bbc80fbe142ba4830c7852f5ba171",
  );
  assert.equal(
    sha256("docs/platform/sql-candidates/20261220170000_agent3_v6_kc_staging_consolidated_verify_readonly.sql"),
    "9a294c147cd50252f74753a1fe8f56f12261d8f51aa80e85658ae65938a7ee4a",
  );
});

test("authorization contracts keep gender off merchant lists and paid translation closed", () => {
  const list = readFileSync(join(root, "app/api/app/sales-partner/sellers/route.ts"), "utf8");
  const start = readFileSync(
    join(root, "app/api/platform-knowledge-evolution/translation/start/route.ts"),
    "utf8",
  );
  const apply = readFileSync(join(root, "app/api/public/sales-partner/recruitment/apply/route.ts"), "utf8");
  assert.doesNotMatch(list, /gender/);
  assert.match(start, /paid_translation_not_armed/);
  assert.match(start, /is_platform_admin/);
  assert.match(apply, /PUBLIC_RECRUITMENT_APPLY_ACTIVATED/);
});
