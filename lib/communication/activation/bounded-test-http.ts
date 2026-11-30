/**
 * HTTP one-shot window for bounded test send.
 * Keep false except during an authorized owner YES send window.
 */

export const BOUNDED_TEST_HTTP_ENDPOINT_ACTIVATED = true as const;

/** Hard allowlist — never expand without a new owner YES token. */
export const BOUNDED_TEST_HTTP_ALLOWED_RECIPIENT = "svein@aipify.ai" as const;
