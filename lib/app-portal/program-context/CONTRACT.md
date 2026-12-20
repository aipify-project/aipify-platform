# APP Program Context Contract v1.0.0

**Owners:** Agent 2 (shell, navigation, shared plumbing) · Agent 4 (Sales Partner commercial module content) · Agent 1 (license grants / commercial SoR)

## Purpose

Allow Growth Partners (Aipify-owned CSP) and tenant Sales Partner (paid commercial) to coexist without mutually exclusive identity checks.

## Types

See `types.ts`:

- `AppProgramType`: `growth_partners` | `sales_partner_commercial`
- `AppAuthorizedProgram`: stable `programRef`, roles, entitlement state, safe display metadata, `moduleHref`
- `AppProgramContextSnapshot`: organization id + programs + preferred APP surface

## Routing rules

| Path | Preferred program when dual membership |
|------|----------------------------------------|
| `/app/sales-partner/*` | `sales_partner_commercial` when `mayOperate` |
| `/partners*` | `growth_partners` when CSP authorized |
| Organization switch | Distinct from program switch — never conflate |

## Nav contract (compact)

Sales Partner primary sidebar (Agent 4 destinations):

1. Overview → `/app/sales-partner`
2. Sellers → `/app/sales-partner/sellers`
3. Sales & commission → `/app/sales-partner/commissions`
4. Marketing → `/app/sales-partner/materials`
5. Communication → `/app/sales-partner/messages`
6. Settings → program branding / settings route

Secondary (deep-link only): products, customers, links, academy.

Growth Partners: canonical entry `/app/sales-partner` when CSP authorized.
Legacy `/partners` remains a bookmark and maps to the same APP host.

## Non-goals

- Agent 2 does not implement seller CRUD, commission settlement, materials admin, or Academy content.
- No freeform white-label palette on public recruitment landing.
- No duplicate entitlement tables.
