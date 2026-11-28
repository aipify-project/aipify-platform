# AIPIFY Marketing Materials Complete Master V1

**Agent 4** · Feature owner: **PLATFORM ADMIN** (governance) + **APP** (`/app/sales-partner/materials`)  
**Program spine:** Certified Sales Partner `csp_sales_materials` (existing) + additive Master V1 candidate

## Presence V4 park (prior job)

| Remaining YES | Owner / dependency |
|---|---|
| Production writer activation (APP + SALE heartbeat) | Owner + Agent 1/2 |
| Flip `PLATFORM_LIVE_PRESENCE_WRITERS_ACTIVATED` | Agent 4 after writer YES |
| GA4 Data API for visitors today | Owner + Agent 3 |
| Authorized Admin E2E for status bar | Owner session |

## Design baseline

- Platform: `aipify_markedsmateriell_dashboard` mock (tabs Oversikt…Innstillinger)
- Seller: `aipify_selgerportal_for_markedsmateriell` mock (counts, featured, help cards)
- Shell: existing Platform / APP shells, `max-w-[1560px]`, no new generic hub replacing real routes

## Data flow

```
Platform Admin UI
  → GET/POST /api/platform/sellers/materials
  → csp_list / csp_upsert / csp_publish / csp_withdraw (existing Core)
  → additive mm_* RPCs after SQL YES (categories, favorites, overview)

Seller APP /app/sales-partner/materials
  → GET /api/certified-sales-partner/materials (published only)
  → mm_list_favorites / mm_toggle_favorite after SQL YES
```

Enterprise licensed programs: `resolveMarketingMaterialsProgram()` fail-closed until Agent 1 contract.

## SQL candidates (NOT applied)

| File | SHA-256 |
|---|---|
| `docs/platform/sql-candidates/marketing_materials_complete_master_v1.sql` | `d6d955219adb5ef8b4d767b66d8ab05dda02526a6da58d702006fa983942a76e` |
| `docs/platform/sql-candidates/marketing_materials_storage_v1.sql` | `043d53b8a15d71c3d7f7296783ec19539677ab136feab9ad50e0eac74a0ed50c` |

## Activation gates (app)

- `MARKETING_MATERIALS_WRITES_ACTIVATED = false`
- `MARKETING_MATERIALS_STORAGE_ACTIVATED = false`
- `MARKETING_MATERIALS_ENTERPRISE_PROGRAMS_ACTIVATED = false`

## Exact remaining YES packs

1. `YES APPLY marketing_materials_complete_master_v1.sql` — Staging then Production (SHA above)
2. `YES STORAGE marketing_materials_storage_v1` — create private bucket + activate `MARKETING_MATERIALS_STORAGE_ACTIVATED`
3. `YES WRITERS` — flip `MARKETING_MATERIALS_WRITES_ACTIVATED` after SQL apply proof
4. Agent 1 enterprise program contract before multi-tenant licensed programs

## Rollback (SQL only, after YES apply — do not run now)

Drop additive functions/tables `mm_*`; leave `csp_sales_materials` columns only if owner approves column drop separately.
