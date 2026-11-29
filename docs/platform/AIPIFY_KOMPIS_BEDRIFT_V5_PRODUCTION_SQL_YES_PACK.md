# Kompis Bedrift V5 — Production SQL YES pack

**Status:** APPROVAL_READY · **not applied**  
**Prerequisite:** Staging apply of the same four files must PASS first (currently BLOCKED — Staging Identity/Team RPC drift).  
**Target after Staging PASS:** Production `qbcqoixhrvhnuwphefvw` only  
**Order:** exact · stop on mismatch · no reapply

---

## Readonly Production catalog (2026-11-29)

| Object | Present |
| --- | --- |
| `get_customer_team_center()` | yes · body does **not** yet join `organization_users.status` |
| `has_organization_permission(text)` | yes |
| `_app_is_non_production_identity(text,text)` | yes |
| `suspend_organization_user(uuid)` / `update_organization_user_role` | yes |
| `team_invitations` | yes |
| `restore_organization_user(uuid)` | **no** |
| `website_kompis_appearance_settings` (draft) | yes |
| `website_kompis_appearance_published` + publish/public RPCs | **no** |
| `_irp_require_permission(text)` | **no** (exists as `(text, uuid)`) |
| `_mta_require_organization()` | **no** (exists as `(uuid)`) |

---

## Exact files (same SHAs as Staging YES)

| # | File | SHA256 |
| --- | --- | --- |
| 1 | `docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql` | `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` |
| 2 | `docs/platform/sql-candidates/restore_organization_user_v1.sql` | `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` |
| 3 | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` |
| 4 | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` |

---

## Note on item 2 (restore)

Candidate body mirrors `suspend_organization_user` call shape. Production helpers exist as:

- `_irp_require_permission(text, uuid DEFAULT NULL)`
- `_mta_require_organization(uuid DEFAULT NULL)`

One-arg / zero-arg calls therefore resolve via defaults (same as live suspend).

---

## Copy-paste Production YES (after Staging PASS)

> Production YES: apply files 1→4 under `docs/platform/sql-candidates/` with the SHA256 values listed above to `qbcqoixhrvhnuwphefvw` only, in order, after Staging auedugihkduoaikfusqe PASS for the same SHAs. No reapply. No public-chain bind. No invite email. No checkout/provision/presence. Stop on SHA or dependency mismatch. Post-apply QA: team status/suspend/restore/roles/tenant isolation + Appearance publish/public-get RLS+grants.

---

## Post-apply QA (Production)

1. Suspend → Team list shows `suspended` (requires item 1)
2. Restore → status `active` (requires item 2 runtime OK)
3. Role update still works
4. Cross-tenant denial
5. Appearance: publish draft → public get allowlisted DTO · no org/user PII · table SELECT denied to anon
6. `PUBLISH_LIVE` / visitor bind remain separate YES

## Forbidden

Public-chain freeze edits · email send · new test users · DNS · checkout/provision/presence flips
