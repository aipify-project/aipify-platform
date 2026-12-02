# Aipify Global Design System Contract V1

**Status:** Canonical · Agent 2 Products & Customer Experience  
**Does not replace** Light Enterprise Design Standard V1 or Enterprise Design & Communication Standard — it binds them into one implementation contract.

## Authority order

1. Company Foundation Directive  
2. Enterprise Design & Communication Standard  
3. Light Enterprise Design Standard V1 (`AIPIFY_DESIGN_STANDARD_V1_LIGHT_ENTERPRISE.md`)  
4. **This contract** (layout, verification, component reuse)  
5. Surface-specific docs (APP billing reference, Platform presentation quality)

## Surfaces (preserve distinct layouts)

| Surface | Route family | Layout owner |
| --- | --- | --- |
| Customer APP | `/app/*` | `AppLayoutClasses` · `APP_CONTENT_MAX_WIDTH_PX=1560` |
| Platform Admin | `/platform/*` | `lib/design/platform-layout.ts` |
| Super Admin | `/super/*` | Super Admin shell |
| Sales Partner (tenant) | `/app/sales-partner/*` | APP shell + Sales Partner commercial panels |
| Growth Partners / CSP | `/partners/*` | Partners portal shell |
| Public website | marketing / Kompis public | Marketing tokens · frozen public chain |

Do **not** globally redesign approved pages. Apply tokens and shared components; preserve surface-specific information architecture.

## Mandatory tokens (do not invent)

| Concern | Source |
| --- | --- |
| Colors | `AipifyDesignColors` / CSS `--aipify-*` · Companion Purple `#7C3AED` · Accent `#6366F1` · Canvas `#F7F6F3` |
| Shell classes | `AipifyShellClasses` · `AipifyNavClasses` |
| APP width | `AppLayoutClasses.pageWidth` · `APP_CONTENT_MAX_WIDTH_PX=1560` |
| Status | `AipifyStatusBadge` / semantic status — icon + localized text |
| Attribution | `ProductOfAipifyFooter` |

Illustrative hex values in briefs (e.g. `#7355E7`, `#16A34A`) are **not** replacement tokens when canonical values differ.

## Page chrome

- Header: title · concise description · status · actions  
- Horizontal subnav immediately below when a surface has tabs  
- Compact icon+text buttons; primary Companion Purple; secondary neutral; selected choice green outline (`border-emerald-500`)  
- No duplicate navigation or module-specific narrower shells inside APP main

## Cards & product media

- Consistent padding; equal-height product cards; CTAs aligned at bottom  
- Product media 16:9; logo-only fallback may use double existing logo width with aspect preserved (product cards only — not email logos)

## Copy & i18n

- Locales: `en` · `no` · `sv` · `da` · `pl` · `uk` · `es` (+ active metadata locales)  
- Kompis in `no`/`sv`/`da`; Buddy elsewhere  
- No developer jargon, raw IDs, RPC names, fixtures, or fake success in customer UI  
- Distinguish verified zero · loading · unavailable · error

## Visual verification protocol

1. Reuse existing Playwright/browser tooling — no parallel frameworks.  
2. Proposed viewports: `1440×900` · `768×1024` · `390×844` CSS px (adapt if repo already defines canonical sizes).  
3. Same-state before/after screenshots; mask only justified dynamic regions.  
4. Never claim `VISUAL_PASS` from typecheck/build/CI alone.  
5. If browser/session unavailable → `VISUAL_QA_BLOCKED`.  
6. Never update approved baselines to hide regressions; owner visual approval required for new baselines.

## Component inventory (reuse first)

See `docs/design/COMPONENT_INVENTORY_V1.md`.

## Semantiske ikoner

Det felles ikonregisteret i `lib/design/icons/` er presentasjonskontrakten for APP og andre ABOS-flater. Bruk semantisk ID fra riktig registergruppe og den eksisterende Lucide-familien. Importer bare registergruppen flaten trenger. Vis registrerte produktikoner fra produktmetadata eller en eksplisitt katalogkobling. Bruk `product.generic` når et produkt mangler registrert ikon. Ukjente statusverdier får en lokalisert ukjent-status med nøytral presentasjon.

`AipifyIcon` gjenbruker Light Enterprise-tokens med 16 px i tabeller og status, 20 px i handlinger, 24 px i navigasjon og nøkkeltall og 32 px for store produktikoner. Standard strektykkelse er 2. Bruk `AipifyIconTile` der en ikonflate hjelper hierarkiet. Handlinger har ikon og lokalisert tekst. Ikonknapper har lokalisert tilgjengelig navn på selve kontrollen, synlig fokus og egnet trefflate. Dekorative ikoner skjules for skjermlesere. Lastesymbol respekterer redusert bevegelse.

Bruk `AipifyStatusBadge` med en autoritativ status og en lokalisert, synlig etikett. Migrer statussymboler i de berørte komponentene etter hvert. Ikon og tekst bærer statusen sammen. Eksterne logoer følger dokumenterte rettigheter og beholdes i egne proporsjoner og farger. Ved manglende autorisert logo vises leverandørnavn og et nøytralt integrasjonsikon.

Utvid den relevante registergruppen for nye ikoner, dokumenter avvikende Lucide-aliaser og kjør registertesten. Generer den interne visuelle katalogen lokalt med `npx tsx scripts/qa/aipify-icon-catalog.tsx no > /tmp/aipify-icon-catalog.html`, og åpne HTML-filen i en nettleser. Katalogen bruker de faktiske komponentene, godkjente APP-tokens og eksisterende lokalefiler. Den har ingen produksjonsrute.
