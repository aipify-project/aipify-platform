# AIPIFY_APP_SETTINGS_SECURITY_OPERATIONAL_MASTER_V9 — RESULT

**Date:** 2026-11-29  
**Branch:** `agent/app-settings-security-operational-master-v9-20261129`  
**HEAD:** `eee3f2a5e` (security hub login-activity card + localized copy; no invented status badges)  
**PR:** [#596](https://github.com/aipify-project/aipify-platform/pull/596)  
**Base:** `a739f2c3e` (#595 merged)  
**Feature owner:** CUSTOMER APP

---

## A) #595 Production

| Project | Deploy | State | SHA |
| --- | --- | --- | --- |
| aipify-platform | `dpl_8KdrAT74neL7JmPSdGkjGMa7jKrT` | READY | `a739f2c3e` |
| aipify-platform-iz5z | `dpl_Jo23Z81WguCa8PaTUrQQqqux24u1` | READY | `a739f2c3e` |

**Status:** LIVE

---

## Function status

| Function | Status | Notes |
| --- | --- | --- |
| Settings hub (6 cards, 1560px, icons/chevron) | CODE_READY | privacy + integrations href fix; quiet periods i18n |
| Language / timezone / quiet periods save-reload | CODE_READY | existing `/api/presence/preferences` + `update_user_timezone` |
| Account security overview | CODE_READY | operative links only; no invented session/device status |
| Sign-in verification (2FA) | LIVE | existing contracts; layout aligned to 1560 |
| `/app/security` empty fix | CODE_READY | restored dashboard API + empty/denied/error states |
| Developer / advanced settings | CODE_READY | owner/admin gate; hide non-operative API/SDK; rotate confirm |
| Staging YES pack | INTEGRATION_READY | `AIPIFY_APP_SETTINGS_SECURITY_OPERATIONAL_MASTER_V9_YES_PACK.md` — **no apply** |
| V8 nav / support / integrations / multi-site | LIVE | shipped in #595 |
| Bedrift / Appearance publish / freeze bind | BLOCKED | needs named YES; kill-switch stays false |
| Design Pack price / checkout | BLOCKED | Agent 1; CTA false |
| #584 | DO_NOT_MERGE | unchanged |

---

## YES pack

`docs/platform/AIPIFY_APP_SETTINGS_SECURITY_OPERATIONAL_MASTER_V9_YES_PACK.md`  
All SHA256 digests re-verified against repo bytes 2026-11-29.  
**No SQL/env/secrets applied in this job.**

---

## Explicitly not done (gates)

- Staging Identity/Team baseline apply  
- Appearance writer Staging env  
- V5 SQL candidates apply  
- Publish-live / public-chain bind  
- Install-key rotation QA against owner Production installs  
- New test users / Production testwrites  

---

## Next owner action

1. Review & merge ordinary APP PR (this branch) when CI green.  
2. Paste Staging YES for pack §1→§3 when ready (separate from merge).  
3. Agent 1: multi-site / Design Pack commerce.  
4. Agent 3/4: support Core / invite email.
