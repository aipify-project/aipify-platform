# Appearance Production writer activation packet (updated Bedrift V1)

**Status:** CODE_READY · runtime LIVE only when Production env pair is set · kill-switch remains false.

SQL schema+grants already LIVE on Production (`qbcqoixhrvhnuwphefvw`).

---

## Gate (code)

| | |
| --- | --- |
| Hard kill-switch | `WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE = false` |
| Staging | `AIPIFY_CORE_ENV=staging` **and** `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=staging` (never on VERCEL_ENV=production) |
| Production | `AIPIFY_CORE_ENV=production` **and** `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=production` **and** `VERCEL_ENV=production` |
| API | `GET|PATCH /api/app/website-kompis/appearance` |
| Auth | Session + `get_app_organization_context()` |
| Rollback | Unset `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION` on Production |

## Owner runtime action (required for LIVE writer)

Set on Production Vercel project (`aipify-platform` → Production):

1. `AIPIFY_CORE_ENV=production`
2. `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=production`

Do **not** set Staging activation on Production. Do **not** set `WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE=true`.

## Owner QA

1. Signed-in Production: save/reload on `/app/website-kompis/appearance`
2. Cross-tenant denial
3. Invalid accent rejected
4. Unset activation → 503 `writer_unavailable` / `production_activation_required`
