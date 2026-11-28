# AIPIFY_PRODUCT_OPERATIONAL_RUNTIME_MASTER_V7

**Overall:** Staging appearance schema/grants **STAGING_RUNTIME_VERIFIED** (Core) · APP writer **CODE_READY** (Staging-env gated) · Production writer **BLOCKED** · E2E signed-in **BLOCKED** · Not **COMPLETE**

| | |
| --- | --- |
| Branch | `agent/product-operational-runtime-master-v7-20261128` · tip `49cacd5ab` |
| PR | [#550](https://github.com/aipify-project/aipify-platform/pull/550) open · **not merged** (no Production deploy without owner review) |
| Baseline | main includes #545/`7718ac5a8` + #547 |
| Staging project | `auedugihkduoaikfusqe` (aipify-core-staging) |
| Production project | `qbcqoixhrvhnuwphefvw` — **no appearance objects** |
| Public-chain freeze | untouched |

---

## Phase A — Staging apply (owner YES executed)

### Preflight
- `get_app_organization_context()` present
- Appearance table/RPCs absent before apply
- Full SHA match for both candidates

### Apply 1 — schema
| | |
| --- | --- |
| File | `docs/platform/sql-candidates/website_kompis_appearance_settings_v1.sql` |
| SHA256 | `6a95f4dc9f1dcd3aaf12146da914de9034a576521c16a3fc44020b7ec614f696` |
| Ledger | `20261128222557_website_kompis_appearance_settings_v1` |
| Post | table exists · RPCs exist · EXECUTE revoked for anon/authenticated/public · 0 table grants to client roles |

### Apply 2 — grants (after PASS on 1)
| | |
| --- | --- |
| File | `docs/platform/sql-candidates/website_kompis_appearance_settings_grants_v1.sql` |
| SHA256 | `e9670e813b5040cec48b5c1402cbf3a97da96d52a875eeeca2c115d757d8c934` |
| Ledger | `20261128222606_website_kompis_appearance_settings_grants_v1` |
| Post | RLS enabled · authenticated EXECUTE=true · anon EXECUTE=false · no direct table grants |

### Rollback (documented, not executed)
```sql
revoke execute on function public.get_website_kompis_appearance_settings() from authenticated;
revoke execute on function public.upsert_website_kompis_appearance_settings(text, text, boolean, text) from authenticated;
drop function public.upsert_website_kompis_appearance_settings(text, text, boolean, text);
drop function public.get_website_kompis_appearance_settings();
drop table public.website_kompis_appearance_settings;
```

---

## Phase B–C — Appearance APP

- Gate: `resolveWebsiteKompisAppearanceWriterGate()` — live **only** when `AIPIFY_CORE_ENV=staging` **and** `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=staging`; Production always closed; global `WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE` remains `false`
- API: `GET|PATCH /api/app/website-kompis/appearance`
- UI: `WebsiteKompisAppearanceEditor` when Staging gate live; fail-closed hub otherwise
- Preview local schema ≠ published public widget (`bindsPublicWidgetRuntime=false`)
- Signed-in Staging save/reload: **BLOCKED** (no authorized session in this job)

## Phase D–G

| Phase | Status |
| --- | --- |
| D Provision | **BLOCKED** — `WEBSITE_KOMPIS_SITE_PROVISION_LIVE=false` |
| E Product Center | **LIVE** reads · Production upload **BLOCKED** · no reapply |
| F Presence | **BLOCKED** mount — `APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE=false` |
| G Commercial | `purchaseCtaAllowed=false` · Agent 1/3 reused |

---

## Production YES packet (not approved here)

1. Apply schema SHA `6a95f4dc…` to `qbcqoixhrvhnuwphefvw`
2. Apply grants SHA `e9670e81…`
3. Separate Production writer activation (env design TBD — must not reuse Staging-only flag as global)
4. Presence / provision / media / Stripe remain separate YES

## Owner Staging runtime QA (when session available)

1. Staging runtime with `AIPIFY_CORE_ENV=staging` + `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=staging`
2. Open `/app/website-kompis/appearance` signed-in
3. Save accent/welcome/branding → reload → values persist
4. Second tenant cannot read/write first tenant
5. Production APP still shows writer unavailable

## Tests
- `lib/website-kompis-appearance/activation-v7.test.ts`
- Existing appearance/operational contract tests
