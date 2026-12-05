# Global Language / Translation / Market / SEO Center V1 — Phase 1 Inventory

**Agent:** 3 · **Branch:** `agent/language-center-v1` · **Date:** 2026-12-05  
**Feature owner:** PLATFORM ADMIN  
**UI owner (Agent 2):** Platform / APP panels — not built in this Agent 3 delta

## Verdict

Authoritative locale foundation already exists in TypeScript (`lib/i18n/*`). Documented `/platform/language-center` UI and `lib/platform/language-center/` **do not exist** on current `origin/main`. Closest live stubs: `/platform/knowledge/translation-management` (foundation panel) and `/super/language-administration`. Agent 3 P0 delivers a **dynamic Core contract** over existing registries — no competing SQL locale table.

## Authoritative locale sources (reuse — do not replace)

| Concern | Path |
|--------|------|
| Core + extended locale codes | `lib/i18n/config.ts` — `CORE_LOCALES`, `EXTENDED_LOCALES`, `LOCALES` |
| Customer-active order / enablement | `lib/i18n/customer-active-locale-registry.ts` — no/sv/da/en/es/pl/uk |
| Public marketing footer | `lib/i18n/public-locales.ts` |
| Platform Kompis FAQ locales | `lib/platform-kompis/locale-contract.ts` |
| Marketing materials locales | `lib/marketing-materials/material-locales.ts` |
| Operator discover helpers | `lib/kompis-operator/locales.ts` |
| APP + Website Kompis delivery | `lib/platform-portal/app-kompis-delivery-locales.ts` |

## Routes found

| Route | Status |
|-------|--------|
| `/platform/language-center` | Documented in `SUPER_ADMIN_LANGUAGE_MANAGEMENT.md` / `ARCHITECTURE.md` — **missing in app/** |
| `/platform/knowledge/translation-management` | Stub foundation panel |
| `/super/language-administration` | Live Super Portal language toggle panel |
| `/app/marketplace/packs/[packKey]/languages` | Business Pack language center (tenant pack — not global) |
| i18n keys `platform.languageCenter.*` | Present in `locales/*/platform.json` |

## Companion naming (existing behavior)

- Kompis: `no`, `sv`, `da` — see `lib/marketing/website-kompis-visitor-tone.ts`, `lib/sales-partner-app-migration/phase-a-contract.ts`
- Buddy: `en`, `pl`, `uk`, `es` (+ other non-Nordic)

## SEO / public paths

- Public customer journey V11/V12: honest hreflang (no false same-URL alternates)
- Canonical prefixes today align with locale codes (`/no`, `/da`, `/sv`, …) — **not** proposed `/dk` / `/se` / `/ua` without owner YES
- Docs: `docs/platform/AIPIFY_PUBLIC_COMMERCIAL_CONVERSION_AND_GLOBAL_SEO_MASTER_V12_REPORT.md`

## Email / Support locale

- Support template picker already prefers **recipient locale → en → first active** (`lib/platform-portal/support-center/template-locale-selection.ts`)
- Email Studio (Agent 3 prior job) remains LIVE; send/transport still gated — no replay in this job

## FAQ language family (Agent 5 coordination)

- Candidate SQL (NOT APPLIED): `docs/platform/NOT_APPLIED_website_kompis_faq_locale_family_v1.sql` — `translation_group_id`
- Competing `aipify_locale_registry` SQL remains **forbidden** (contract tests in `lib/platform-kompis/`)

## Gaps closed by Agent 3 P0 Core

| Gap | Deliverable |
|-----|-------------|
| No single dynamic catalog wrapping bootstrap + metadata | `lib/global-language-center/locale-registry.ts` |
| Language vs market not modeled | `lib/global-language-center/market-registry.ts` |
| UI / content / recipient / market conflation risk | `lib/global-language-center/dimensions.ts` + `email-locale.ts` |
| No shared source version/hash status for Agent 5 | `lib/global-language-center/translation-status.ts` |
| No translation adapter (mock) | `lib/global-language-center/translation-adapter.ts` |
| Platform UI four tabs | **Deferred to Agent 2** — contract documents expected tabs |

## Explicit non-goals this delta

- No paid OpenAI calls · no GSC writes · no canonical URL migration · no SQL apply · no Email Studio replay · no Support Workspace redesign · no Production fixtures
