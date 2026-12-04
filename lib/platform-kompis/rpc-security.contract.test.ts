/**
 * Negative security contract tests for FAQ audience SQL V3 final.
 * These assert the candidate SQL text — live DB grant probes require Staging YES.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const CANDIDATE =
  "supabase/migrations/candidates/20261204194500_platform_kompis_faq_audience_scope_v3_final.sql";

function sql(): string {
  return readFileSync(join(process.cwd(), CANDIDATE), "utf8");
}

test("V3 final forbids competing aipify_locale_registry and reuses TS locale contract", () => {
  const body = sql();
  assert.doesNotMatch(body, /create table if not exists public\.aipify_locale_registry/);
  assert.doesNotMatch(body, /insert into public\.aipify_locale_registry/);
  assert.match(body, /customer-active-locale-registry/);
  assert.match(body, /locales required from authoritative locale registry/);
  assert.doesNotMatch(body, /from \(values \('en'\), \('no'\), \('sv'\), \('da'\)\)/);
});

test("V3 final BCP 47 locale format check allows script/region/3-letter language", () => {
  const body = sql();
  assert.match(body, /BCP 47-compatible format guard/);
  assert.match(body, /\^\[a-z\]\{2,3\}/);
  assert.doesNotMatch(body, /locale ~ '\^\[a-z\]\{2\}\(-\[A-Za-z\]\{2\}\)\?\$'/);
});

test("V3 final retrieval filter is internal-only with service_role grant", () => {
  const body = sql();
  assert.match(body, /_platform_kompis_filter_knowledge_internal/);
  assert.doesNotMatch(
    body,
    /grant execute on function public\.filter_platform_kompis_knowledge_for_retrieval/i,
  );
  assert.match(
    body,
    /drop function if exists public\.filter_platform_kompis_knowledge_for_retrieval/,
  );
  assert.match(
    body,
    /revoke all on function public\._platform_kompis_filter_knowledge_internal[\s\S]*from public/i,
  );
  assert.match(
    body,
    /revoke all on function public\._platform_kompis_filter_knowledge_internal[\s\S]*from anon, authenticated/i,
  );
  assert.match(
    body,
    /grant execute on function public\._platform_kompis_filter_knowledge_internal[\s\S]*to service_role/i,
  );
});

test("V3 final revokes authenticated EXECUTE on _kel278_build_article_row", () => {
  const body = sql();
  assert.match(
    body,
    /revoke all on function public\._kel278_build_article_row[\s\S]*from anon, authenticated/i,
  );
  assert.doesNotMatch(
    body,
    /grant execute on function public\._kel278_build_article_row/i,
  );
  assert.match(body, /list_knowledge_evolution_audience_classification_queue[\s\S]*_kel278_build_article_row/);
});

test("V3 final helper SECURITY DEFINER functions revoke PUBLIC and client roles", () => {
  const body = sql();
  for (const fn of [
    "_kel278_jsonb_text_array_or_null",
    "_kel278_assert_publishable",
    "_kel278_require_article_id",
  ]) {
    assert.match(body, new RegExp(`revoke all on function public\\.${fn}[\\s\\S]*from public`, "i"));
    assert.match(
      body,
      new RegExp(`revoke all on function public\\.${fn}[\\s\\S]*from anon, authenticated`, "i"),
    );
  }
});

test("V3 final publish requires approved workflow and shared assert for both publish paths", () => {
  const body = sql();
  assert.match(body, /Article must be approved before publish/);
  assert.match(body, /when 'publish_article' then[\s\S]*_kel278_assert_publishable/);
  assert.match(
    body,
    /when 'update_workflow_status' then[\s\S]*v_next_status = 'published'[\s\S]*_kel278_assert_publishable/,
  );
});

test("V3 final security field changes on published force review_required", () => {
  const body = sql();
  assert.match(body, /v_security_changed/);
  assert.match(
    body,
    /when v_row\.workflow_status = 'published' and v_security_changed then 'review_required'/,
  );
  assert.match(body, /audiences[\s\S]*visibility_purposes[\s\S]*product_refs[\s\S]*panel_refs[\s\S]*program_scope/);
});

test("V3 final merchant knowledge cannot become global without program_scope", () => {
  const body = sql();
  assert.match(body, /Cannot clear program_scope on scoped knowledge/);
  assert.match(body, /merchant_sales_partner knowledge requires program_scope/);
});

test("V3 final faq_display alone does not grant Kompis retrieval in internal filter", () => {
  const body = sql();
  assert.match(body, /faq_display alone does NOT grant Kompis retrieval/);
  assert.match(
    body,
    /and 'kompis_retrieval' = any\(coalesce\(a\.visibility_purposes/,
  );
});

test("V3 final blocks missing article_id false success", () => {
  const body = sql();
  assert.match(body, /article_id required/);
  assert.match(body, /Article not found/);
  assert.match(body, /get diagnostics v_updated = row_count/);
});

test("V3 final documents Staging SQL + synthetic negative probes; no Production writes", () => {
  const body = sql();
  assert.match(body, /NOT APPLIED/);
  assert.match(body, /outside ordinary auto-apply queue/);
  assert.match(body, /No Production write testing/);
  assert.match(body, /synthetic negative|Staging YES/i);
});
