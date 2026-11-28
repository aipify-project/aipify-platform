# AIPIFY_COMMERCIAL_REVENUE_RUNTIME_MASTER_V4

Feature owner: **PLATFORM** (isolated payment runtime, activation gates, SQL candidates).
APP UI / provision display: **Agent 2**. Support transport / analytics delivery: **Agent 3**.
Presence / marketing: **Agent 4** (untouched).

## Purpose

Provide one **coherent isolated payment runtime** over existing #536/#539/#543 contracts:

product mapping → checkout intent → fixture session → signed webhook → entitlement →
receipt → commission → verified analytics

Not another parallel contract layer. Not Production payment activation.

## Runtime API

- `runIsolatedPaymentRuntime` — offline fixture driver (`lib/commercial-billing-sales/runtime.ts`)
- `assertCommercialRuntimeAllowed` — Production / unauthorized Stripe test mode fail closed
- `buildCommercialRuntimeReadiness` — Platform Admin facts (null when unknown; never fictional)

## Baseline (re-verified 2026-11-28, no re-apply)

| Env | Evidence |
|-----|----------|
| Production `qbcqoixhrvhnuwphefvw` | foundation ledger `20261128213429`; tables+capacity/activate present; snapshot_fn=0; EXECUTE anon/auth=0 |
| Staging `auedugihkduoaikfusqe` | foundation `20261128201827` + snapshot `20261128213534`; snapshot_fn=1; EXECUTE anon/auth=0 |
| SHA foundation | `2ee4239b4566c04a0c136e9fc3a311ba7c6e7664c392ccd18916d6fb9b2dd30d` |
| SHA snapshot | `57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d` |
| Production deploy | READY includes #543 (`3c21433b` ancestor of main) |

## New PREPARED_ONLY candidate

| Path | SHA-256 | Status |
|------|---------|--------|
| `docs/platform/sql-candidates/sales_partner_commercial_rpc_execute_grants_v1.sql` | `d3e26f7e922b63967a2517355ad96fce0d66b12ddd195b2ea179e7a26972e25e` | PREPARED_ONLY |

## Agent contracts

| Agent | Rule |
|-------|------|
| Agent 2 | Existing CheckoutIntent / Entitlement / Receipt / ProductDetail DTOs; CTA closed |
| Agent 3 | Support envelope + verified-purchase analytics; consent + dedupe; no PII |
| Agent 4 | No statusbar mutate; no marketing material edits |

## Status vocabulary

| Label | Meaning |
|-------|---------|
| CODE_READY | Runtime + tests + docs on main |
| INTEGRATION_READY | Local fixture chain PASS |
| LIVE | Ordinary code deployed; writers still closed |
| E2E_VERIFIED | Authorized Stripe test-mode payment proven (NOT this job) |
| COMPLETE | E2E_VERIFIED + owner gates for first real Kompis path |

## Open YES (consolidated)

1. Production snapshot read SQL (V3 package)
2. EXECUTE grants V4 (this package) — Staging then Production
3. Stripe test-mode first payment (this package)
4. Stripe LIVE + live checkout + purchase CTA
5. VAT / invoice SoR · percent commission · payout · catalog rates/caps
