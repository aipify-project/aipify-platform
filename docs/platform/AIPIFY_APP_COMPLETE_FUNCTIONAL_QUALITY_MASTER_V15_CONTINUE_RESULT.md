# AGENT 2 — V15 CONTINUE UNTIL ACTUAL DELIVERY — RESULT

Token: **YES_AGENT2_V14_STAGING_DECISIONS_1_TO_4** used for Staging SQL only.  
Not E2E_VERIFIED / COMPLETE (no authorized authenticated session).

## Delivery SHAs

| Item | Value |
| --- | --- |
| Staging SQL + APP link fixes | PR **#637** merge `5639d4fde` |
| Settings / multi-website / ES | PR **#638** merge `731975416` |
| Production aipify-platform (#637) | `dpl_E8uzXtHpq6CJngJb2eSBDLoqBqqU` READY |
| Production aipify-platform-iz5z (#637) | `dpl_8mBxGwY76uD84jMhce1HXAjUGYd1` READY |
| Production aipify-platform (#638 tip) | `dpl_4BjZaTGjMmUU7G8VkcfMtKCpyzCv` READY (`app.aipify.ai`) |
| Production aipify-platform-iz5z (#638 tip) | `dpl_7CjVxZ2Drzhwu17GiP1cN7dCa8Vd` READY (`aipify.ai`) |

## A — Staging SQL (`auedugihkduoaikfusqe`)

| # | File | SHA256 | Result |
| --- | --- | --- | --- |
| 1 | `staging_bedrift_identity_team_prerequisite_v13.sql` | `b5e9637d…` | **APPLIED** |
| 2 | `get_customer_team_center_member_status_v1.sql` | `0cd4902b…` | **APPLIED** |
| 3 | `restore_organization_user_v1.sql` | `ee604acce…` | **APPLIED** |
| 4 | `website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf…` | **APPLIED** |
| 5 | `website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f47…` | **APPLIED** |

Postflight: team/restore/suspend/update present; last-owner containment; appearance published table + RPCs; **PUBLIC/anon EXECUTE revoked** on team RPCs. Visitor FAQ exact-one untouched. **No Production SQL.**

## Page-by-page corrections

| Route / control | Original defect | Fix | Test | LIVE |
| --- | --- | --- | --- | --- |
| Staging Bedrift Core | Missing team status/restore RPCs | Applied SQL 1–3 | Postflight inspect | Staging Core |
| Staging Appearance Core | Published snapshot missing | Applied SQL 4–5 | Postflight | Staging schema; WRITER/PUBLISH flags still false |
| Integrations help hrefs (7 locales) | Deep `/app/support/knowledge/aipify/...` pages missing | Point to `/app/support/knowledge` | continue.test | #637 |
| `/app/support` | Redirected to history while Admin Kundeservice is requests | Redirect + alias → `/app/support/requests` | continue.test | #637 |
| Team restore errors | Any failure → “Core not applied” | 503 → restoreBlocked; else actionError; soft copy 7 locales | continue.test | #637 |
| Appearance reload | Reload gated on writer | Reload enabled when pending only | continue.test | #637 |
| `/app/settings` Security card | Only first link (2FA); security overview unreachable | Secondary links listed under category | round2.test | #638 |
| Settings quiet hours / timezone | Save did not reload; timezone RPC errors ignored | Reload after save; fail on timezone error | round2.test | #638 |
| Billing multi-website manage | Linked hub root | `/app/website-kompis/connection?section=domains` | round2.test | #638 |
| ES `/app/settings` operative copy | English leaks in titles/labels | Spanish operativeCategories + titles | round2.test | #638 |

## Already verified (unchanged this continue)

Foundation nav 34/34 pages · Kundeforhold footer-only · Kundeservice under Admin · dashboard ≤3 recent cases → `/app/support/requests` · Stripe/Canva hidden · purchase fail-closed · invite email OFF · hub/setup FAQ footer removed · Buddy/Kompis naming per locale · quiet hours labels in all 7 locales · Appearance writer-unavailable banner honest · Design Studio entitlement-gated · Support reopen-before-reply · attachments hidden.

## Skill matrix

| Surface | CODE_READY | INTEGRATION_READY | LIVE | OPERATIONAL | E2E | COMPLETE |
| --- | --- | --- | --- | --- | --- | --- |
| Staging Bedrift Core | YES | YES Staging | APP after #637 | Staging Core yes / auth session NO | NO | NO |
| Staging Appearance schema | YES | schema+grants | flags false | draft+snapshot Core | NO | NO |
| Nav / settings / i18n fixes | YES | — | after #637/#638 Production READY | — | NO | NO |

## Remaining YES (actionable)

1. **Production Bedrift/Appearance SQL** — separate exact YES; do **not** replay Staging prerequisite on Production.  
2. **WRITER_LIVE / PUBLISH_LIVE / visitor bind** — named approval.  
3. **Invite email delivery** — Agent 4 / separate YES.  
4. **OAuth / secrets** — separate YES.  
5. **Agent 1 checkout / purchase CTA** — Agent 1 owns.  
6. **Authorized authenticated E2E session** — owner-provided only.

STOP after ordinary merge + Production READY pin. No new task.
