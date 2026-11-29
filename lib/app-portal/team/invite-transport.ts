/**
 * Bedrift / APP team invite transport contract — CODE_READY, delivery OFF.
 * Feature owner: CUSTOMER APP. Email send requires separate owner YES.
 *
 * Persistence path (no email): POST /api/app/employees/action
 *   action_type=invite_employee → perform_employee_management_action
 *   (seat-gated; returns setup_link; does not send mail).
 * Core invite_organization_user remains a non-operational stub (logs only).
 */

export const TEAM_INVITE_DELIVERY_CONNECTED = false as const;

/** Roles accepted by Core organization_users / invite_organization_user. */
export const TEAM_INVITE_ROLES = [
  "owner",
  "administrator",
  "manager",
  "support_agent",
  "viewer",
] as const;

export type TeamInviteRole = (typeof TEAM_INVITE_ROLES)[number];

export type TeamInviteTransportPacket = {
  deliveryConnected: false;
  coreRpc: "perform_employee_management_action";
  persistenceAction: "invite_employee";
  stubRpc: "invite_organization_user";
  permissionRequired: "users.create";
  acceptRpc: null;
  emailTemplate: null;
  persistence: "employee_profile_and_invitation_rows_setup_link_no_email";
  blockedReasons: readonly string[];
};

export const TEAM_INVITE_TRANSPORT_PACKET: TeamInviteTransportPacket = {
  deliveryConnected: false,
  coreRpc: "perform_employee_management_action",
  persistenceAction: "invite_employee",
  stubRpc: "invite_organization_user",
  permissionRequired: "users.create",
  acceptRpc: null,
  emailTemplate: null,
  persistence: "employee_profile_and_invitation_rows_setup_link_no_email",
  blockedReasons: [
    "TEAM_INVITE_DELIVERY_CONNECTED=false — no outbound invite email",
    "ADMIN_PROVISION_INVITE_DELIVERY_CONNECTED=false",
    "invite_organization_user is stub-only; UI uses invite_employee for rows",
    "no accept_* Core contract for public invite tokens beyond setup_link",
    "no team invite email template under locales/*/emails/",
  ],
};

export type PrepareTeamInviteInput = {
  email: string;
  role: string;
};

export type PrepareTeamInviteResult =
  | {
      ok: true;
      prepared: true;
      send: false;
      email: string;
      role: TeamInviteRole;
      reason: "delivery_not_connected";
    }
  | {
      ok: false;
      prepared: false;
      send: false;
      error: "invalid_email" | "invalid_role" | "delivery_not_connected";
    };

export function prepareTeamInviteTransport(
  input: PrepareTeamInviteInput,
): PrepareTeamInviteResult {
  const email = input.email.trim().toLowerCase();
  if (!email.includes("@") || email.length < 5) {
    return { ok: false, prepared: false, send: false, error: "invalid_email" };
  }
  const role = input.role.trim().toLowerCase();
  if (!TEAM_INVITE_ROLES.includes(role as TeamInviteRole)) {
    return { ok: false, prepared: false, send: false, error: "invalid_role" };
  }
  return {
    ok: true,
    prepared: true,
    send: false,
    email,
    role: role as TeamInviteRole,
    reason: "delivery_not_connected",
  };
}
