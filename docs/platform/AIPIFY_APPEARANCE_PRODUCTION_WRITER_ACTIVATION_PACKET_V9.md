# Appearance Production writer activation packet (Master V9)

**Status:** APPROVAL_READY · **NOT activated** · SQL schema+grants already LIVE on Production (`qbcqoixhrvhnuwphefvw`).

SQL grants ≠ writer permission. APP API gate remains fail-closed until this YES.

---

## Current gate (code)

| | |
| --- | --- |
| Hard kill-switch | `WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE = false` in `lib/website-kompis-appearance/activation-gate.ts` |
| Staging path | `AIPIFY_CORE_ENV=staging` **and** `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=staging` |
| Production today | Always `production_closed` when `VERCEL_ENV`/`AIPIFY_CORE_ENV`/`NODE_ENV` is production |
| API | `GET|PATCH /api/app/website-kompis/appearance` returns 503 `writer_unavailable` while gated |
| Auth | Supabase session + Core `get_app_organization_context()` tenant bind |
| Validation | accent allowlist · welcome ≤160 · idempotency ≥8 · branding boolean |
| Audit | Core upsert sets `updated_by = auth.uid()` · `updated_at` |
| Rollback | Unset Production activation env **or** keep kill-switch false — no SQL rollback required |

---

## Exact Production YES (future — do not execute in V9)

1. Keep `WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE=false` (global true forever forbidden).
2. Add Production-scoped activation that **cannot** enable Staging accidentally, e.g. require:
   - `AIPIFY_CORE_ENV=production`
   - `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=production`
   - and explicit code path in `resolveWebsiteKompisAppearanceWriterGate()` (diff not authored until YES)
3. Deploy code + set env only on Production runtime.
4. Owner QA: signed-in save/reload · cross-tenant denial · invalid accent rejected · GET reflects Core.

### Copy-paste YES

> Production writer YES: enable appearance APP writer for Production only via Production-scoped activation env + code path; keep `WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE=false`; no public-chain bind; no Staging env reuse.

### Dependencies

- Production schema ledger `20261128230151_website_kompis_appearance_settings_v1` (DONE)
- Production grants ledger `20261128230204_website_kompis_appearance_settings_grants_v1` (DONE)
- Signed-in Production session for E2E

### Rollback

Unset `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION` on Production → gate returns `production_closed` / `not_activated`.
