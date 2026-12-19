-- Recovery drops the employee setup accept function only.
-- Does not delete invitations, memberships, profiles, or user rows.
-- Tables created on Staging because they were absent are retained.

drop function if exists public.accept_organization_employee_invitation(text);
