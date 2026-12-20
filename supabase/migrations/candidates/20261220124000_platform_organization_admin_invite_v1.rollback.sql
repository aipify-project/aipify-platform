-- Recovery for platform organization administrator invite V1.
-- Drops the new writer and audit table. Does not delete invitation history rows.

drop function if exists public.invite_platform_portal_organization_admin(
  uuid, text, text, boolean, text, text
);

drop table if exists public.platform_organization_admin_invites;
