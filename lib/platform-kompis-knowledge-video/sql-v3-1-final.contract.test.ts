/**
 * Targeted contract tests for Kompis Knowledge Video SQL V3.1 final.
 * Reuses FAQ V3 service_role-only retrieval architecture assertions.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const CANDIDATE =
  "docs/platform/sql-candidates/20261204224500_kompis_knowledge_video_admin_v3_1_final.sql";
const MIRROR =
  "supabase/migrations/candidates/20261204224500_kompis_knowledge_video_admin_v3_1_final.sql";
const PROBES =
  "docs/platform/sql-candidates/kompis_knowledge_video_v3_1_staging_authorization_probes.sql";
const FAQ_V3 =
  "supabase/migrations/candidates/20261204194500_platform_kompis_faq_audience_scope_v3_final.sql";
const EXPECTED =
  "d879c0fd0e706c284c37071e978e6ec593b32a68219d17ac8f679725b73e4881";

function sql(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

function sha256(path: string): string {
  return createHash("sha256").update(sql(path)).digest("hex");
}

test("V3.1 sealed SHA256 matches YES PACK and mirror", () => {
  assert.equal(sha256(CANDIDATE), EXPECTED);
  assert.equal(sha256(MIRROR), EXPECTED);
  assert.equal(sql(CANDIDATE), sql(MIRROR));
});

test("V3.1 reuses FAQ V3 service_role-only internal retrieval architecture", () => {
  const body = sql(CANDIDATE);
  const faq = sql(FAQ_V3);
  assert.match(body, /_kompis_knowledge_video_filter_internal/);
  assert.match(faq, /_platform_kompis_filter_knowledge_internal/);
  assert.match(
    body,
    /revoke all on function public\._kompis_knowledge_video_filter_internal[\s\S]*from anon, authenticated/i,
  );
  assert.match(
    body,
    /grant execute on function public\._kompis_knowledge_video_filter_internal\(text\[\], text, text, text\[\], text\[\], text, uuid\)\s*\n\s*to service_role;/i,
  );
  assert.doesNotMatch(
    body,
    /grant execute on function public\._kompis_knowledge_video_filter_internal\([^)]+\)\s*\n\s*to authenticated;/i,
  );
});

test("V3.1 revokes authenticated EXECUTE on consumer list/get RPCs", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /drop function if exists public\.list_kompis_knowledge_videos_authorized/);
  assert.match(body, /drop function if exists public\.get_kompis_knowledge_video/);
  assert.doesNotMatch(
    body,
    /grant execute on function public\.list_kompis_knowledge_videos_authorized/i,
  );
  assert.doesNotMatch(body, /grant execute on function public\.get_kompis_knowledge_video\(/i);
});

test("V3.1 mutations reuse kel278 + canonical platform roles, not any active admin row", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /perform public\._kel278_require_platform_admin\(\)/);
  assert.match(body, /pa\.role in \('super_admin', 'platform_support'\)/);
  assert.match(body, /Do not grant mutation rights solely from an active platform_admins row/);
});

test("V3.1 invalidates public approval on ANY security-relevant targeting change", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /when v_security_changed then false/);
  assert.match(body, /including approved draft\/preview rows before publication/);
});

test("V3.1 Staging probes are executable DO blocks, not regex-only", () => {
  const probes = sql(PROBES);
  assert.match(probes, /EXECUTABLE Staging authorization probes/);
  assert.match(probes, /do \$\$/);
  assert.match(probes, /PROBE1_FAIL|PROBE1_PASS/);
  assert.match(probes, /has_function_privilege\('authenticated'/);
  assert.match(probes, /has_function_privilege\('service_role'/);
  assert.match(probes, /_kompis_knowledge_video_filter_internal/);
});
