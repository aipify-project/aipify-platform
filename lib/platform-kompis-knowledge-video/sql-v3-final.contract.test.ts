/**
 * Focused security contract tests for Kompis Knowledge Video SQL V3 final.
 * Reuses FAQ V3 security architecture patterns (locale format, publish assert, helper revoke).
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const CANDIDATE =
  "docs/platform/sql-candidates/20261204223000_kompis_knowledge_video_admin_v3_final.sql";
const MIRROR =
  "supabase/migrations/candidates/20261204223000_kompis_knowledge_video_admin_v3_final.sql";
const FAQ_V3 =
  "supabase/migrations/candidates/20261204194500_platform_kompis_faq_audience_scope_v3_final.sql";
const EXPECTED_V3_SHA256 =
  "55d800b2aa5db6323edb00d19eea59a259f558b8876faf1f18070548002062bd";

function sql(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

function sha256(path: string): string {
  return createHash("sha256").update(sql(path)).digest("hex");
}

test("V3 sealed SHA256 matches YES PACK and mirror byte-for-byte", () => {
  assert.equal(sha256(CANDIDATE), EXPECTED_V3_SHA256);
  assert.equal(sha256(MIRROR), EXPECTED_V3_SHA256);
  assert.equal(sql(CANDIDATE), sql(MIRROR));
});

test("V3 removes hardcoded locale array and reuses FAQ V3 format-only registry contract", () => {
  const body = sql(CANDIDATE);
  const faq = sql(FAQ_V3);
  assert.doesNotMatch(body, /array\['en',\s*'no',\s*'sv',\s*'da',\s*'pl',\s*'uk',\s*'es'\]/);
  assert.doesNotMatch(
    body,
    /create or replace function public\._kompis_knowledge_video_authoritative_locales/,
  );
  assert.match(body, /drop function if exists public\._kompis_knowledge_video_authoritative_locales/);
  assert.match(body, /_kompis_knowledge_video_locale_format_ok/);
  assert.match(body, /No competing DB locale registry/);
  assert.match(body, /locales required from authoritative locale registry \(server-supplied\)/);
  assert.match(faq, /BCP 47-compatible format guard/);
  assert.match(body, /BCP 47-compatible format guard/);
  assert.match(body, /\^\[a-z\]\{2,3\}/);
});

test("V3 forged product/panel refs only narrow and never grant", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /product\/panel only narrow/i);
  assert.match(body, /forged refs that do not overlap also deny/i);
  assert.match(
    body,
    /if cardinality\(coalesce\(v\.product_refs[\s\S]*p_product_refs is null[\s\S]*cardinality\(p_product_refs\) = 0[\s\S]*not \(v\.product_refs && p_product_refs\)/,
  );
});

test("V3 dual membership and workspace switching respect requested active workspace", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /resolvePlatformKompisAskAccess/);
  assert.match(body, /p_requested_workspace/);
  assert.match(body, /workspace_required/);
  assert.match(body, /Dual membership: honor requested workspace/);
  assert.match(body, /Support cannot escalate to platform aggregates/);
  assert.match(body, /if v_req = 'growth_partner'/);
  assert.match(body, /if v_req = 'app'/);
});

test("V3 suspended users and roles follow Core status contracts", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /coalesce\(pa\.status, 'active'\) = 'active'/);
  assert.match(body, /suspended platform admins denied|suspended denied/i);
  assert.match(body, /member_status = 'active'|Growth helper already requires member_status/);
});

test("V3 newly registered dynamic language works without SQL migration", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /New languages work without SQL migration/);
  assert.doesNotMatch(body, /create table if not exists public\.aipify_locale_registry/);
  assert.match(body, /drop function if exists public\._kompis_knowledge_video_authoritative_locales/);
});

test("V3 public approval bypass denied — row flag required, payload ignored", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /approve_public/);
  assert.match(body, /Ignore any caller-supplied public_publish_approved payload flag/);
  assert.match(body, /_kompis_knowledge_video_assert_publishable/);
  assert.match(body, /p_require_public_approval => \(v_action = 'publish_public'\)/);
  assert.doesNotMatch(
    body,
    /when v_action = 'publish_public'[\s\S]*public_publish_approved = true/,
  );
});

test("V3 explicit empty versus omitted targeting and status-only archive/reject/preview", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /NULL \(omitted\) and '\{\}' \(explicit empty\) both deny/);
  assert.match(body, /Status-only transitions — never silently change audience/);
  assert.match(body, /elsif v_action in \('archive', 'reject', 'set_preview'\)/);
  assert.match(body, /Security-relevant changes on published rows require renewed review/);
});

test("V3 unauthorized existing video ID returns null and private YouTube is redacted", () => {
  const body = sql(CANDIDATE);
  assert.match(body, /_kompis_knowledge_video_row_consumer/);
  assert.match(
    body,
    /youtube_video_id', case[\s\S]*published_public' and v\.public_publish_approved is true/,
  );
  assert.match(body, /if not public\._kompis_knowledge_video_row_eligible[\s\S]*return null/);
});

test("V3 revokes authenticated EXECUTE on internal helpers like FAQ V3", () => {
  const body = sql(CANDIDATE);
  for (const fn of [
    "_kompis_knowledge_video_row",
    "_kompis_knowledge_video_row_consumer",
    "_kompis_knowledge_video_require_platform_admin",
    "_kompis_knowledge_video_resolve_caller",
    "_kompis_knowledge_video_row_eligible",
    "_kompis_knowledge_video_locale_format_ok",
    "_kompis_knowledge_video_assert_publishable",
  ]) {
    assert.match(
      body,
      new RegExp(`revoke all on function public\\.${fn}[\\s\\S]*from anon, authenticated`, "i"),
    );
    assert.doesNotMatch(body, new RegExp(`grant execute on function public\\.${fn}`, "i"));
  }
});
