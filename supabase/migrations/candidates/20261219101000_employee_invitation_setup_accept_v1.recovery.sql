-- Recovery drops the employee setup accept function only.
-- Does not delete invitations, memberships, or user rows.

drop function if exists public.accept_organization_employee_invitation(text);
