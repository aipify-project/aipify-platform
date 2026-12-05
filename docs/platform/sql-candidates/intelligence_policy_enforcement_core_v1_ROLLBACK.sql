-- Nondestructive rollback for intelligence_policy_enforcement_core_v1
-- Restores prior upsert/review bodies from phase12/phase14 applied migrations.
-- Does not delete intelligence_patterns, reviews, or global_patterns rows.
-- Staging ONLY after owner YES for rollback.

drop function if exists public.get_intelligence_policy_enforcement_status();
drop function if exists public._intelligence_text_has_forbidden_content(text);

-- Re-apply historical function bodies from:
-- supabase/migrations/20260610310000_intelligence_engine_phase12.sql (upsert)
-- supabase/migrations/20260610330000_intelligence_ux_phase14.sql (review)
-- Operator must re-run those create or replace function blocks from the sealed
-- historical migration files (immutable) — do not invent alternate bodies here.

-- Explicit: no DELETE/TRUNCATE of intelligence_* or customer_learning_* data.
select 'rollback_requires_reapply_of_historical_upsert_and_review_function_bodies' as instruction;
