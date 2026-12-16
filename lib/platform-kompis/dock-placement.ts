/**
 * Floating Kompis dock placement preference (Platform / APP shared shell).
 * localStorage — survives navigation and reload; never crosses workspaces.
 * Does not reset conversation or invent a new chat session.
 */

export type KompisDockPlacement = "center" | "right";

const STORAGE_VERSION = 1 as const;

function storageKey(workspace: string): string {
  return `aipify:platform-kompis:dock-placement:v${STORAGE_VERSION}:${workspace}`;
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function readKompisDockPlacement(workspace: string): KompisDockPlacement {
  if (!isBrowser()) return "center";
  try {
    const raw = window.localStorage.getItem(storageKey(workspace));
    if (raw === "right" || raw === "center") return raw;
  } catch {
    /* private mode / quota */
  }
  return "center";
}

export function writeKompisDockPlacement(
  workspace: string,
  placement: KompisDockPlacement,
): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(storageKey(workspace), placement);
  } catch {
    /* ignore */
  }
}

/** Bottom clearance when the centered floating composer is visible (not open panel). */
export const KOMPIS_CENTER_DOCK_CLEARANCE = "7.5rem";
export const KOMPIS_DOCK_CLEARANCE_CSS_VAR = "--aipify-kompis-dock-clearance";

export function applyKompisDockClearance(active: boolean): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (active) {
    root.style.setProperty(KOMPIS_DOCK_CLEARANCE_CSS_VAR, KOMPIS_CENTER_DOCK_CLEARANCE);
  } else {
    root.style.removeProperty(KOMPIS_DOCK_CLEARANCE_CSS_VAR);
  }
}

/** Right-side compact launcher dock (avatar only). */
export const KOMPIS_RIGHT_LAUNCHER_DOCK_CLASS =
  "pointer-events-none fixed z-[70] flex justify-end " +
  "bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] " +
  "max-sm:bottom-[max(1rem,env(safe-area-inset-bottom))]";
