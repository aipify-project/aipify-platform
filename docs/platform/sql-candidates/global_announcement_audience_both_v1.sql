-- SQL CANDIDATE ONLY — NOT APPLIED.
-- AIPIFY_SELLER_COMMUNICATION_OPERATIONAL_COMPLETE_MASTER_V2
-- Purpose: single Core audience value for Sellers + APP customers with dedupe at fan-out.
-- Existing Phase 272 CHECK does not include a "both" value.
-- Do NOT bypass via two unattended publishes. Dual-draft without this enum stays blocked in UI.
-- Requires separate owner YES after Staging GACC Phase 272 is present.

alter table public.global_announcements
  drop constraint if exists global_announcements_audience_check;

alter table public.global_announcements
  add constraint global_announcements_audience_check check (
    audience in (
      'all_customers',
      'trial_customers',
      'enterprise_customers',
      'growth_partners',
      'super_admins',
      'platform_admins',
      'internal_teams',
      'sellers_and_app_customers'
    )
  );

comment on constraint global_announcements_audience_check on public.global_announcements is
  'Includes sellers_and_app_customers for confirmed dual portal audience. Fan-out must dedupe by recipient identity.';
