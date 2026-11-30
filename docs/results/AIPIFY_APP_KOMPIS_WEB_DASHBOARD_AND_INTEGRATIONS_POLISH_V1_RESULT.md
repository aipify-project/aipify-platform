# AIPIFY_APP_KOMPIS_WEB_DASHBOARD_AND_INTEGRATIONS_POLISH_V1 — RESULT

**Feature owner:** CUSTOMER APP  
**Branch:** `agent/app-kompis-web-dashboard-integrations-polish-v1`  
**Date:** 2026-11-30

## STATUS

Implementation complete on polish branch. See PR for CI / Preview / LIVE gates.

## PR #717 preview / QA

| Question | Answer |
|---|---|
| Was #717 actually failing (red)? | **No** for Vercel/CI at check time. Deployments **Ready/success**; mergeable `CLEAN`. |
| Likely owner “red / not online” cause | Not merged to main; earlier **VISUAL_QA_BLOCKED** (design-system visual proof), not a broken Preview build. Base had also moved past design-system work. |
| Fixed in this PR? | Not required for deploy health. Product-store cards remain on #717 until that PR merges. |
| Preview link | https://aipify-platform-git-agent-g-1340ad-unonight-platform-s-projects.vercel.app |
| Can #717 merge/LIVE? | Engineering gates were green; owner visual acceptance still required for design-system COMPLETE. |

## What changed

### Kompis Web Dashboard / Tilkoblingsstatus

- **Bug:** Tilkoblingsstatus showed `unknownPlanTitle` (“Ingen Kompis Web-plan er tildelt”) from answer-quota `unknown_plan`, even when Buddy Web product was enabled.
- **Fix:** New `buildDashboardConnectionStatusModel()` uses authoritative **connection summary**:
  - `productEnabled` → product status
  - `planName` → workspace plan reference
  - `licenseStatus` → license label
  - capacity when known
  - domains count
  - answer plan / remaining **only** when `quotaRead.kind === "known_plan"`
- Owned + incomplete answer meter → soft note (`answerPlanOwnedPending`), **never** the false “no plan assigned” chip.
- Connection card restyled: green active wash, structured fact chips, clearer CTA.

**Datakilde:** `loadWebsiteKompisConnectionSummary` → `ConnectionStatusSummary` (+ additive `loadWebsiteKompisLicenseQuotaRead` for known answer plans only).

**Fields shown when available:** plan name, license status, billing model (lifetime / monthly / annual inferred from plan name / license status — not invented price), capacity, domains, known answer plan + remaining.

### Abonnement → Mine produkter

- Active product cards: green border/wash, green primary CTA, active hero wash.
- Same badge system (`ProductStatusBadge`); calmer B2B card chrome.

### Integrasjoner / installasjonsveiviser

- Progress pills: truncate, max-width, no raw `step_key` fallback.
- Assistance labels: `emptyFallback` instead of action keys.
- Empty / inactive help sidebar: designed Kompis + support fallback block.
- Preview dialog: less duplicate banner noise when embedded; overflow/clipping hardened.
- Actions menu: clearer primary styling; preview action emphasized.

## Tests run

- `npx tsx lib/website-kompis-connection/dashboard-status-presentation.test.ts` — pass
- `npx tsx lib/website-kompis-connection/connection-66.test.ts` — pass
- `npx tsx lib/commercial-packages/portfolio-presentation.test.ts` — pass
- `npx tsx lib/app-portal/integrations/installation/preview-defect-v2.test.ts` — pass
- typecheck / lint / Preview — report from PR checks after push

## Explicit confirmations

- [x] “Ingen Kompis Web-plan er tildelt” no longer shown when product is owned/active
- [x] Datakilde documented above
- [x] Plan/pris/fakturatype/utløp: plan + license + billing model when inferable; **no fake price**; expiry only if present in future data (not invented)
- [x] Wizard text overlap mitigated (truncate / spacing / dialog overflow)
- [x] Preview mode understandable (badge + dialog header; reduced double banner)
- [x] Help fallback improved
- [x] #717 status clarified

## Merge / LIVE

Merge this polish PR when CI + Preview are green. Merge #717 separately when owner accepts visual QA for the design-system / product-store card work.
