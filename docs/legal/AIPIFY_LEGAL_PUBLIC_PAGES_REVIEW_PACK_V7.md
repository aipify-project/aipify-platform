# Aipify public legal pages — internal review pack (V7)

**Status:** Working drafts on public routes. Not a signed DPA. Not payment-provider approval. Draft notices stay until owner legal YES.

**Legal party:** Aipify Group AS (Norway). Product: Aipify. Website: https://aipify.ai.

## Authoritative identity (verified 2026-11-29)

Source: Brønnøysund Register Centre Enhetsregisteret `GET https://data.brreg.no/enhetsregisteret/api/enheter/937978960`

| Field | Value |
|-------|--------|
| Name | AIPIFY GROUP AS |
| Org. no. | 937978960 (display 937 978 960) |
| Form | AS |
| Registered office | Daniel Hansens gate 7, 5008 BERGEN, Norway |
| Contact in product config | contact@aipify.ai, support@aipify.ai |

`lib/company/company.config.ts` now stores the registered street from this source. Draft pages may show it. **Do not treat drafts as final binding terms.**

## Routes

| Route | Canonical |
|-------|-----------|
| `/privacy` | https://aipify.ai/privacy |
| `/terms` | https://aipify.ai/terms |
| `/cookies` | https://aipify.ai/cookies |
| `/subscription-refund` | https://aipify.ai/subscription-refund |
| `/dpa` | https://aipify.ai/dpa |

Copy: `locales/{en,no,sv,da,pl,uk,es}/legal-public.json`. Footer + kompis-web sales chrome already link all five.

## Mapped from product (sufficient basis for draft wording)

- Customer owns operational data; Aipify owns the intelligence layer.
- No employee surveillance.
- Learning memory forbids raw email, chat, payment-card content.
- License, not software ownership.
- First-party language + session cookies; no new advertising trackers in this job.
- Checkout / refund windows follow Agent 1 billing when activated; missing catalog price ≠ 0.
- Humans approve sensitive actions.

## Unverified — do not publish as fact

- Named subprocessor list (hosting/auth exist; names not published).
- Exact retention day counts and backup cycles.
- Named certifications (ISO, SOC, etc.).
- Exact refund window, cooling-off, or consumer vs B2B matrix per country.
- Stripe (or other PSP) approval or their customer terms.
- DPA signature workflow / annexes.
- Phone numbers not in company config.
- VAT/MVA registration (Brønnøysund `registrertIMvaregisteret`: false as of this lookup).

## Proposed texts (only where basis is sufficient)

**Controller / parties (draft):** use Brønnøysund name, org. no., and Daniel Hansens gate 7, 5008 Bergen.

**Cookies (draft):** first-party language preference and essential session cookies; no extra advertising trackers without a separate approval.

**Subscription & refunds (draft):** amounts and status come from Agent 1 billing when checkout is activated; missing price is unavailable, never zero; no invented cooling-off period.

**DPA (draft):** organization is controller of tenant operational content; Aipify Group AS is processor of that content and controller of platform account/billing identity — not a signed DPA.

## Owner actions

1. Legal review of the five drafts in all seven locales.
2. Confirm Agent 1 live billing/refund language before removing the draft notice on `/subscription-refund`.
3. Publish named subprocessors when approved.
4. Replace draft notices with effective dates only after review.
5. Optional: add MVA status if/when the company is VAT-registered.
