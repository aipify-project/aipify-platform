# AIPIFY_PUBLIC_GROWTH_SUPPORT_ACTIVATION_MASTER_V3 — Report

**Agent 3** · Worktree `aipify-core-support-complete-two-way-communication-v1`  
**Branch** `feat/public-growth-support-activation-master-v3` · base `origin/main` `@ df498c1ab` (#540)  
Agent 1/2/4 worktrees untouched.

## Baseline (verified)

| Item | Evidence |
|---|---|
| #537 in main | Ancestor of `origin/main` (`92c2fbf5c`) |
| Production `aipify.ai` at job start/verify | `dpl_FxEGaqqJXGu5dGfrJugynNB7vnDi` @ `091fb392e` (#534) — includes #537; **not yet** on later #540 HEAD |
| `app.aipify.ai` | Same main family (verify aliases after this PR merge) |
| V2 report | `AIPIFY_PUBLIC_GROWTH_SUPPORT_ANALYTICS_COMPLETE_MASTER_V2_REPORT.md` |

Honest: Production alias lagged newest main (#540) at verify time; #537 features remain on Production via #534 deploy.

## A — Support notify

| Status | CODE_READY |
|---|---|
| Candidate | `docs/sql-candidates/20261128_platform_support_public_reply_app_notify_v1.sql` |
| SHA256 | `b599dab2c473efa5df9d91088789f9a7d18da7fe50358455764b90333d8fe26a` |
| Preflight | Local marker+SHA OK — **not applied** |

## B — Support flow

| Step | Status |
|---|---|
| Admin send → APP customer_visible | **LIVE** (inbox_persisted) |
| Customer reply → Admin | **LIVE** |
| Unread notify | CODE_READY (SQL) |
| Delivery honesty | email_status `not_sent` while gates false |
| SUP-1067A439 | Read-only |
| E2E | **BLOCKED** — no authorized sessions |

Owner recipe: approval pack §1–2 + V2 E2E steps.

## C — Email / guest

| Status | CODE_READY / gated |
|---|---|
| New | `email-transport.ts` · `guest-reply-token.ts` + tests |
| Gates | remain false |
| Public mailto | not restored |

## D — Legacy

| Status | CODE_READY matrix (no apply) |
|---|---|
| SoT | `lib/marketing/public-legacy-activation-matrix-v3.ts` |
| Smoke | `/become-a-partner` → 308 `/growth-partners`; hubs still 200+noindex |

## E — Freeze

| Status | DRIFT reported |
|---|---|
| Doc | `docs/platform/PUBLIC_CHAIN_FREEZE_DRIFT_REPORT_V3.md` |
| Action | None without named Website Kompis Public Chain YES |

## F — SEO

| Check | Result |
|---|---|
| `/` `/growth-partners` `/contact/support` `/privacy` | 200 |
| `/robots.txt` `/sitemap.xml` | 200 · login disallowed |
| `/product` `/pricing` | 200 (legacy noindex until YES) |
| hreflang | LIVE from #537 (same-URL reciprocal) |
| Kompis/Buddy naming | Existing locale policy |

## G — GSC

BLOCKED counts · recipe V2 · no submit.

## H/I — GA4 / Agent 4

| Item | Status |
|---|---|
| Metric aligned | `activeUsers` (= Agent 4 `VISITORS_TODAY_INTEGRATION`) |
| Adapter | Fail-closed · unavailable until YES |
| Agent 4 UI | Untouched worktree |

## J — Conversion journey

| Status | CODE_READY fixtures |
|---|---|
| Contract | `lib/product-analytics/conversion-journey-contract.ts` |
| purchase/begin_checkout | Require `coreValidated` (Agent 1) |
| No Production events | Confirmed |

## K — Release

Safe code in this PR only. Activation pack: `docs/platform/AIPIFY_PUBLIC_GROWTH_SUPPORT_ACTIVATION_PACK_V3.md`.  
Journey **not COMPLETE**.

## Tests run

- `email-transport.test.ts`
- `public-legacy-activation-matrix-v3.test.ts`
- `conversion-journey-contract.test.ts`
- `visitor-today-contract.test.ts`
- `traffic-status.test.ts`
- Notify SQL local preflight

## Remaining YES (samlet)

1. Notify SQL Staging → Production  
2. Email transport activation  
3. Legacy matrix apply  
4. GA4 Data API `activeUsers`  
5. Freeze restore or re-baseline  
6. GSC submit/request  
