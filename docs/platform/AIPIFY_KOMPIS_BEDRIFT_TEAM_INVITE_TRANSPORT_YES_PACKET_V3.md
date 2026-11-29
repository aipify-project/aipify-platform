# Team invite transport YES packet (Customer Operational Master V3)

**Status:** CODE_READY · **delivery OFF** · no send · no user create

## Current Core truth

| Contract | Status |
| --- | --- |
| `invite_organization_user(email, role)` | Stub — logs + `{status:'invited'}` only · no membership row |
| Accept invite RPC | Missing |
| Email template `locales/*/emails/` | Missing |
| `TEAM_INVITE_DELIVERY_CONNECTED` | `false` (`lib/app-portal/team/invite-transport.ts`) |
| `ADMIN_PROVISION_INVITE_DELIVERY_CONNECTED` | `false` |

## Prepare-only helper

`prepareTeamInviteTransport({ email, role })` validates and returns `send:false`.

## Exact YES required before LIVE invite

1. Core membership + invitation persistence RPC (replace stub) + accept flow  
2. Email transport connected with template in all core locales  
3. Named Staging QA with disposable addresses + cleanup  
4. Explicit owner YES naming invite delivery for APP/Bedrift  

Until then: UI shows `inviteSoon`; no invite form sends mail.
