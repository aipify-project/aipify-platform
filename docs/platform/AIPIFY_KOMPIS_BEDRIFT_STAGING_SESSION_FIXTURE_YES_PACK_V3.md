# Kompis Bedrift Staging session fixture YES pack V3

**Target:** Staging only `auedugihkduoaikfusqe` · **never** Production `qbcqoixhrvhnuwphefvw`  
**Status:** APPROVAL_READY · no seeds applied by Agent 2

## Purpose

Minimal authorized sessions for Bedrift customer workflow QA when none exist.

## Requested fixtures (owner YES required)

| Role | Count | Use |
| --- | --- | --- |
| Organization owner | 1 | role change, suspend (other user), knowledge approve, documents create metadata |
| Administrator | 1 | same admin paths |
| Support / staff | 1 | knowledge, meetings list/create, ask employee knowledge |
| Cross-tenant denial user (other org) | 1 | documents/knowledge/comms denial |

## Scope of actions (Staging)

- List team · update_organization_user_role · suspend_organization_user  
- Documents metadata create (no new storage writers)  
- EKE create/approve/ask/search  
- Communications/meetings list+create (no external email)  
- Appearance save only if already authorized session (writer gate Staging path)

## Forbidden without separate YES

- Production writes  
- Real invite email send  
- New auth users beyond this pack  
- Stripe / Agent 1 branch  
- Service-role impersonation as end user  

## Cleanup

Deactivate fixture users · delete test communications/meetings/document metadata created in the session · leave audit history intact.

## Copy-paste YES

> Staging YES: create the Bedrift session fixture set in `AIPIFY_KOMPIS_BEDRIFT_STAGING_SESSION_FIXTURE_YES_PACK_V3.md` on `auedugihkduoaikfusqe` only. No Production. No invite email. Cleanup after QA.
