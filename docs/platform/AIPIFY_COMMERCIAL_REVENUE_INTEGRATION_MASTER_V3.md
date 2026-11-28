# AIPIFY_COMMERCIAL_REVENUE_INTEGRATION_MASTER_V3

Feature owner: **PLATFORM** (control plane, activation gates, SQL evidence) + **APP** (typed read DTOs).

## Purpose

Connect the fail-closed commercial path into one local fixture chain:

product mapping → checkout intent → signed webhook → entitlement → receipt → commission → verified analytics

without Stripe LIVE, live checkout, EXECUTE grants, or purchase CTA activation.

## Base

- #536 Commercial Billing/Sales Complete Master V1
- #539 Payment Revenue Activation Master V2 (`39afd264`)
- Owner YES (V3): Production foundation SQL + Staging snapshot read SQL (no EXECUTE)

## SQL evidence (parent-verified 2026-11-28)

| Env | Candidate | SHA-256 | Ledger | Status |
|-----|-----------|---------|--------|--------|
| Staging | foundation | `2ee4239b4566c04a0c136e9fc3a311ba7c6e7664c392ccd18916d6fb9b2dd30d` | `20261128201827` | applied (prior) |
| Production | foundation | `2ee4239b4566c04a0c136e9fc3a311ba7c6e7664c392ccd18916d6fb9b2dd30d` | `20261128213429` | **applied V3** |
| Staging | snapshot read | `57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d` | `20261128213534` | **applied V3, 0 EXECUTE** |
| Production | snapshot read | `57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d` | — | **NOT applied** |

## Code

- `lib/commercial-billing-sales/*` — contracts, gates, DTOs, offline adapters
- `integration-chain.test.ts` — local E2E fixture chain + negatives
- Activation writers remain code-locked (`writersEnabledInCode=false`)
- `purchaseCtaAllowed=false` on all Agent 2 DTOs

## Agent contracts

| Agent | Surface | Rule |
|-------|---------|------|
| Agent 2 | CheckoutIntent / Entitlement / Receipt / ProductDetail | typed reads; CTA closed |
| Agent 3 | Support envelope + verified-purchase analytics | consent + dedupe; no PII |
| Agent 4 | Presence SALE heartbeat contract | no statusbar mutate; no Production activation |

## Open YES (consolidated)

1. Production snapshot read SQL (this V3 package)
2. EXECUTE grant role matrix
3. Stripe LIVE + secrets
4. Live checkout session creation (+ purchase CTA)
5. VAT source / invoice system of record
6. Percent commission Core basis
7. Payout / settlement automation
8. License levels + seat caps catalog values
9. Commission rates per variant/interval

## Explicitly not claimed

- Real Stripe test payment
- Signed-in browser E2E
- EXECUTE grants
- Production snapshot RPC
- Live checkout / purchase CTA

## Evidence in code (environment-specific, never inferred from env)

- `COMMERCIAL_BILLING_APPLY_EVIDENCE` (`contract.ts`): Staging foundation `20261128201827` + snapshot RPC `20261128213534` (0 EXECUTE); Production foundation `20261128213429` (0 seeds, `csp_partners` = 2 unchanged, no anon/authenticated grants), Production snapshot RPC **absent**.
- `ACTIVATION_READINESS`: `productionFoundationApplied=true`, `snapshotRpcAvailable=true` (**Staging-scoped**), `productionSnapshotRpcAvailable=false`, `snapshotRpcExecuteGranted=false`, all writers `false`. `resolveActivationReadinessForEnvironment("production")` reports `snapshotRpcAvailable=false`.
- `read_license_snapshot_rpc` stays denied while the RPC is installed without EXECUTE; `enable_purchase_cta` additionally needs the Production snapshot and EXECUTE, and remains writer-locked in code.
- The `productionSqlApplied` master switch was removed (it is an observed fact, not a switch); consumed owner approvals moved to `COMMERCIAL_RESOLVED_OWNER_APPROVALS`.

## Fixture chain coverage (`integration-chain.test.ts`)

Happy path: Product Center fixture → mapping plan + offline price adapter → server-priced intent (`purchaseCtaAllowed=false`, live session closed) → signed webhook → entitlement active → receipt DTO → commission registered (period 1) / earned (period 2, fixed 12300) → consented, deduped verified-purchase analytics.
Negatives: wrong tenant, bad/stale/missing signature, replay, wrong currency, missing/unbound/unmapped price, refund reverse (before and after earn), live-mode event.
