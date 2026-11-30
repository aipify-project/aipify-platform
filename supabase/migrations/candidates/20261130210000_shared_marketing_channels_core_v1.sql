-- CANDIDATE ONLY — do not apply without exact owner YES naming this file + SHA256.
-- Shared marketing channels Core: one reusable banner-package contract across
-- Platform Growth Partners admin, APP merchant admin, and personal seller APP.
-- Tenant + program_kind isolation on every row. No cross-program reads/writes.
-- Does NOT create Storage bucket. Does NOT flip APP flags. Does NOT email.
-- Does NOT claim external ad-network approval. Format-ready ≠ format-approved.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw

begin;

create table if not exists public.shared_marketing_channel_registry (
  channel_key text primary key,
  display_name text not null,
  media_kinds text[] not null default array['still_image']::text[],
  supports_direct_publish boolean not null default false,
  referral_link_supported boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.shared_marketing_format_registry (
  format_key text primary key,
  width_px integer not null check (width_px > 0),
  height_px integer not null check (height_px > 0),
  media_kind text not null check (media_kind in ('still_image', 'video')),
  aspect_label text not null,
  recommended_channels text[] not null default '{}'::text[],
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.shared_marketing_banner_packages (
  id uuid primary key default gen_random_uuid(),
  owner_tenant_id uuid not null,
  program_kind text not null
    check (program_kind in ('tenant_commercial', 'growth_partners_csp', 'aipify_owned')),
  program_id uuid not null,
  product_key text,
  campaign_key text not null,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'withdrawn')),
  default_locale text not null default 'en',
  title text not null default '',
  description text not null default '',
  version_no integer not null default 1,
  published_at timestamptz,
  withdrawn_at timestamptz,
  created_by_auth_user_id uuid,
  updated_by_auth_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_tenant_id, program_kind, program_id, campaign_key, version_no)
);

create table if not exists public.shared_marketing_banner_locale_copy (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.shared_marketing_banner_packages(id) on delete cascade,
  owner_tenant_id uuid not null,
  program_kind text not null,
  locale text not null,
  approved_title text not null default '',
  approved_body text not null default '',
  status text not null default 'draft' check (status in ('draft', 'approved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (package_id, locale)
);

create table if not exists public.shared_marketing_banner_assets (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.shared_marketing_banner_packages(id) on delete cascade,
  owner_tenant_id uuid not null,
  program_kind text not null,
  format_key text not null references public.shared_marketing_format_registry(format_key),
  media_kind text not null check (media_kind in ('still_image', 'video')),
  mime_type text not null,
  byte_size integer not null check (byte_size > 0 and byte_size <= 20971520),
  width_px integer not null,
  height_px integer not null,
  storage_path text not null,
  channels text[] not null default '{}'::text[],
  created_at timestamptz not null default now(),
  unique (package_id, format_key, storage_path)
);

create table if not exists public.shared_marketing_package_history (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null,
  owner_tenant_id uuid not null,
  program_kind text not null,
  action text not null,
  actor_auth_user_id uuid,
  snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.shared_marketing_channel_attribution_events (
  id uuid primary key default gen_random_uuid(),
  owner_tenant_id uuid not null,
  program_kind text not null,
  program_id uuid not null,
  package_id uuid,
  seller_membership_id uuid,
  channel_key text not null,
  event_kind text not null
    check (event_kind in ('click', 'registration', 'qualified_sale', 'revenue', 'commission')),
  amount_minor bigint,
  currency text,
  idempotency_key text not null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (owner_tenant_id, program_kind, program_id, idempotency_key)
);

insert into public.shared_marketing_channel_registry (channel_key, display_name, media_kinds, supports_direct_publish)
values
  ('facebook', 'Facebook', array['still_image','video'], false),
  ('instagram', 'Instagram', array['still_image','video'], false),
  ('tiktok', 'TikTok', array['still_image','video'], false),
  ('x', 'X', array['still_image','video'], false),
  ('linkedin', 'LinkedIn', array['still_image','video'], false),
  ('pinterest', 'Pinterest', array['still_image'], false),
  ('snapchat', 'Snapchat', array['still_image','video'], false),
  ('youtube', 'YouTube', array['video','still_image'], false),
  ('website', 'Websites', array['still_image'], false)
on conflict (channel_key) do nothing;

insert into public.shared_marketing_format_registry
  (format_key, width_px, height_px, media_kind, aspect_label, recommended_channels)
values
  ('img_1200x628', 1200, 628, 'still_image', '1.91:1', array['facebook','instagram','x','linkedin','website']),
  ('img_1080x1080', 1080, 1080, 'still_image', '1:1', array['facebook','instagram','tiktok','linkedin','x']),
  ('img_1080x1350', 1080, 1350, 'still_image', '4:5', array['instagram','facebook']),
  ('img_1080x1920', 1080, 1920, 'still_image', '9:16', array['instagram','facebook','tiktok','snapchat']),
  ('img_1920x1080', 1920, 1080, 'still_image', '16:9', array['youtube','website','x']),
  ('img_1500x500', 1500, 500, 'still_image', '3:1', array['x','website']),
  ('img_728x90', 728, 90, 'still_image', 'banner', array['website']),
  ('img_300x250', 300, 250, 'still_image', 'medium_rectangle', array['website']),
  ('img_300x600', 300, 600, 'still_image', 'half_page', array['website'])
on conflict (format_key) do nothing;

revoke all on table public.shared_marketing_channel_registry from public, anon, authenticated;
revoke all on table public.shared_marketing_format_registry from public, anon, authenticated;
revoke all on table public.shared_marketing_banner_packages from public, anon, authenticated;
revoke all on table public.shared_marketing_banner_locale_copy from public, anon, authenticated;
revoke all on table public.shared_marketing_banner_assets from public, anon, authenticated;
revoke all on table public.shared_marketing_package_history from public, anon, authenticated;
revoke all on table public.shared_marketing_channel_attribution_events from public, anon, authenticated;

-- RPCs intentionally omitted until schema YES; follow-up candidate will add security-definer
-- list/upsert/publish/withdraw/seller-read with program_kind filters and private storage URLs.

commit;
