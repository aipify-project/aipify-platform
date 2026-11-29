# AGENT 2 — AIPIFY_APP_OPERATIONAL_COMPLETION_MASTER_V17 — RESULT

Not E2E_VERIFIED · Not COMPLETE · No Production SQL applied · This RESULT is not SQL approval.

## Delivery pin (fill after merge)

| Item | Value |
| --- | --- |
| Branch | `agent/app-operational-completion-v17` |
| Base main | `86069b18e` |
| PR | _(after open)_ |
| Merge SHA | _(after merge)_ |
| Production aipify-platform | _(after READY)_ |
| Production aipify-platform-iz5z | _(after READY)_ |

## P0 — Feedback submit (owner observation 29.11 18:49)

| Field | Finding |
| --- | --- |
| Component | `ShareFeedbackDialog` → `POST /api/voice-of-the-customer/submit` → RPC `submit_voc_feedback` → `voc_feedback_submissions` |
| Platform receive | `get_voc_feedback_center` / Platform VocFeedbackCenterPanel (existing) |
| **Root cause** | RPC stored `_presence_tenant_for_auth()` (**organization_id**) as `company_id`. FK requires `companies(id)`. Production org↔company id overlap = **0**. Every insert fails. Table row_count = **0**. |
| Secondary UX bug | APP shell never passed `failureMessage` → failed submits looked like “nothing happened” |
| APP fix (this PR) | Validate payload; success only when `ok:true` + id; strip query/hash from page path; always show localized `submitError`; double-submit lock; history shows timestamp; 7 locales |
| Core fix | YES pack item **V17-F1** `submit_voc_feedback_company_id_alignment_v1.sql` SHA `7e789faa9b10bcca51f844a04aff70815f971c2cc6d3b8b89eb4117eb7c05171` — **NOT APPLIED** |
| Authenticated E2E | **BLOCKED** until V17-F1 YES + owner session (no helper users / no Production testwrites) |
| Admin reply text | No reply column on `voc_feedback_submissions` — status workflow only; Agent 3 for reply/notification transport if needed |

## P0 — Production Bedrift/Appearance

V16 YES pack SHA pins **MATCH** (re-verified). Production gaps unchanged: no `ou.status`, no restore, no last-owner suspend, no appearance published. WRITER/PUBLISH/visitor-bind false. Consolidated in `AIPIFY_APP_OPERATIONAL_COMPLETION_V17_PRODUCTION_YES_PACK.md`.

## P1 — Independent verifies (no reimplementation)

| Surface | Status |
| --- | --- |
| Sales Partner nav | `mayOperateProgram` via `resolveSalesPartnerNavAccess` (fail-closed) |
| Stripe/Canva catalog | Hidden (`customer-catalog-visibility`) |
| Capacity unknown ≠ 0 | Prior billing view-model |
| #637/#638 regressions | Untouched this PR |
| Layout 1560 | Prior V16 tokens retained |

## Skill matrix

| Surface | CODE_READY | INTEGRATION_READY | LIVE | OPERATIONAL | E2E | COMPLETE |
| --- | --- | --- | --- | --- | --- | --- |
| Feedback APP honesty | YES | needs V17-F1 Core | after this PR READY | NO until Core | NO | NO |
| Feedback Core persist | YES pack | NO | NO | NO | NO | NO |
| Bedrift/Appearance Prod | YES pack (V16) | NO | NO | NO | NO | NO |
| Entitlement/nav contracts | YES | Agent 1 fulfillment | prior LIVE | partial | NO | NO |

## Remaining YES (actionable)

1. **V17-F1** VOC company_id alignment — exact token in V17 YES pack  
2. **V16 items 0–4** Bedrift/Appearance — exact tokens unchanged  
3. WRITER/PUBLISH/visitor-bind · invite email · OAuth · economic actions — separate  
4. Authorized authenticated E2E session — owner-provided only  

## Local tests

- `lib/voice-of-the-customer/submit-company-alignment.test.ts` PASS  
- `lib/voice-of-the-customer/feedback-policy-link.test.ts` PASS  
