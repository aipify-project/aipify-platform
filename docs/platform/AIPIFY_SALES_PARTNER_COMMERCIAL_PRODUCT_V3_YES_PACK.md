# Sales Partner Commercial Product V3 — YES pack (not applied)

Prepared-only. Do **not** apply without exact owner YES naming Staging then Production separately.

## 1) Branding Core persistence

| Field | Value |
|---|---|
| Path | `docs/platform/sql-candidates/sales_partner_program_branding_v1.sql` |
| SHA-256 | `09bfc1693ae87083eefe4016ea5fd75d965bf089cb4eedd72f4597c5d5975c83` |
| Target | Staging `auedugihkduoaikfusqe` first; Production `qbcqoixhrvhnuwphefvw` only after Staging PASS |
| Depends | Existing `sales_partner_programs`, tenant membership helpers |
| Grants | Revoke all table/RPC from public/anon/authenticated; wire service role + security definer only |
| RLS | No direct table policies for authenticated — RPC only |
| Rollback | Drop upsert/get functions + `sales_partner_program_branding` |
| Preflight | Confirm table absent; confirm program FK exists; no customer seeds |
| Test plan | Tenant A cannot read/write tenant B; SVG logo rejected in APP; upsert raises until activated bodies land |
| Gate flag | `SALES_PARTNER_BRANDING_WRITES_ACTIVATED` remains `false` until post-apply wiring YES |

## 2) Agent 1 — catalog / Stripe / entitlement

Not owned by Agent 4. Purchase UI stays `purchaseUiAllowed: false`.

## 3) Email transport send

`SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED = false`. Preview/render only.

## 4) Attribution click persistence

`AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED = false`. Redirect already LIVE fail-open for destination.

## Activation order

1. Owner Staging YES for branding SQL (exact SHA)
2. Staging apply + RPC membership wiring
3. Flip APP writer flag in separate PR after Staging verify
4. Production YES + apply
5. Agent 1 checkout gates
6. Email send YES
7. Real tenant E2E → only then COMPLETE
