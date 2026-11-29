# Appearance published snapshot YES packet (Operational Master V2)

**Status:** APPROVAL_READY · **not applied** · local disposable PG FUNCTIONAL_PASS

Visitor bind remains blocked until this SQL + grants apply, then a separate Public Chain bind YES.

---

## Order

### 1) Schema YES (Staging first recommended)

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql` |
| SHA256 | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` |
| Staging | `auedugihkduoaikfusqe` |
| Production | `qbcqoixhrvhnuwphefvw` |
| Effect | published table + publish RPC + public get RPC · EXECUTE revoked |
| Rollback | DROP get · DROP publish · DROP TABLE |
| Depends | appearance draft settings schema already LIVE |

### 2) Grants YES (after schema PASS)

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql` |
| SHA256 | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` |
| Effect | RLS · publish EXECUTE authenticated · public get EXECUTE anon+authenticated · no table SELECT |
| Rollback | REVOKE EXECUTE |

### 3) Public Chain bind YES (after Staging/Production grants)

Named **Website Kompis Public Chain** — published DTO read only; exact file/hash diff; regression suite. Does not include this SQL.

---

## Local evidence (disposable Postgres.app)

- Schema leaves EXECUTE revoked for anon/authenticated
- Grants: anon get true · auth publish true · anon table SELECT false
- publish draft → public get returns soft_indigo · no organization_id/published_by leak
- cross-tenant domain mismatch → `domain_not_bound`
- missing install → `install_not_found`

## Copy-paste Staging schema YES

> Staging YES: apply `website_kompis_appearance_published_snapshot_v1.sql` SHA256 `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` to `auedugihkduoaikfusqe` only. No grants. No Production. No freeze.
