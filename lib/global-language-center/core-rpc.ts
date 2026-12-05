/**
 * Language Center Core RPC client — durable path after Staging YES apply.
 * Until RPCs exist, callers keep using process-local draft-store + bundle.
 */

export const LANGUAGE_CENTER_RPC = {
  getBundle: "get_platform_language_center_bundle",
  upsertLanguage: "upsert_platform_language_definition",
  upsertTranslationUnit: "upsert_platform_translation_unit",
  publishVersion: "publish_platform_translation_version",
} as const;

export type LanguageCenterDurableAvailability = {
  durablePersistenceAvailable: boolean;
  reason: "rpc_ok" | "rpc_missing" | "rpc_error" | "not_checked";
};

export function interpretLanguageCenterRpcError(message: string | null | undefined): {
  missing: boolean;
} {
  const text = (message ?? "").toLowerCase();
  return {
    missing:
      text.includes("could not find the function") ||
      text.includes("function public.get_platform_language_center_bundle") ||
      text.includes("does not exist"),
  };
}
