/**
 * Shared overlay stacking for Aipify shells.
 * Companion / Platform Kompis must render above app chrome (drawers often use z-50)
 * without inventing per-surface CSS hacks.
 */
export const AipifyOverlayZIndex = {
  /** Dimmed backdrop behind companion / modal overlays */
  backdrop: 60,
  /** Companion / Platform Kompis panel and launcher dialogs */
  companion: 70,
  /** Nested confirmations above companion */
  companionNested: 80,
} as const;

export const AipifyOverlayClasses = {
  backdrop: "fixed inset-0 z-[60] bg-slate-900/20",
  companionPanel: "fixed inset-y-0 right-0 z-[70] flex flex-col border-l border-slate-200 bg-white shadow-xl",
  companionNested: "fixed inset-0 z-[80]",
} as const;
