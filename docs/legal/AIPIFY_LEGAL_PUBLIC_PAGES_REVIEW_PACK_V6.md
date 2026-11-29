# Aipify public legal pages — internal review pack (V6)

**Status:** Working drafts on public routes. Not a signed DPA. Not a guarantee of payment-provider approval.

**Legal party:** Aipify Group AS (Norway). Product: Aipify. Website: https://aipify.ai.  
Verified from `lib/company/company.config.ts`: org. no. 937 978 960, Bergen, contact@aipify.ai, support@aipify.ai.

## Published draft routes

| Route | Canonical |
|-------|-----------|
| `/privacy` | https://aipify.ai/privacy |
| `/terms` | https://aipify.ai/terms |
| `/cookies` | https://aipify.ai/cookies |
| `/subscription-refund` | https://aipify.ai/subscription-refund |
| `/dpa` | https://aipify.ai/dpa |

Copy: `locales/{en,no,sv,da,pl,uk,es}/legal-public.json`.

## Mapped from product (verified)

- Customer owns operational data; Aipify owns intelligence layer (metadata / approved summaries).
- No employee surveillance (screens, keystrokes, browsing).
- Learning memory forbids raw email, chat, payment-card content.
- License, not software ownership.
- First-party language + session cookies; no new advertising trackers in this job.
- Checkout / refund windows follow Agent 1 billing when activated; missing catalog price ≠ 0.
- Humans approve sensitive actions.

## Unverified — do not publish as fact until owner legal review

- Named subprocessor list (hosting/auth providers exist; names not published here).
- Exact retention day counts and backup-cycle lengths.
- Named certifications (ISO, SOC, etc.).
- Exact refund window, cooling-off period, or consumer vs B2B matrix per country.
- Payment-provider (e.g. Stripe) approval or their customer terms.
- DPA signature workflow / annexes.
- Street address beyond “5008 Bergen, Norway” already in company config.
- Additional contact phones or registered-office details not in company config.

## Owner actions

1. Legal review of the five drafts in all seven locales.
2. Confirm Agent 1 live billing/refund language before removing the draft notice on `/subscription-refund`.
3. Publish named subprocessors when approved.
4. Replace draft notices with “effective” dates only after review.
