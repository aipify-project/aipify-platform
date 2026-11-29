# AGENT 2 — APP COMPLETE FUNCTIONAL QUALITY MASTER V15 — RESULT

origin/main at start: `a8b393f8d` (#629). Isolated worktree. #584 not merged. SQL **SKIP** — `YES_AGENT2_V14_STAGING_DECISIONS_1_TO_4` not supplied.

## Delivery

| | |
| --- | --- |
| PR | [#631](https://github.com/aipify-project/aipify-platform/pull/631) MERGED |
| Merge SHA | `6546eae995986088e7acd2ddf39299631b0c3c7a` |
| Production READY `aipify-platform` | `dpl_9qDepkLrrwZsUBDhSSv3eYfWiiYJ` |
| Production READY `aipify-platform-iz5z` | `dpl_Fpd8gkwBAbKtG7AcwNSFP5ibyWta` |


Not E2E_VERIFIED / COMPLETE (no authorized authenticated session).

## Route register

| Request | Route / control | Current | This job | Test |
| --- | --- | --- | --- | --- |
| Remove FAQ from integrations | `/app/integrations` hub | Already removed (V8) | unchanged | pin |
| Remove FAQ from integrations | setup footer FAQ link | Duplicate of private setup guide | **removed** | `functional-quality-v15.test.ts` |
| Setup help stays private KC | setup guide href | `/app/support/knowledge/...` | kept | pin |
| Kundeforhold bottom only | sidebar footer `accountProfile` | already footer-only | unchanged | pin |
| Kundeservice under Admin | `ADMINISTRATION_NAV` `supportTickets` | already there | unchanged | pin |
| Dashboard max 3 cases + Se alle | `/app/dashboard` → `/app/support/requests` | `slice(0,3)` + `SUPPORT_REQUESTS_HREF` | unchanged | pin |
| Visitor FAQ exact-one | Core both envs | LIVE | not replayed | — |
| Bedrift SQL 1–5 | Staging | missing prerequisite objects | **SKIP** no token | — |
| Appearance writer/publish | flags | false | unchanged | — |
| Stripe/Canva catalog | integrations catalog | hidden | unchanged | — |
| Extra-site checkout | multi-website | fail-closed Agent 1 | unchanged | — |
| Invite email | team | disconnected | unchanged | — |

## SQL

None applied. Files remain SHA-locked under `docs/platform/sql-candidates/` (prerequisite `b5e9637d…` through grants `2ddc6f47…`). Production pack from V14 still not applied.

## Skill

| Area | CODE_READY | LIVE | OPERATIONAL | E2E | COMPLETE |
| --- | --- | --- | --- | --- | --- |
| Integrations FAQ removal | YES | after this merge | setup guide remains | NO | NO |
| Dashboard / nav placement | already | YES | counts from list (partial labeled) | NO | NO |
| Bedrift Core | candidates | fail-closed UI | NO | NO | NO |

## Remaining YES

Paste `YES_AGENT2_V14_STAGING_DECISIONS_1_TO_4` for Staging files 1–5. Writer/publish/freeze, OAuth, email, payment remain separate.
