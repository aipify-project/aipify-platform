/**
 * Client-safe fetch of the authenticated Global Language Center active locale catalog.
 * Empty or failed responses keep the caller's bootstrap fallback.
 */

export type ClientActiveLocaleOption = {
  id: string;
  nativeName: string;
  flagSrc: string | null;
};

export async function fetchClientActiveLocales(): Promise<ClientActiveLocaleOption[] | null> {
  try {
    const response = await fetch("/api/global-language-center/active-locales", {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      locales?: Array<{ id?: string; nativeName?: string; flagSrc?: string | null }>;
    } | null;
    if (!payload || !Array.isArray(payload.locales) || payload.locales.length === 0) return null;
    const next = payload.locales
      .filter((row) => typeof row.id === "string" && row.id.trim())
      .map((row) => ({
        id: row.id!.trim().toLowerCase(),
        nativeName:
          (typeof row.nativeName === "string" && row.nativeName.trim()) || row.id!.trim().toUpperCase(),
        flagSrc: typeof row.flagSrc === "string" && row.flagSrc.trim() ? row.flagSrc.trim() : null,
      }));
    return next.length > 0 ? next : null;
  } catch {
    return null;
  }
}
