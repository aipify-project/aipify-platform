/**
 * Lightweight open bridge for existing APP / Platform Kompis panel.
 * Module pages may request open without a second assistant.
 */

export const AIPIFY_OPEN_KOMPIS_EVENT = "aipify:open-kompis";

export function dispatchOpenKompis(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(AIPIFY_OPEN_KOMPIS_EVENT));
}
