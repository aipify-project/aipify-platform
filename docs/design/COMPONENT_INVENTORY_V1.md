# Aipify Design Component Inventory V1

Reuse before inventing. Paths relative to repo root.

## Shell & layout

| Component / module | Path | Surfaces |
| --- | --- | --- |
| APP content width | `lib/design/app-layout.ts` | `/app/*` |
| Light Enterprise theme | `lib/design/light-enterprise-theme.ts` | APP · Platform · shared |
| Platform layout | `lib/design/platform-layout.ts` | `/platform/*` |
| Shell classes | `AipifyShellClasses` in light-enterprise-theme | Cross-surface |
| Nav classes | `AipifyNavClasses` | Cross-surface |
| Design tokens CSS | `app/globals.css` (`--aipify-*`) | Global |

## Status & loading

| Component | Path |
| --- | --- |
| Status badge | `components/ui/aipify-status-badge.tsx` |
| Semantic status | `lib/design/status.ts` / presentation helpers |
| Loader | `components/ui/aipify-loader.tsx` |
| Empty state patterns | Platform/APP empty-state components |

## Branding

| Component | Path |
| --- | --- |
| Product of Aipify footer | `components/branding/ProductOfAipifyFooter.tsx` |

## Commercial / Sales Partner

| Component | Path |
| --- | --- |
| Commercial dashboard | `components/app/sales-partner-commercial/SalesPartnerCommercialDashboard.tsx` |
| Settings hub | `components/app/sales-partner-commercial/SalesPartnerSettingsHubPanel.tsx` |
| Sellers admin | `components/app/sales-partner-commercial/SalesPartnerSellersAdminPanel.tsx` |
| Messages | `components/app/sales-partner-commercial/SalesPartnerMessagesPanel.tsx` |
| Email | `components/app/sales-partner-commercial/SalesPartnerEmailPanel.tsx` |
| Capacity display | `lib/sales-partner-commercial-product/capacity-display.ts` |
| Tracking readiness | `lib/sales-partner-commercial-product/merchant-conversion-readiness.ts` |

## Store & catalog

| Concern | Path |
| --- | --- |
| Customer catalog model | `lib/customer-catalog/` |
| Design Pack product | `lib/kompis-design-pack/` |
| Billing view model | `lib/commercial-packages/billing-view-model.ts` |

## Gaps to close (this master)

- Sales Partner tracking: business-language DESIGN BLOCK (not raw provider IDs)  
- Overview KPIs: verified Core seat counts (not null → "—")  
- Communication → Sales emails naming  
- Messages: compose affordance with honest delivery state  
- Hide `local_fixture` from customer-facing tracking UI
