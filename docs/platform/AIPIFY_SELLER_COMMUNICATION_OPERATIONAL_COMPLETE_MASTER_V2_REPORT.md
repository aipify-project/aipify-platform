# Report — Seller Communication Operational Complete V2

**Agent 3** · Branch `feat/seller-communication-operational-complete-v2` · Base `efdce232b` (PR #570 MERGED)

## Baseline

| Item | Status |
|---|---|
| PR #570 | MERGED 2026-11-29 · merge `efdce232b` |
| Fresh worktree | `aipify-agent3-seller-communication-operational-v2` from `origin/main` |
| Staging Core | `auedugihkduoaikfusqe` — GACC Phase 272 still missing (apply via YES pack §1) |
| Production Core | `qbcqoixhrvhnuwphefvw` — GACC present; do not reapply Phase 272 |
| Disposable PG | **BLOCKED** (Docker hung; no Postgres 16). SQL candidates + contract tests shipped; PG proof required before Staging apply |

## Delivered (code)

- Executable SQL candidates: folder state, unread count, Begge audience
- Consolidated YES pack with full SHA256
- Partner unread-count API (fail-closed)
- Topbar red badge probe via lightweight count only (unavailable ≠ 0)
- Partner message folders Archive/Deleted with honest blocked copy (i18n en/no/sv/da/pl/uk/es)
- Platform desk Archive/Trash remain honest-unavailable until Core YES
- Broadcast Both stays blocked; candidate documented; no dual-publish bypass

## Status by capability

| Capability | Status |
|---|---|
| Platform + partner 3-col message desk (inbox/sent) | CODE_READY (V1 LIVE path after deploy) |
| Archive / trash / restore | INTEGRATION_READY — UI honest; Core YES required |
| Unread red badge | INTEGRATION_READY — client RPC-ready; Core YES required |
| Announcement Center error/retry | CODE_READY (V1); Staging GACC YES for Staging QA |
| Begge audience | INTEGRATION_READY candidate only — separate YES |
| Bidirectional E2E message + badge | BLOCKED — no new sellers; wait UnoNight purchase |
| COMPLETE | **not claimed** |

## Tests run locally

```
npx tsx lib/certified-sales-partner/partner-message-unread.test.ts
npx tsx lib/certified-sales-partner/seller-communication-operational-v2.contract.test.ts
npx tsx lib/sales-partner-app-migration/messaging-performance.test.ts
npx tsx lib/global-announcements/broadcast-recipient-groups.test.ts
```

All passed (19 assertions across files).

## Not done without YES

SQL apply · grants · seeds · Production broadcast · email · new CSP accounts · Support Notify V3 · Website Kompis freeze
