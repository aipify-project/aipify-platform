# Public legacy activation matrix V3 — exact dump (V6)

Source of truth: `lib/marketing/public-legacy-activation-matrix-v3.ts`  
**No redirects applied in this job.**

| Source | Action | Target | Reason |
|---|---|---|---|
| `/become-a-partner` | already_301 | `/growth-partners` | Partner apply funnel |
| `/sell-aipify` | already_301 | `/growth-partners` | Partner apply funnel |
| `/start-selling` | already_301 | `/growth-partners` | Partner apply funnel |
| `/contact` | already_301 | `/contact/support` | Public intake |
| `/kompis-web` | already_301 | `/` | Single sales home |
| `/book-demo` | already_301 | `/` | Not self-serve funnel |
| `/solutions` | already_301 | `/customer-stories` | Legacy hub |
| `/resources` | already_301 | `/knowledge` | Legacy hub |
| `/business-packs` | already_301 | `/pricing#business-packs` | Anchor preserve |
| `/` | keep | | Indexable sales home |
| `/start` | keep | | Workspace establish |
| `/privacy` | keep | | Legal |
| `/terms` | keep | | Legal |
| `/contact/support` | keep | | Public support intake |
| `/growth-partners` | keep | | Growth Partners apply |
| `/certified-sales-partner` | keep | | CSP surface |
| `/login` | keep | | Auth entry (robots disallow) |
| `/s/[code]` | keep | | Partner attribution |
| `/p/*` | keep | | CSP attribution |
| `/partners/academy/verify/[certificateId]` | keep | | Certificate verify |
| `/growth-partner-terms` | keep | | Legal until replacement YES |
| `/partners/*` | keep | | Authenticated portal — out of marketing decommission |
| `/product` | propose_301 | `/#product` | Product hubs fold into sales section |
| `/modules` | propose_301 | `/#product` | Modules → sales product section |
| `/companion` | propose_301 | `/#product` | Companion → sales product section |
| `/how-aipify-works` | propose_301 | `/#product` | How-it-works → sales product section |
| `/why-aipify` | propose_301 | `/#product` | Why → sales product section |
| `/pricing` | propose_301 | `/#pricing` | Pricing on sales home |
| `/enterprise` | propose_301 | `/#pricing` | Enterprise pricing on sales home |
| `/security` | propose_301 | `/#product` | No dedicated public security hub |
| `/install` | propose_301 | `/start` | Install intent → establish workspace |
| `/get-started` | propose_301 | `/start` | Alias of establish workspace |
| `/early-access` | propose_301 | `/start` | Early access → start |
| `/pilot` | propose_301 | `/contact/support` | Pilot inquiries → support intake |
| `/knowledge` | keep_noindex | | KC future undecided — crawlable noindex until YES |
| `/knowledge/articles/[slug]` | keep_noindex | | KC articles — crawlable noindex until YES |
| `/customer-stories` | keep_noindex | | Still target of /solutions 301 — keep until content YES |
| `/company` | propose_410 | | Obsolete corporate shell — no dedicated replacement |
| `/careers` | propose_410 | | Obsolete careers shell — no open roles surface |
| `/media` | propose_410 | | Obsolete media shell |
| `/investors` | propose_410 | | Obsolete investors shell |

**Total:** 41 rows · Locale policy: single URL + cookie/UI locale (en/no/sv/da/pl/uk/es) — no locale-prefixed redirect rows.
