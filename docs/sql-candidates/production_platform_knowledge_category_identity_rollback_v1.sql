-- Production rollback / recovery — platform knowledge category identity V1
-- Token: YES_PRODUCTION_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_V1_QBCQOIX
-- Environment: qbcqoixhrvhnuwphefvw ONLY
-- Nondestructive to customer FAQ: never touches tenant_public_companion_faq_items.
-- Must preserve Production UnoNight FAQ total (baseline 6451) — this rollback never mutates that table.
-- Removes only durable category tree + identity RPCs/columns introduced by apply candidate.
-- Does NOT delete existing knowledge_evolution_articles content rows (preserves knowledge).
-- Optional: archive/clear only rows created by acceptance imports with external_id like 'accept-%'.

begin;

drop function if exists public.import_platform_knowledge_draft(jsonb);
drop function if exists public.archive_platform_knowledge_category(text);
drop function if exists public.upsert_platform_knowledge_category(text, text, text, integer);
drop function if exists public.list_platform_knowledge_categories(boolean);
drop function if exists public._pkci_require_platform_admin();

drop index if exists public.knowledge_evolution_articles_external_locale_uidx;
drop index if exists public.knowledge_evolution_articles_external_id_idx;
drop index if exists public.knowledge_evolution_articles_category_idx;

-- Preserve article rows; only drop additive columns if unused by other features.
-- Safer: leave columns in place (additive). Explicit destructive column drop is NOT default.
-- Owner may request a follow-up destructive rollback YES if columns must be removed.

drop table if exists public.platform_knowledge_categories;

-- Acceptance-only draft cleanup (safe pattern; no UnoNight FAQ tables)
delete from public.knowledge_evolution_localizations l
using public.knowledge_evolution_articles a
where l.article_id = a.id
  and a.external_id like 'accept-%';

delete from public.knowledge_evolution_articles
where external_id like 'accept-%';

commit;
