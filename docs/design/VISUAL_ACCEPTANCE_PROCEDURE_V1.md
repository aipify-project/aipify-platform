# Visual Acceptance Procedure V1

Companion to [AIPIFY_GLOBAL_DESIGN_SYSTEM_CONTRACT_V1.md](./AIPIFY_GLOBAL_DESIGN_SYSTEM_CONTRACT_V1.md).

## When required

Any design-system or Sales Partner UX master that claims visual quality must run this procedure before `COMPLETE`.

## Protocol

1. Prefer existing Playwright / Cursor browser tooling — no parallel frameworks.
2. Viewports (CSS px): `1440×900` · `768×1024` · `390×844` (adapt if the repo already defines canonical sizes).
3. Fix fixture data, locale, fonts, and motion; mask only justified dynamic regions.
4. Capture same-state **before** and **after** screenshots.
5. Compare layout, alignment, padding, typography, colors, borders, icons, CTA placement, and media proportions against approved references / Light Enterprise tokens.
6. Verify interactive controls and keyboard focus where changed.
7. Never claim `VISUAL_PASS` from typecheck, build, or CI alone.
8. If browser or authenticated session is unavailable → report `VISUAL_QA_BLOCKED` (not PASS).
9. Never update approved baselines to hide regressions; owner visual approval required for new baselines.
10. No customer identifiers, secrets, or live private data in committed artifacts.

## Status labels

| Label | Meaning |
| --- | --- |
| `VISUAL_PASS` | Screenshots reviewed against contract; owner accepted |
| `VISUAL_QA_BLOCKED` | Cannot inspect rendered UI (no browser/session) |
| `VISUAL_FAIL` | Discrepancies remain |

## Artifact locations

Candidate screenshots: `docs/design/visual-qa/` (gitignored or clearly marked candidates until owner signoff).
