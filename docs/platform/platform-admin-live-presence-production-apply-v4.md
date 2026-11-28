# Platform Admin live presence — Production apply V4

## Target

| Field | Value |
|---|---|
| Project | Aipify Core Production |
| Ref | `qbcqoixhrvhnuwphefvw` |
| Candidate | `docs/platform/sql-candidates/platform_admin_global_live_status_presence_snapshot_v1.sql` |
| Repo migration copy | `supabase/migrations/20261128211100_platform_admin_global_live_status_presence_snapshot_v1.sql` |
| SHA-256 | `11d5e9b3159f3fc894ddf5ccffd27002229e697501b3bc427760c7a022e58a79` |
| Ledger name | `platform_admin_global_live_status_presence_snapshot_v1` |
| Ledger version | `20261128211100` |
| Staging (`auedugihkduoaikfusqe`) | Already applied — **not reapplied** |

## Owner approval

`YES PRODUCTION APPLY` for the exact candidate SHA above. No secrets, no Stripe, no GA4 credential changes, no Production heartbeat writer activation.

## Preflight (before apply)

- Exact SHA matched recorded `.sha256`
- Dependencies present: `is_platform_admin()`, `platform_admins`, `csp_partner_profiles`, `users`
- Objects absent: table + snapshot/heartbeat RPCs
- Ledger absent for `20261128211100`
- Grants in candidate: EXECUTE to `authenticated` only on public RPCs; table revoked from anon/authenticated; helper RPC execute revoked — no new rights beyond candidate

## Apply

- One controlled apply via `node scripts/supabase-apply-sql.mjs apply --file supabase/migrations/20261128211100_platform_admin_global_live_status_presence_snapshot_v1.sql`
- Result: `applied`

## Postconditions (Production)

- Ledger row `20261128211100` / `platform_admin_global_live_status_presence_snapshot_v1`
- Table `platform_live_presence_heartbeats` exists, RLS enabled, no anon/authenticated table grants, 0 policies (deny-by-default + revoke)
- `upsert_platform_live_presence_heartbeat`: EXECUTE authenticated only; anon false
- `get_platform_admin_live_status_presence_snapshot`: EXECUTE authenticated only; anon false
- `_platform_live_presence_resolve_portal`: EXECUTE false for anon and authenticated
- Snapshot without platform admin JWT: **Not authorized**
- No Production test writes performed

## App behaviour after apply

- `PLATFORM_LIVE_PRESENCE_WRITERS_ACTIVATED = false` until a separate owner YES for Agents 1/2
- Online top-bar metrics stay **not_measured** (dash) so empty heartbeat tables do not present a misleading 0
- Registry “today” metrics and limited Console OK remain available
- Visitors today remain Agent 3 unavailable until GA4 Data API access

## Rollback plan (DO NOT RUN unless owner orders YES)

```sql
-- Production only, after explicit approval
drop function if exists public.get_platform_admin_live_status_presence_snapshot();
drop function if exists public.upsert_platform_live_presence_heartbeat(text, text);
drop function if exists public._platform_live_presence_resolve_portal(text);
drop table if exists public.platform_live_presence_heartbeats;
-- Then remove ledger row 20261128211100 only if DDL drop succeeded.
```
