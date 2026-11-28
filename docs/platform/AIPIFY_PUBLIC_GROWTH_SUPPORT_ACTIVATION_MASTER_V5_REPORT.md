# AIPIFY_PUBLIC_GROWTH_SUPPORT_ACTIVATION_MASTER_V5 — Report

**Agent 3** · `feat/public-growth-support-activation-master-v5`  
Worktree: `aipify-core-support-complete-two-way-communication-v1`  
Base: `origin/main` `@ 7718ac5a8` · #546 `fee716a5a` in ancestry  
Production: `aipify.ai` `dpl_GVe6X3Q5LhXD8ykQUgeB14bJxtbF` @ `fee716a5a` (#546) READY

## A — Staging presence foundation — CODE_READY (not applied)

Production contract (read-only):
- `presence_notifications` exists; `tenant_id` = **customers.id** (28/28 sample)
- `record_presence_notification(...)` SECURITY DEFINER matches phase25 shape + `archived_at`
- Staging: table/fn still **missing**; `customers`/`companies`/`is_platform` present

| Field | Value |
|---|---|
| File | `docs/sql-candidates/20261128_staging_presence_notifications_foundation_for_support_notify_v1.sql` |
| SHA256 | `1e9dde4ceadff9acbe09222aad879a0f5b6ed888cba7f99cce81d03b4153a47a` |
| Scope | Staging `auedugihkduoaikfusqe` only |
| Local proof | disposable contract note + unit tenant resolver tests |
| Agent 4 | Untouched (no heartbeat changes) |

```text
YES AUTHOR SQL APPLY Staging auedugihkduoaikfusqe
docs/sql-candidates/20261128_staging_presence_notifications_foundation_for_support_notify_v1.sql
SHA256 1e9dde4ceadff9acbe09222aad879a0f5b6ed888cba7f99cce81d03b4153a47a
presence foundation for support notify only; no seeds; no Production.
```

## B — Notify SQL

| Candidate | Status |
|---|---|
| V1 `…_app_notify_v1.sql` SHA `b599dab2…` | **Unchanged**; V4 YES still Staging-first after foundation — **do not run yet** |
| V2 `…_app_notify_v2_customer_tenant.sql` SHA `37b5963b…` | **NEW CODE_READY** — required because V1 passes `company_id` into tenant_id and would soft-fail against customers FK |

V2 resolves `customers.id` via `customers.company_id = ticket.company_id` (oldest customer). Deep link `/app/support/requests/{id}`; no body/PII; platform companies skipped; soft-fail.

```text
YES AUTHOR SQL APPLY Staging (after foundation PASS) then Production
docs/sql-candidates/20261128_platform_support_public_reply_app_notify_v2_customer_tenant.sql
SHA256 37b5963b6e44917cbc1c984f1ace2ff5547eba223e2b0deadb7cfbb083f505ba
replaces V1 tenant binding; V1 file stays archived/unapplied.
```

Owner browser E2E (authorized sessions only): Admin send → APP unread/history → customer reply → Admin inbound. SUP-1067A439 read-only. E2E **BLOCKED** without sessions.

## C — GA4 — CODE_READY setup (no secrets)

| Item | Status |
|---|---|
| Public measurement | `NEXT_PUBLIC_GA_MEASUREMENT_ID` present (Vercel) |
| Numeric property ID | **missing** env `GA4_PROPERTY_ID` |
| Data API credentials | **missing** |
| Adapter | fail-closed; metric `activeUsers` |

Owner clicks (no paste secrets in chat):
1. GA4 Admin → Property settings → copy **Property ID** (digits).  
2. Create service account with Viewer on that property → JSON key in secrets manager.  
3. Set server-only env names: `GA4_PROPERTY_ID`, `GA4_DATA_API_CREDENTIALS_JSON` (or `GOOGLE_APPLICATION_CREDENTIALS` path).  
4. Staging/preview verify → separate Production YES.

## D — GSC — BLOCKED submit

Sitemap LIVE verified (approved URLs only). No authorized GSC session here.  
Owner: Search Console property for `aipify.ai` → Sitemaps → submit `https://aipify.ai/sitemap.xml` only.

## E — Email Staging — CODE_READY verification pack

Gates remain false in Production. Fixtures PASS.  
Provider key **name** present: `RESEND_API_KEY` (not used).

Named recipient list for owner YES (fill real addresses before any send):

| # | Role | Address | Purpose |
|---|---|---|---|
| 1 | Owner mailbox | _(owner fills)_ | public-reply-to-customer dry-run |
| 2 | Support ops | _(owner fills)_ | new-customer-reply-to-support |
| 3 | Discard | _(owner fills)_ | bounce/fail status honesty |

```text
YES Staging support email verification to the three named recipients above only;
Production SUPPORT_EMAIL_* remain false; no mailto restore.
```

## F — Legacy / freeze — decision-ready (not approved)

- Matrix SoT: `lib/marketing/public-legacy-activation-matrix-v3.ts`  
- Freeze drift (3 files): `docs/platform/PUBLIC_CHAIN_FREEZE_DRIFT_REPORT_V3.md`  
- No redirects/deletion/rebaseline without separate YES

## G — Agents

Agent 1 purchase coreValidated · Agent 2 APP inbox · Agent 4 statusbar/`activeUsers` wait

## H — Status

Not COMPLETE. No SQL apply / secrets / email send / redirects / freeze edits in V5.

### Owner action list (priority)

1. YES Staging presence foundation (SHA above)  
2. YES notify v2 Staging → Production after foundation PASS  
3. GA4 property ID + Data API credential env (server-only)  
4. GSC sitemap submit  
5. Staging email named recipients  
6. Legacy/freeze later  
