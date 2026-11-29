# AGENT 2 V14 — Production pack (prepared only)

**Env:** Production `qbcqoixhrvhnuwphefvw`  
**Status:** NOT APPLIED. Separate exact Production YES required after Staging proof.  
**Do not replay** `staging_bedrift_identity_team_prerequisite_v13.sql` on Production.

## Read-only Production inspect (V14)

| Object | Production |
| --- | --- |
| organization_audit_logs / team_invitations | present |
| get_customer_team_center() | present — members.status still **hardcoded `'active'`** |
| suspend / update role | present — **no last-owner containment** |
| restore_organization_user | **missing** |
| _mta_require_organization / _irp_require_permission / _app_is_non_production_identity | present |
| appearance draft settings | present |
| website_kompis_appearance_published | **missing** |
| visitor FAQ exact-one | LIVE (do not reapply) |
| anon EXECUTE get_customer_team_center / suspend | **true** (remaining revoke YES) |

## Exact order if Production YES is granted later

1. `docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql`  
   SHA256 `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857`
2. `docs/platform/sql-candidates/restore_organization_user_v1.sql`  
   SHA256 `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91`  
   Postflight: `has_function_privilege('anon', restore, EXECUTE)` must be **false**. Candidate grants authenticated only; default PUBLIC execute must be revoked if still true — **stop and named revoke YES** rather than inventing a sixth file.
3. `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql`  
   SHA256 `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a`
4. `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql`  
   SHA256 `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0`

Rollback: restore prior `get_customer_team_center` body from `20261936000000_app_production_experience_consistency_v1.sql`; `DROP FUNCTION restore_organization_user(uuid)` only; drop appearance published table/functions only if empty / created by this pack. **No customer data DROP.**

## Separate remaining Production YES (not this pack)

- Last-owner suspend/demote containment (Production bodies lack it; Staging prerequisite adds it).
- Revoke anon EXECUTE on existing team RPCs.
- WRITER_LIVE / PUBLISH_LIVE / visitor bind freeze.
- Invite email / OAuth / purchase.

No Production data copy from Staging.
