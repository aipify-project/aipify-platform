# APP localization release policy

Owner approved AIPIFY_CODEX_LOCALIZATION_BASELINE_AND_RELEASE_V3 on 2 December 2026.

## Release checks

Verify the actual main SHA through GitHub and update the local origin/main ref when needed. Review the exact candidate and affected scope. Before the first Preview build, run both commands on that candidate.

- `npm run validate:app-i18n:release -- --base <verified origin/main SHA>` must pass.
- `npm run validate:app-i18n` independently reports strict global completeness. Record its real exit status and the outstanding debt in the release evidence. Global completion requires a strict pass.

The release check rejects new missing keys, previously resolved keys that return, invalid placeholders, missing or malformed dictionaries, removed keys, invalid baseline records and incomplete affected scope. It checks placeholder multiplicity and syntax against English. Record the gate output alongside the local build, lint, tests and authenticated candidate QA before coordinating the release. GitHub status and Vercel deployment success are separate technical checks.

## Baseline and ratchet

The owner-approved source is main at `8958bc8cdc61ce40480bbde217a188c9ee1d8bf5`. It had 85,327 missing identities. Its SHA-256 is `9042752f359f3aac41ed02b4e745bdf532a2248f436361e150772abac1cc4678`.

Each identity is the JSON array of locale, dictionary path relative to that locale, and flattened key. The digest is SHA-256 of the UTF-8, sorted identities joined by newline. The tracked baseline groups identical files and locale sets to avoid repeating keys. The release command prints the current digest and debt by locale and split. The initial tracked ratchet contains 85,236 identities and has SHA-256 `49fc81dd070c3b033f92c0acc8e5d8d901f4930f23c8f26c05bf553f0cb3f79e` over those identities. The 91 resolved entries came from Norwegian (3), Swedish (44) and Danish (44). Remaining totals are Spanish 30,724, Polish 27,256 and Ukrainian 27,256.

To record verified resolutions, run the same release command with `--ratchet` appended and commit the resulting deletion-only baseline change separately from unrelated code. Normal verification checks the recorded set against actual omissions. The ratchet derives its upper bound from origin/main and the existing working baseline. The approved source pointer and hash are fixed. Changing approval or expanding the allowance requires an explicit owner-reviewed policy change and a separately reviewed diff.

## Affected surfaces

The release requires full actual localization for all active APP locales in each new or redesigned surface. Update `scripts/app-i18n-release-scope.json` with the full affected namespaces and every shared dependency used by the redesigned surface. Review the scope against the rendered UI, including shell labels, buttons, dialogs, statuses, accessibility and number formatting. A changed English dictionary automatically requires its full namespace. Legacy translation repairs on their own can shrink the debt without redesigning the namespace.

Jobs 0 and 1 cover all of customerCatalog, including filters, details, pricing, checkout dialog, statuses and accessible controls. The storefront uses shared product-hub breadcrumb and license context labels, the common loading-state label and the existing Sales Partner pricing CTA. The committed scope lists those shared keys. Icon registry descriptions are documentation and the reusable controls receive caller-owned labels. Plan and product data comes from existing canonical localized reads. Identical approved product brand names and shared hrefs keep their existing values. Import-only build fixes retain their existing UI copy.

Check all active languages on the authenticated candidate with desktop, tablet and mobile coverage. Preserve canonical money and license inputs. A tracked debt entry outside the affected scope does not establish global completion or authorize untranslated text on the redesigned surface.
