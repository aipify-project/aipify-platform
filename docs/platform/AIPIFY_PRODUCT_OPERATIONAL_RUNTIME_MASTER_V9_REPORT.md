# AIPIFY_PRODUCT_OPERATIONAL_RUNTIME_MASTER_V9

**Overall:** Production appearance schema+grants **LIVE** · APP writer **BLOCKED** · visitor bind **BLOCKED** · E2E **BLOCKED** · Not **COMPLETE**

| | |
| --- | --- |
| Branch | `agent/product-operational-runtime-master-v9-20261128` |
| Baseline main | includes #550 `b156d428c` · #554 `cfbba288a` |
| Schema SHA | `6a95f4dc9f1dcd3aaf12146da914de9034a576521c16a3fc44020b7ec614f696` |
| Grants SHA | `e9670e813b5040cec48b5c1402cbf3a97da96d52a875eeeca2c115d757d8c934` |
| Production project | `qbcqoixhrvhnuwphefvw` |
| Production ledgers | `20261128230151` schema · `20261128230204` grants |
| Staging ledgers (unchanged) | `20261128222557` · `20261128222606` |
| Public-chain freeze | untouched |

---

## Phase A–J

| Phase | Status | Notes |
| --- | --- | --- |
| A Production SQL | **LIVE** | Local disposable PG DDL/grants PASS → schema then grants applied; post-evidence below |
| B Storage/access | **INTEGRATION_READY** | Core RPCs + APP API exist; Production writer gate still closed (503) |
| C Writer packet | **CODE_READY** | `AIPIFY_APPEARANCE_PRODUCTION_WRITER_ACTIVATION_PACKET_V9.md` — not activated |
| D Widget chain | **INTEGRATION_READY** (adapter) · widget **BLOCKED** | `public-appearance-dto.ts` · freeze packet V9 |
| E Provision | **BLOCKED** | `WEBSITE_KOMPIS_SITE_PROVISION_LIVE=false` · fixtures preserved |
| F Media | **LIVE** bucket reads · upload **BLOCKED** | `csp-product-media` private 2MiB raster; upload YES packet |
| G Web/Bedrift/APP | **LIVE** preserved | 1560 · 7 locales · ungated catalog · gated ops |
| H Commercial | **CODE_READY** | `purchaseCtaAllowed=false` · no Stripe |
| I Presence/Support | **BLOCKED** mount | `APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE=false` · Agent 3/4 untouched |
| J QA | local **CODE_READY** · E2E **BLOCKED** | No authorized session |

---

## A — Post-apply evidence (Production)

### Schema (`20261128230151`)
- Table `website_kompis_appearance_settings` EXISTS
- After schema only: authenticated/anon EXECUTE = false
- Functions: security definer · `search_path=public`
- Signatures match Staging

### Grants (`20261128230204`)
- authenticated EXECUTE get+upsert = true
- anon EXECUTE = false
- authenticated/anon table SELECT = false
- RLS enabled · policy_count = 0 (RPC-only access)

### Observed grant delta vs Staging
- Production `information_schema` also lists `service_role` + `postgres` EXECUTE (Supabase owner defaults)
- Staging listing showed authenticated + postgres only
- No anon/PUBLIC client grants on either
- **Not repaired** with new SQL (no separate YES)

---

## Remaining exact YES (dependency order)

1. Production writer activation — packet V9
2. Visitor bind freeze YES — packet V9 (named Website Kompis Public Chain)
3. Provision LIVE / media upload / presence mount / Stripe — each separate
4. Signed-in E2E (Staging writer env or post-writer Production)
