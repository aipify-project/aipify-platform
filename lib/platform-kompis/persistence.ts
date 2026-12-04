/**
 * FAQ audience persistence gate (Platform KEC UI + operator ask evidence).
 *
 * When true:
 * - Platform Knowledge Evolution Center may persist audiences / product / panel.
 * - Platform Admin / Platform Support Kompis ask may load authorized KEC FAQ
 *   evidence (service_role filter + TS eligibility) before model input.
 *
 * Explicitly does NOT change:
 * - APP / Growth Partners / Sales Partner commercial Kompis retrieval
 * - Website Kompis public chain
 * - Kompis Bedrift customer knowledge retrieval
 * - Runtime model (gpt-4.1-mini), system prompts, install/widgets/licenses
 *
 * Flip requires owner YES after authenticated Staging API verification.
 * See docs/platform/AIPIFY_KOMPIS_CORE_OPERATIONAL_ACTIVATION_FINAL_YES_PACK.text
 */
export const PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED = true;
