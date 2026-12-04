/**
 * Compatibility LIVE Stripe webhook path observed on destination we_1Tqj8z…
 * (`https://aipify.tech/api/payments/stripe/webhook`).
 *
 * Canonical SaaS commerce webhook remains `/api/webhooks/stripe` on app.aipify.ai
 * (destination we_1UhE4d…). This route reuses the same handler so a remapped
 * aipify.tech → current Production APP deploy accepts Stripe POSTs without a
 * parallel payment pipeline. Do not invent dual-bookkeeping logic here.
 */
export { POST } from "@/app/api/webhooks/stripe/route";
