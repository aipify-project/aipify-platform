# Samlet aktiveringspakke V3 — Agent 3

**Ingen apply / secrets / e-postsending / nye redirects / freeze / GSC submit / GA4 API i denne jobben.**  
Staging `auedugihkduoaikfusqe` · Production `qbcqoixhrvhnuwphefvw`

---

## 1) Notify SQL (APP unread on public reply)

| Field | Value |
|---|---|
| File | `docs/sql-candidates/20261128_platform_support_public_reply_app_notify_v1.sql` |
| SHA256 | `b599dab2c473efa5df9d91088789f9a7d18da7fe50358455764b90333d8fe26a` |
| Local preflight | Markers + SHA verified (`NOTIFY_SQL_PREFLIGHT_OK`) |
| Effect | After send: presence notification for non-platform tenants; deep link `/app/support/requests/{id}`; no body/PII; soft-fail; dedupe index |
| Delta | Index `presence_notifications_support_reply_msg_uidx` + replace `platform_support_send_public_reply` |
| Grants | Same as existing send RPC (authenticated, service_role) |
| Rollback | Drop index; restore body from `20261127_platform_support_send_public_reply_v1.sql` |

```text
YES AUTHOR SQL APPLY Staging auedugihkduoaikfusqe
docs/sql-candidates/20261128_platform_support_public_reply_app_notify_v1.sql
SHA256 b599dab2c473efa5df9d91088789f9a7d18da7fe50358455764b90333d8fe26a
APP support reply notification only; no email.
```

```text
YES AUTHOR SQL APPLY Production qbcqoixhrvhnuwphefvw
(same file + SHA256 after Staging verify)
APP support reply notification only; no email.
```

---

## 2) E-post transport + gjest

| Field | Value |
|---|---|
| Gates (code) | `SUPPORT_EMAIL_TRANSPORT_ENABLED=false` · `SUPPORT_EMAIL_DELIVERY_LIVE=false` |
| Integration | `lib/platform-portal/support-center/email-transport.ts` · `guest-reply-token.ts` |
| Behaviour now | Always `blocked_gate_off` / `not_sent` — never claims sent |
| Guest | Opaque token path `/support/guest-reply/{token}`; no auto-link by email |
| Provider reqs | See `SUPPORT_EMAIL_PROVIDER_REQUIREMENTS` (env key names only) |
| Forbidden | mailto support@/partners@ on public site; CSP sales sender reuse |

```text
YES ACTIVATE SUPPORT_EMAIL_TRANSPORT_ENABLED + SUPPORT_EMAIL_DELIVERY_LIVE
after Staging provider/domain/rate-limit/idempotency/guest-token verify,
then separate Production YES. No Production test sends without named ticket list.
```

---

## 3) Legacy redirects / 410

| Field | Value |
|---|---|
| Code matrix | `lib/marketing/public-legacy-activation-matrix-v3.ts` |
| Docs | `docs/marketing/PUBLIC_LEGACY_301_EXACT_MATRIX_V2.md` (prior) + V3 code SoT |
| Apply surface | `lib/marketing/public-redirects.ts` only when YES |
| Deletion | Separate YES |

```text
YES APPLY LEGACY ACTIVATION MATRIX V3 propose_301 + propose_410 rows from
lib/marketing/public-legacy-activation-matrix-v3.ts into public-redirects.ts /
Next gone handling; no physical deletion; Knowledge keep_noindex excluded;
no freeze edits.
```

---

## 4) GA4 Data API (visitor-today / activeUsers)

| Field | Value |
|---|---|
| Metric | `activeUsers` (aligned Agent 3 + Agent 4 `VISITORS_TODAY_INTEGRATION`) |
| Window | Calendar day · authoritative platform TZ |
| Adapter | `visitor-today-ga4-adapter.ts` fail-closed |
| Freshness | Delayed — never “realtime” |
| Env keys (names) | `GA4_PROPERTY_ID` / `GOOGLE_ANALYTICS_PROPERTY_ID` · `GA4_DATA_API_CREDENTIALS_JSON` or `GOOGLE_APPLICATION_CREDENTIALS` |

```text
YES WIRE GA4 Data API activeUsers for Platform status bar visitorsToday
same property as public consented measurement; Staging verify first;
delayed reporting OK; never label realtime; no client secrets.
```

---

## 5) Freeze

See `docs/platform/PUBLIC_CHAIN_FREEZE_DRIFT_REPORT_V3.md` — restore **or** re-baseline YES (named Website Kompis Public Chain).

---

## 6) GSC

| Field | Value |
|---|---|
| Sitemap | `https://aipify.ai/sitemap.xml` |
| Robots | `https://aipify.ai/robots.txt` |
| Recipe | `docs/marketing/GSC_OWNER_RECIPE_V2.md` |
| Counts | BLOCKED without authorized GSC login |

```text
YES GSC: submit sitemap https://aipify.ai/sitemap.xml and/or request indexing
for listed URLs only, under authorized Search Console access.
```
