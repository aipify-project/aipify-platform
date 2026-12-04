/**
 * Negative security contract tests for Kompis Knowledge Video SQL V2.
 * Assert candidate SQL text — live Staging probes require Staging YES (not run here).
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const CANDIDATE =
  "docs/platform/sql-candidates/20261204220000_kompis_knowledge_video_admin_v2_security.sql";
const MIRROR =
  "supabase/migrations/candidates/20261204220000_kompis_knowledge_video_admin_v2_security.sql";
const V1 =
  "docs/platform/sql-candidates/20261204210000_kompis_knowledge_video_admin_v1.sql";
const PROBES =
  "docs/platform/sql-candidates/kompis_knowledge_video_v2_staging_security_probes.sql";
const EXPECTED_V2_SHA256 =
  "92ba3723346362d0014a1be952d587e3ff20cc83d00057364d91a347f93af803";
const REJECTED_V1_SHA256 =
  "f5bdf062b032d33002fd157e20bb3842d7bb209a024670bf5c27e7dba1e1abe1";

function sql(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

function sha256(path: string): string {
  return createHash("sha256").update(sql(path)).digest("hex");
}

test("V2 candidate SHA256 matches YES PACK and mirror byte-for-byte", () => {
  assert.equal(sha256(CANDIDATE), EXPECTED_V2_SHA256);
  assert.equal(sha256(MIRROR), EXPECTED_V2_SHA256);
  assert.equal(sql(CANDIDATE), sql(MIRROR));
});

test("V1 remains the rejected SHA and is marked superseded", () => {
  assert.equal(sha256(V1), REJECTED_V1_SHA256);
  const v2 = sql(CANDIDATE);
  assert.match(v2, /NOT-APPROVED V1/i);
  assert.match(v2, /f5bdf062b032d33002fd157e20bb3842d7bb209a024670bf5c27e7dba1e1abe1/);
});

test("V2 does not trust caller-supplied p_workspace", () => {
  const body = sql(CANDIDATE);
  assert.doesNotMatch(
    body,
    /create or replace function public\.list_kompis_knowledge_videos_authorized\(\s*p_workspace/i,
  );
  assert.match(body, /drop function if exists public\.list_kompis_knowledge_videos_authorized\(text, text\)/);
  assert.match(body, /_kompis_knowledge_video_resolve_caller/);
  assert.match(body, /Never trust client workspace hints/i);
});

test("V2 get enforces eligibility before any metadata and drops unrestricted V1 get", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /drop function if exists public\.get_kompis_knowledge_video\(uuid\)/);
  assert.match(body, /_kompis_knowledge_video_row_eligible/);
  assert.match(body, /draft \/ preview \/ archived \/ rejected/i);
  assert.match(
    body,
    /if not public\._kompis_knowledge_video_row_eligible\([\s\S]*return null/,
  );
});

test("V2 revokes authenticated EXECUTE on internal retrieval helpers", () => {
  const body = sql(CANDIDATE);
  for (const fn of [
    "_kompis_knowledge_video_row",
    "_kompis_knowledge_video_require_platform_admin",
    "_kompis_knowledge_video_resolve_caller",
    "_kompis_knowledge_video_row_eligible",
    "_kompis_knowledge_video_authoritative_locales",
    "_kompis_knowledge_video_locale_ok",
  ]) {
    assert.match(
      body,
      new RegExp(`revoke all on function public\\.${fn}[\\s\\S]*from anon, authenticated`, "i"),
    );
    assert.doesNotMatch(
      body,
      new RegExp(`grant execute on function public\\.${fn}`, "i"),
    );
  }
});

test("V2 enforces publication targeting, locale registry, and public approval", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /empty_audiences/);
  assert.match(body, /public_approval_required/);
  assert.match(body, /locales required from authoritative locale registry/);
  assert.match(body, /merchant_sales_partner knowledge requires program_scope/);
  assert.match(body, /customer-active-locale-registry|authoritative locale registry/i);
  assert.match(body, /array\['en', 'no', 'sv', 'da', 'pl', 'uk', 'es'\]/);
  assert.match(body, /product_refs/);
  assert.match(body, /panel_refs/);
  assert.match(body, /program_scope/);
});

test("V2 merchant sellers cannot auto-receive Growth or internal training", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /merchant_excluded/);
  assert.match(body, /csp_partner_profiles/);
  assert.match(body, /Must not automatically receive Aipify internal or Growth Partner training/i);
  assert.match(body, /'growth_partner'/);
  assert.match(body, /'platform_admin'/);
});

test("V2 enables RLS and revokes client table grants", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /alter table public\.kompis_knowledge_videos enable row level security/);
  assert.match(body, /alter table public\.kompis_knowledge_video_audit enable row level security/);
  assert.match(
    body,
    /revoke all on table public\.kompis_knowledge_videos from public, anon, authenticated/,
  );
  assert.match(
    body,
    /revoke all on table public\.kompis_knowledge_video_audit from public, anon, authenticated/,
  );
});

test("Staging security probes document the required negative cases", () => {
  const probes = sql(PROBES);
  assert.match(probes, /Ordinary APP customer cannot request platform scope/i);
  assert.match(probes, /Growth Partner cannot request support scope/i);
  assert.match(probes, /Merchant seller cannot retrieve Growth Partner videos/i);
  assert.match(probes, /Unauthorized video ID returns no metadata/i);
  assert.match(probes, /Draft and archived videos denied/i);
  assert.match(probes, /Direct RPC bypass of public publication denied/i);
  assert.match(probes, /Private storage authorization remains fail-closed/i);
  assert.match(probes, /NOT APPLIED as a migration/i);
});
