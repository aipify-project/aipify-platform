# AIPIFY_PUBLIC_GROWTH_SUPPORT_ACTIVATION_MASTER_V4 — Report

**Agent 3** · `feat/public-growth-support-activation-master-v4`  
Worktree: `aipify-core-support-complete-two-way-communication-v1`  
Base: `origin/main` `@ a4c152bba` (#542) · #541 `9bb89cda9` ancestor OK  
Pack SoT: `docs/platform/AIPIFY_PUBLIC_GROWTH_SUPPORT_ACTIVATION_PACK_V3.md`

## Production baseline (#541)

| Surface | Deploy | Commit |
|---|---|---|
| `aipify.ai` | `dpl_7d7UCebLBvjdt1AeUm52Cp3hVXBX` READY | `ab9405dce` (includes #541) |
| `app.aipify.ai` | `dpl_8DXLbjHzYdunsmMwMYcbZMpinTwH` READY | `ab9405dce` |

Sitemap LIVE: `/`, `/privacy`, `/terms`, `/growth-partners`, `/certified-sales-partner`, `/contact/support` only.

---

## A — Notify SQL — BLOCKED (no apply)

See `docs/platform/AIPIFY_SUPPORT_NOTIFY_SQL_V4_APPLY_STOP.md`.

| Env | Status |
|---|---|
| Staging | Missing `presence_notifications` / `record_presence_notification` |
| Production | Ready for candidate but blocked until Staging proof |

## B — Support integration — INTEGRATION_READY / partial LIVE

| Path | Status |
|---|---|
| Admin send → APP customer_visible history | **LIVE** |
| Customer reply → Admin | **LIVE** |
| Presence unread on reply | **BLOCKED** (SQL not applied) |
| Partner vs APP separation | Existing contracts preserved |
| SUP-1067A439 | Read-only |
| E2E | **BLOCKED** (no authorized sessions) |

### Owner E2E recipe (after notify SQL LIVE)

1. Platform Admin: APP-tenant ticket (not web guest).  
2. Draft → Send → expect `inbox_persisted` / email not sent.  
3. Expect presence notification → `/app/support/requests/{id}`.  
4. APP user: history + reply.  
5. Admin sees inbound; internal notes never in APP.

## C — GA4 Data API — BLOCKED

| Item | Evidence |
|---|---|
| Client measurement | `NEXT_PUBLIC_GA_MEASUREMENT_ID` present on Vercel Production (encrypted) |
| Data API property ID | **UNSET** (`GA4_PROPERTY_ID` / `GOOGLE_ANALYTICS_PROPERTY_ID`) |
| Data API credentials | **UNSET** |
| Adapter | Fail-closed `visitor-today-ga4-adapter.ts` → unavailable |
| Agent 4 | `#542` notes visitors remain Agent 3 unavailable until Data API |

```text
YES ADD server-only GA4 Data API env (names only):
GA4_PROPERTY_ID + GA4_DATA_API_CREDENTIALS_JSON (or GOOGLE_APPLICATION_CREDENTIALS)
same property as public consented measurement; Staging/preview verify first;
then YES enable Production visitorsToday activeUsers (delayed, not realtime).
```

## D — GSC — BLOCKED submit

No authorized Search Console session/API in this agent.  
Sitemap/robots/canonical public set verified read-only.  
Recipe: `docs/marketing/GSC_OWNER_RECIPE_V2.md`.

```text
YES GSC: under authorized Search Console for aipify.ai,
submit https://aipify.ai/sitemap.xml only; no URL removals; no bulk indexing.
```

## E — Email Staging verify — CODE_READY / gates false

| Check | Result |
|---|---|
| Unit fixtures | PASS (`email-transport.test.ts`) |
| Prod gates | `SUPPORT_EMAIL_*=false` unchanged |
| Provider key names | `RESEND_API_KEY` exists on Vercel (not used; no send) |
| Guest token | Opaque path; no auto-link; expiry/mismatch tests PASS |
| Public mailto | Not restored |

```text
YES Staging support email verification with named test recipient list
using existing Resend config; still leave Production SUPPORT_EMAIL_* false
until separate Production YES.
```

## F — Legacy / freeze — NOT approved (report only)

| Item | Status |
|---|---|
| Matrix | `lib/marketing/public-legacy-activation-matrix-v3.ts` — no apply |
| Freeze drift | 3 files — `docs/platform/PUBLIC_CHAIN_FREEZE_DRIFT_REPORT_V3.md` |
| Risk | Drifted public-chain hashes vs freeze gate; do not rebaseline without named YES |

## G — Cross-agent

| Agent | Contract |
|---|---|
| 1 | `purchase` / `begin_checkout` require `coreValidated` — no fictitious purchase |
| 2 | APP support inbox LIVE; notify waits on SQL |
| 4 | `activeUsers` / visitorsToday unavailable until GA4 Data API YES |

## H — Release

Documentation + apply-stop evidence only in this PR. No unauthorized activations.  
Journey **not COMPLETE**.

## Remaining YES (exact)

1. Staging presence foundation **or** Production-only notify SQL override  
2. Then notify SQL Staging→Production (same SHA)  
3. GA4 Data API env + wiring  
4. GSC sitemap submit  
5. Staging email verification with named recipients (Prod gates stay false)  
6. Legacy / freeze (still not approved)  
