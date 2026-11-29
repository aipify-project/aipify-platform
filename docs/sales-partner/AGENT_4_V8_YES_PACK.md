# Agent 4 — V8 YES pack (activation execution)

**This file is a work order / decision pack — NOT a signed YES.**  
No SQL, send, writer, storage, or embed gate was applied in the V8 job.

## Environments

| Env | Project ref | Code |
|-----|-------------|------|
| Staging Core | `auedugihkduoaikfusqe` | Apply + verify first |
| Production Core | `qbcqoixhrvhnuwphefvw` | Separate YES after Staging proof |
| App (Vercel) | both Production projects | Ordinary code may merge when CI green |

## Preflight facts (verified 2026-11-29, V8)

| Check | Staging | Production |
|-------|---------|------------|
| `sales_partner_program_branding` | **absent** | **absent** |
| Stub candidate SHA `b86bfcee…` | file present | — |
| Executable candidate | prepared (new SHA below) | — |
| `_presence_tenant_for_auth` | present | present |
| `_mta_require_organization` | **absent** | n/a for this apply |
| `_app_has_canonical_admin_capability` | **absent** | present |
| Attribution ledger `20261129000000` | used by other migration | used by other migration |
| Attribution apply version `20261129180000` | **unused** | **unused** |
| MM tables / ledger `20261129002137` + `20261129002438` | present | present — **do not reapply** |
| Branding / PoA / email / MM Production gates | all `false` | all `false` |

Membership for branding executable uses `_presence_tenant_for_auth` + `organization_users` + `is_platform_admin` (works on both envs).

---

## Gate 1 — Branding SQL apply (Staging first)

**Exact YES text (copy verbatim + fill blanks):**

```
AIPIFY.SALES_PARTNER.COMMERCIAL.BRANDING.SQL.APPLY.YES
ENV=staging
PROJECT_REF=auedugihkduoaikfusqe
FILE=docs/platform/sql-candidates/sales_partner_program_branding_v1_executable.sql
SHA256=87ab00da14dbcd7efced5ee3fb1bd4318a3802e482958829abf08fd2402eb2cc
YES_REF=
APPLIED_BY=
```

**Preflight commands**

```bash
shasum -a 256 docs/platform/sql-candidates/sales_partner_program_branding_v1_executable.sql
# expect 87ab00da14dbcd7efced5ee3fb1bd4318a3802e482958829abf08fd2402eb2cc
```

```sql
-- Staging
select to_regclass('public.sales_partner_program_branding') as branding; -- null
select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and proname in ('_presence_tenant_for_auth','is_platform_admin');
```

**Apply (only after YES):** paste file body via approved SQL apply path for `auedugihkduoaikfusqe` only.

**Postflight**

```sql
select to_regclass('public.sales_partner_program_branding') as branding; -- must be non-null
select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and proname in (
   'get_sales_partner_program_branding','upsert_sales_partner_program_branding',
   '_sp_branding_resolve_organization'
 );
-- Authenticated member session: get_sales_partner_program_branding returns ok JSON for caller org only
-- Cross-tenant / anon: denied
```

**Then (separate flip after RPC read-back proof):** set `SALES_PARTNER_BRANDING_WRITES_ACTIVATED=true` in app for that environment only.

**Production branding YES** — same file/SHA, `ENV=production` `PROJECT_REF=qbcqoixhrvhnuwphefvw`, only after Staging postflight.

**Rollback:** set `SALES_PARTNER_BRANDING_WRITES_ACTIVATED=false`. No DROP/delete without a separate named YES.

---

## Gate 2 — Product of Aipify attribution persistence

**Exact YES text:**

```
AIPIFY.SALES_PARTNER.PRODUCT_OF_AIPIFY.ATTRIBUTION.PERSISTENCE.YES
ENV=staging
PROJECT_REF=auedugihkduoaikfusqe
FILE=supabase/migrations/candidates/20261129180000_sales_partner_product_of_aipify_attribution_persistence_v1.sql
LEDGER_VERSION=20261129180000
CONTENT_SHA256=006f1c3fe524e5e00b365af5dc54330243eae4101cabcabe306ab9ebc3548fcc
YES_REF=
APPLIED_BY=
```

**Do not** use `20261129000000` (already used by `implementation_blueprint_phase108_customer_journey_intelligence.sql`).

**Preflight**

```sql
select version from supabase_migrations.schema_migrations where version = '20261129180000'; -- empty
```

**After apply + evidence:** `SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED=true` for that env.

**Shared platform analytics** (Agent 3 co-owner — separate YES):

```
AIPIFY.PRODUCT_ATTRIBUTION.CLICK.PERSISTENCE.YES
→ AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED
```

**Rollback:** flip constants false; stop RPC writes; preserve audit rows. No DROP without separate YES.

**Production:** identical FILE/SHA/VERSION with `ENV=production` after Staging proof.

---

## Gate 3 — Email Staging send (one recipient)

```
AIPIFY.SALES_PARTNER.COMMERCIAL.EMAIL.STAGING.SEND.YES
ENV=staging
PROJECT_REF=auedugihkduoaikfusqe
RECIPIENT=<owner fills exact address — do not guess>
TRANSPORT=existing_core_outbox
MASS_SEND=false
NEW_USERS=false
YES_REF=
```

Then `SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED=true` for Staging only.  
Provider message id / transport accept ≠ delivered/read.  
Coordinate shared transport flags with Agent 3 — do not open/close Agent 3 gates unilaterally.

## Gate 4 — Email Production send

```
AIPIFY.SALES_PARTNER.COMMERCIAL.EMAIL.SEND.YES
ENV=production
PROJECT_REF=qbcqoixhrvhnuwphefvw
REQUIRES=Staging transport-accept evidence
YES_REF=
```

Then `SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED=true`.

---

## Gate 5 — Marketing materials Production (schema already LIVE)

Do **not** reapply ledger `20261129002137` / `20261129002438`.

| Exact YES | Constant |
|-----------|----------|
| `MARKETING_MATERIALS_PRODUCTION_WRITES_OWNER_YES` | same constant → true |
| `MARKETING_MATERIALS_PRODUCTION_STORAGE_OWNER_YES` | same constant → true |
| `MARKETING_MATERIALS_PUBLIC_EMBED_ACTIVATED` | same constant → true |

Staging YES does **not** transfer. No unauthorized Production testwrites.

---

## Legal (non-blocking)

Draft routes LIVE as drafts. See `docs/legal/AIPIFY_LEGAL_PUBLIC_PAGES_REVIEW_PACK_V7.md`.  
Owner legal YES required before removing draft status. Not part of SQL/send gates above.

## Non-goals

No #584 merge · no Stripe invention · no Agent 1 checkout edits · no parallel mailer · no Kompis public-chain edits · no new Staging logins/users · no DROP/seed/delete · no false LIVE claims.
