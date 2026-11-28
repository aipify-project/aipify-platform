# Appearance Production YES packet (Master V8)

**Status:** APPROVAL_READY · **not applied** · Production `qbcqoixhrvhnuwphefvw` still has **no** appearance objects (verified read-only).

Staging already applied (do not reapply):
- Schema ledger `20261128222557_website_kompis_appearance_settings_v1`
- Grants ledger `20261128222606_website_kompis_appearance_settings_grants_v1`

---

## Exact order (Production)

### 1) Schema YES
| | |
| --- | --- |
| File | `docs/platform/sql-candidates/website_kompis_appearance_settings_v1.sql` |
| Full SHA-256 | `6a95f4dc9f1dcd3aaf12146da914de9034a576521c16a3fc44020b7ec614f696` |
| Project | `qbcqoixhrvhnuwphefvw` |
| Effect | table + get/upsert RPCs · EXECUTE revoked |
| Rollback | DROP upsert · DROP get · DROP TABLE |

### 2) Grants YES (after schema PASS)
| | |
| --- | --- |
| File | `docs/platform/sql-candidates/website_kompis_appearance_settings_grants_v1.sql` |
| Full SHA-256 | `e9670e813b5040cec48b5c1402cbf3a97da96d52a875eeeca2c115d757d8c934` |
| Project | `qbcqoixhrvhnuwphefvw` |
| Effect | RLS on · `GRANT EXECUTE … TO authenticated` only · no anon · no table grants |
| Rollback | REVOKE EXECUTE from authenticated |

### 3) Writer YES (separate — after grants PASS)
Production must **not** reuse Staging-only env as a global true.

Recommended Production activation (future):
- Keep `WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE=false` (hard kill-switch)
- Add an explicit Production-scoped activation env designed later, e.g. require `AIPIFY_CORE_ENV=production` **and** a dedicated flag that cannot enable Staging accidentally — **not authored/activated in V8**

Until then Production APP remains fail-closed (`production_closed`).

### 4) Visitor widget bind YES (optional, freeze)
Requires named **Website Kompis Public Chain** approval + published snapshot pipeline. See `APPEARANCE_VISITOR_BIND_FREEZE_YES_PACKET` in `lib/website-kompis-appearance/runtime-consumption.ts`.

---

## Copy-paste Production YES (schema)

> Production YES: apply `website_kompis_appearance_settings_v1.sql` SHA256 `6a95f4dc9f1dcd3aaf12146da914de9034a576521c16a3fc44020b7ec614f696` to project `qbcqoixhrvhnuwphefvw` only. No grants. No Staging. No writer activation.
