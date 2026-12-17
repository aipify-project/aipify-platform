-- CANDIDATE ONLY — not applied. Requires separate owner YES (Agent 1 / protected SQL pack).
-- Purpose: published Academy course catalog for authorized sellers (Platform + APP company
-- courses) so hub cards populate without frontend registration / redeploy.
-- Preserves existing csp_academy_courses rows; additive columns only.
-- Rollback: drop RPC then columns (see YES pack). Nondestructive to attempts/certifications.

alter table public.csp_academy_courses
  add column if not exists issuer_kind text not null default 'platform'
    check (issuer_kind in ('platform', 'company')),
  add column if not exists issuer_company_id uuid,
  add column if not exists title_blocks jsonb,
  add column if not exists summary_blocks jsonb,
  add column if not exists artwork_url text,
  add column if not exists chapter_count integer not null default 0,
  add column if not exists exam_question_count integer not null default 0,
  add column if not exists audience text not null default 'aipify_sellers'
    check (audience in ('aipify_sellers', 'company_sellers', 'both'));

comment on column public.csp_academy_courses.issuer_kind is
  'CANDIDATE: platform = Aipify Group AS; company = merchant issuer_company_id.';
comment on column public.csp_academy_courses.issuer_company_id is
  'CANDIDATE: company tenant that issues the certificate when issuer_kind=company.';

-- Agent 1 implements security definer RPC:
--   public.csp_list_eligible_academy_courses(p_locale text default 'en')
-- Returns jsonb { courses: [ { course_key, product_key, title_blocks|title, summary_blocks|summary,
--   chapter_count, exam_question_count, pass_correct, artwork_url, content_available,
--   issuer: { kind, legal_name, organization_number, country, logo_url } } ] }
-- Rules:
--   - published = true only (drafts invisible)
--   - partner-scoped via auth; company courses only for authorized sellers of that company
--   - platform issuer → Aipify Group AS identity; company issuer → company profile (never Aipify)
--   - no answer keys; no cross-tenant leakage
--   - grant execute to authenticated

-- Placeholder comment for apply gate (full RPC body owned by Agent 1):
comment on table public.csp_academy_courses is
  'CSP Academy courses. Eligible list RPC csp_list_eligible_academy_courses is CANDIDATE — not applied without owner YES.';
