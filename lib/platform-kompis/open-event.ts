/**
 * Lightweight open bridge for existing APP / Platform Kompis panel.
 * Module pages may request open without a second assistant.
 */

export const AIPIFY_OPEN_KOMPIS_EVENT = "aipify:open-kompis";

export type AipifyOpenKompisDetail = {
  query?: string;
};

export function dispatchOpenKompis(query?: string): void {
  if (typeof window === "undefined") return;
  const trimmed = typeof query === "string" ? query.trim() : "";
  window.dispatchEvent(
    new CustomEvent<AipifyOpenKompisDetail>(AIPIFY_OPEN_KOMPIS_EVENT, {
      detail: trimmed ? { query: trimmed } : {},
    }),
  );
}
