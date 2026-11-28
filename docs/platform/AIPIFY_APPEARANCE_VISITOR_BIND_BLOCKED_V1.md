# Appearance visitor bind — BLOCKED (Bedrift Enterprise Complete V1)

**Status:** BLOCKED · freeze files **not** modified · owner approval for bind alone is insufficient without published snapshot Core.

## Why blocked

Visitor widgets must not read APP **draft** rows in `website_kompis_appearance_settings`.
A published snapshot table + public install-bound read RPC is required before any public-chain appearance read.

## Exact SQL candidate (not applied)

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql` |
| SHA256 | `7c849aca324e9db9982548e1a2810e79bfeb5cdd2fe031c2230f209c789c8add` |
| Effect | Draft vs published separation scaffold (publish/get bodies deferred until apply YES) |
| Rollback | DROP published table + publish/get functions when completed |

## Freeze files that would be touched (review only — not edited)

| Path | Manifest SHA256 | Current workspace SHA256 |
| --- | --- | --- |
| `public/embed/website-kompis.js` | `6222ac692ebb36b31ee11a540b2a8bf04b72667486180631e26cec32ad5e7d20` | **match** |
| `lib/marketing/public-companion-ask.ts` | `a440a424ff3ba2579b487f55b2ead14bc68b9922cda303dc9471316e3fc63864` | **match** |
| `app/embed/website-kompis/page.tsx` | `e0299acbba7cc6d9f098008890a14ffe3524ec0c582e372c75d75499a5581dc5` | **match** |
| `components/embed/WebsiteKompisEmbedWidget.tsx` | `73585a579de9ee5127cb4b4c0cc258202eb7c37ddff243e8ae283325c1134863` | `4aa343c10595a8d39eb06a3badd77ddf1001792cd9dae598dc11fb6806201f4e` (**pre-existing drift**) |

## Adapter already ready (outside freeze)

`PublicAppearanceDtoV1` / `toPublicAppearanceDto()` — allowlisted fields only · `visitorBound=false`.

## Exact next YES order

1. Complete + apply published snapshot SQL (full publish/get bodies + grants) — separate YES  
2. Wire APP publish action (draft → published) — code  
3. Bounded public-chain read of **published** DTO only — named Website Kompis Public Chain YES with before/after hashes  
4. Regression suite (open/closed widget, mobile, locale, defaults, no draft leak)

## Copy-paste YES (future)

> Production YES: apply completed `website_kompis_appearance_published_snapshot_v1.sql` after full RPC bodies + local disposable PG; then separate Public Chain YES for published-only appearance read.
