/**
 * FAQ audience persistence gate.
 * V3 SQL (A→C) is applied on Staging + Production. This flag remains false until
 * owner YES after Staging functional FAQ E2E is green — see
 * docs/platform/AIPIFY_KOMPIS_CORE_OPERATIONAL_ACTIVATION_FINAL_YES_PACK.text
 * Candidate SQL already applied; this flip only enables live ask/KEC UI persistence paths.
 */
export const PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED = false;
