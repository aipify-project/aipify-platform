# RESULT — Finance Center Owner QA Corrections (Agent 1)

**Date:** 2026-12-05  
**Branch:** `agent1/finance-center-owner-qa-corrections-20261205`  
**Feature owner:** PLATFORM ADMIN (Finance / Core contract)  
**SQL / Stripe writes / refunds / invoice send:** NO (not requested)

## Verdict flags

| Flag | Value |
|------|-------|
| CODE_LIVE | PENDING (await PR merge / deploy) |
| OPERATIONAL | PARTIAL (read-path honesty improved; document retrieve still gated) |
| OWNER_QA | PARTIAL (no authenticated browser proof this round) |
| OWNER_VISUAL_QA | PARTIAL (prior owner screenshots 1–11; agent did not re-capture) |
| COMPLETE | false |

## Image 1–11 mapping (owner screenshots 06:49:59–06:54:18)

| # | Observed | Root cause | Change this round |
|---|----------|------------|-------------------|
| 1–2 | Oversikt KPIs / secondary customer counts | Commerce center stats lack verified single-currency MRR/ARR/revenue | Primary 6 KPIs show Unavailable with honesty note; customer counts secondary |
| 3 | Salg: UUID customer, raw `sales_partner_commercial`, `paid` | Sales API lacked customer enrich + product labels | Customer name + AIP-000001, Sales Partner label, Betalt, Stripe, `formatAppMoney`, invoice/customer links |
| 4 | Fakturaer empty Stripe SaaS while sale shows `in_…` | SaaS list previously excluded Unonight via commerce org exclusion; Stripe API list not used | Core `evt_` projection for SaaS invoices; customer enrich; document CTA shows pending (retrieve gated) |
| 5 | Historisk AIP-INV-000001 EUR 299 | Manual Lifetime invoice path | Preserved via existing `InvoicesPanel` / `list_platform_invoices` — not merged into NOK sales |
| 6–7 | Abonnement: Internal + Lifetime only; no Sales Partner agreement row | `list_platform_subscriptions` reads `subscriptions` table only; paid SPA is entitlement/sale, not invented agreement | Honesty banner + commercial/internal/lifetime filters; link to Sales; do not create subscription from sale |
| 8–9 | Payment Ops 0% Healthy + “all critical operational” contradiction; Sandbox Stripe vs LIVE 499 | Health treated disabled providers as critical-operational; config ≠ historical evt_ | `critical_provider_status=inactive` when none enabled; attention not false green; icon+text status (no dots); full width; removed duplicate Back |
| 10 | MVA all Unavailable / dashes | Tax verification center empty/unverified for scope | Localized availability note; empty sections use Unavailable (not bare dash) |
| 11 | Innstillinger plain cards | Missing semantic icons | Purple icon wells + Lucide icons on four existing deep links |

## Data lineage (read-only capture)

See `docs/platform/sql-candidates/captures/finance_center_owner_qa_ro_lineage.json`:

- Paid LIVE path: `evt_1UhA4z…` → `in_1UhA4YJY…` → 49900 nok → org `32d748eb…` Unonight / AIP-000001 / product `sales_partner_commercial`
- Manual invoice: AIP-INV-000001 EUR 299 paid (separate register)
- Stripe provider settings: `mode=test`, `enabled=false`, last health July 2026 — current config, not denial of historical LIVE evt_

## Blockers / YES candidates (not opened this round)

1. **Stripe document retrieve for Platform SaaS PDF/receipt** — list is Core-only; download route remains gated (`stripe_document_not_retrieved`). Needs separate owner YES if live Stripe retrieve on Platform list/download is required.
2. **Sales Partner agreement row in `subscriptions`** — YES_F HOLD; do not invent from one sale; Agent2 commercial read owns APP presentation.
3. **Verified MRR/ARR/paying-customer Core contract** — Overview correctly shows Unavailable until single-currency commercial scope is confirmed.
4. **Authenticated visual QA** — Desktop + mobile + secondary payment tabs: BLOCKED without owner session in this agent run. Click paths: `/platform/billing` → Sales / Invoices / Agreements / Payments / VAT / Accounting / Settings.

## Tests run

- `npx tsx lib/platform-portal/saas-invoices-read.test.ts` — PASS (incl. Core projection for Unonight evt_)
- `npx tsx lib/payment-operations/derived.critical-providers.test.ts` — PASS (inactive critical providers)

## Explicit non-actions

No SQL apply, no Stripe API list/write, no refund/payout, no invoice generation/send, no provider activation, no reset/rollback, no Production fixtures, no Agent2/3/4/5 surface ownership changes beyond Finance honesty.
