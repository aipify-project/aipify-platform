/**
 * Job 63 — Customer APP premium visual system (scoped; does not redefine Platform/public tokens).
 */

export const APP_VISUAL_SYSTEM_VERSION = "63.5";

/** Final documented palette (Public Home V1 family; contrast-tuned muted text). */
export const AppVisualColors = {
  canvas: "#F3F5FB",
  surface: "#F8F9FD",
  surfaceAlt: "#EEF2FF",
  card: "#FFFFFF",
  softSurface: "#F2F3F9",
  primary: "#7357E8",
  primaryBlue: "#5577F2",
  primarySoft: "#EEEAFE",
  border: "#E5E7F0",
  borderAccent: "#CFC4FF",
  text: "#202336",
  /** Slightly darker than brief #6F7487 for WCAG body contrast on light surfaces. */
  textMuted: "#5C6275",
  positive: "#22A06B",
  pending: "#E78A18",
  negative: "#D64545",
  neutral: "#7B8194",
  primaryGradient: "linear-gradient(135deg, #7357E8 0%, #5577F2 100%)",
} as const;

export const AppVisualClasses = {
  /**
   * Outer viewport canvas (layer 1).
   * Locked to the viewport so sidebar + topbar stay stable; only mainScroll / navScroll move.
   */
  shellRoot:
    "aipify-app-shell relative h-dvh max-h-dvh overflow-hidden bg-[var(--app-canvas)] text-[var(--app-text)]",
  /** SaaS window over canvas (layer 2). */
  appFrame:
    "relative z-[1] flex h-full min-h-0 w-full flex-col overflow-hidden lg:flex-row lg:rounded-none lg:shadow-[var(--app-shadow-frame)]",
  sidebar:
    "border-r border-[var(--app-border)] bg-[var(--app-card)]/95 backdrop-blur-[2px]",
  /** Soft translucent surface so canvas waves remain faintly visible behind work content. */
  mainColumn:
    "relative z-[1] flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[color-mix(in_srgb,var(--app-surface)_82%,transparent)]",
  mainScroll:
    "relative z-[1] min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-pb-[calc(6rem+env(safe-area-inset-bottom))] px-4 py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-8 lg:scroll-pb-10 lg:px-10 lg:pb-10",
  card:
    "rounded-[var(--app-radius-lg)] border border-[var(--app-border)] bg-[var(--app-card)] p-5 shadow-[var(--app-shadow-card)] sm:p-6",
  cardInteractive:
    "rounded-[var(--app-radius-lg)] border border-[var(--app-border)] bg-[var(--app-card)] p-5 shadow-[var(--app-shadow-card)] transition hover:border-[var(--app-border-accent)] hover:shadow-[var(--app-shadow-card-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] sm:p-6",
  navItem:
    "rounded-xl text-[var(--app-text-muted)] hover:bg-[var(--app-soft-surface)] hover:text-[var(--app-text)]",
  navItemActive:
    "rounded-xl bg-[image:var(--app-primary-soft-fill)] text-[var(--app-primary)] shadow-sm ring-1 ring-[var(--app-border-accent)]",
  navItemActiveIcon: "text-[var(--app-primary)]",
  focusRing:
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-surface)]",
} as const;
