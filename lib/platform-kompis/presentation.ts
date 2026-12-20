/**
 * Shared Kompis assistant presentation tokens — mirrored from the Aipify-owned
 * design-v1 UnoNight-style widget (public/website-kompis/design-v1/aipify-kompis.css).
 * Presentation-only. Does not import or mutate the frozen customer public chain.
 *
 * Dec 12 approved layout (Agent 2 / Sales Partner §12 + Design Pack V2):
 * - Bottom-centered floating composer («Spør Kompis …»)
 * - Compact / Expanded / Fullscreen conversation panel
 * - Right-side panel on desktop for compact/expanded
 */

export const KOMPIS_ASSISTANT_ASSETS = {
  /** Approved mascot used in welcome / launcher (existing Aipify asset). */
  mascot: "/website-kompis/dashboard/kompis_mascot_premium_v2.png",
  /** Compact avatar for message rows. */
  avatar: "/website-kompis/design-v1/images/aipify-kompis-avatar.png",
  /** Official Aipify wordmark for compact header. */
  logoDark: "/website-kompis/design-v1/brand/aipify-logo-dark.png",
} as const;

export const KOMPIS_ASSISTANT_COLORS = {
  purple: "#7430ef",
  purpleDark: "#6022d3",
  ink: "#171927",
  muted: "#62647d",
  border: "#e5e1ef",
  soft: "#f5f0ff",
  lavender: "#F0EAFE",
  white: "#ffffff",
} as const;

export type KompisPanelSize = "compact" | "expanded" | "fullscreen";

/** Floating bottom-centered composer dock (closed / minimized). */
export const KOMPIS_FLOATING_DOCK_CLASS =
  "pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[70] flex justify-center px-3 " +
  "sm:bottom-[max(1.25rem,env(safe-area-inset-bottom))]";

export const KOMPIS_FLOATING_DOCK_INNER_CLASS =
  "pointer-events-auto flex w-full max-w-[min(42rem,calc(100vw-1.5rem))] items-center gap-2.5 " +
  "rounded-[28px] border border-[#e5e1ef] bg-white/95 px-2.5 py-2 shadow-[0_12px_40px_rgb(40_19_88_/_14%)] " +
  "backdrop-blur-md";

/** Compact conversation panel — right side, ~450px (Dec 12: 440–480). */
export const KOMPIS_FLOATING_PANEL_CLASS =
  "fixed z-[70] flex flex-col overflow-hidden rounded-[24px] border border-[#e5e1ef] bg-white shadow-[0_16px_48px_rgb(40_19_88_/_10%)] " +
  "bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] " +
  "h-[min(800px,calc(100dvh-2rem))] w-[min(450px,calc(100vw-2rem))] " +
  "max-sm:bottom-0 max-sm:right-0 max-sm:left-0 max-sm:h-[100dvh] max-sm:w-full max-sm:max-w-none max-sm:rounded-none max-sm:border-0";

/** Expanded conversation panel — wide working mode up to APP content space. */
export const KOMPIS_FLOATING_PANEL_EXPANDED_CLASS =
  "fixed z-[70] flex flex-col overflow-hidden rounded-[24px] border border-[#e5e1ef] bg-white shadow-[0_16px_48px_rgb(40_19_88_/_10%)] " +
  "bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] " +
  "h-[min(900px,calc(100dvh-2rem))] w-[min(1280px,calc(100vw-2rem))] " +
  "max-sm:bottom-0 max-sm:right-0 max-sm:left-0 max-sm:h-[100dvh] max-sm:w-full max-sm:max-w-none max-sm:rounded-none max-sm:border-0";

/** Fullscreen conversation panel — uses available viewport width. */
export const KOMPIS_FLOATING_PANEL_FULLSCREEN_CLASS =
  "fixed z-[70] flex flex-col overflow-hidden border border-[#e5e1ef] bg-white shadow-[0_16px_48px_rgb(40_19_88_/_10%)] " +
  "inset-[max(0.5rem,env(safe-area-inset-top))] " +
  "bottom-[max(0.5rem,env(safe-area-inset-bottom))] " +
  "left-[max(0.5rem,env(safe-area-inset-left))] " +
  "right-[max(0.5rem,env(safe-area-inset-right))] " +
  "h-auto w-auto rounded-[20px] " +
  "max-sm:inset-0 max-sm:rounded-none max-sm:border-0";

/** Round floating launcher — pale lavender surround, white rim, subtle shadow. */
export const KOMPIS_LAUNCHER_BUTTON_CLASS =
  "relative inline-flex h-16 w-16 items-center justify-center rounded-full " +
  "border border-[#e6ddf7] bg-white shadow-[0_8px_28px_rgb(50_24_95_/_13%)] " +
  "transition hover:shadow-[0_10px_32px_rgb(50_24_95_/_18%)] " +
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7430ef] focus-visible:ring-offset-2";

export const KOMPIS_LAUNCHER_RING_CLASS =
  "absolute inset-0 rounded-full bg-[#F0EAFE] opacity-90";

export function kompisPanelClassForSize(size: KompisPanelSize): string {
  if (size === "fullscreen") return KOMPIS_FLOATING_PANEL_FULLSCREEN_CLASS;
  if (size === "expanded") return KOMPIS_FLOATING_PANEL_EXPANDED_CLASS;
  return KOMPIS_FLOATING_PANEL_CLASS;
}

export function nextKompisPanelSize(size: KompisPanelSize): KompisPanelSize {
  if (size === "compact") return "expanded";
  if (size === "expanded") return "fullscreen";
  return "compact";
}
