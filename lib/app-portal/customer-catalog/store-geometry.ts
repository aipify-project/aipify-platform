/**
 * Owner visual implementation contract for APP product store (16 Dec 2026).
 * CSS geometry constants — not subjective styling.
 */

/** Tailwind-safe class for 2.15:1 media frames. */
export const STORE_MEDIA_ASPECT_CLASS = "aspect-[2.15/1]" as const;

/** Desktop store card grid: four equal columns, 16px gap. */
export const STORE_CARD_GRID_CLASS =
  "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" as const;

/** Detail hero text/image split ≈ 55/45 with 24px padding/gap. */
export const STORE_DETAIL_HERO_GRID_CLASS =
  "grid gap-6 overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-6 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]" as const;

/** Feature grid: 3 desktop / 2 tablet / 1 mobile. */
export const STORE_FEATURE_GRID_CLASS =
  "grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" as const;

/**
 * One equal-width column per plan tier at desktop content width.
 * Prefer CSS variable + repeat() over fixed grid-cols-3.
 */
export function storePlanGridClass(tierCount: number): string {
  if (tierCount <= 1) return "grid gap-3 grid-cols-1";
  if (tierCount === 2) return "grid gap-3 grid-cols-1 sm:grid-cols-2";
  if (tierCount === 3) return "grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3";
  return "grid gap-3 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:[grid-template-columns:var(--store-plan-cols)]";
}

export function storePlanColsStyle(tierCount: number): { ["--store-plan-cols"]: string } | undefined {
  if (tierCount < 4) return undefined;
  const n = Math.max(4, Math.min(tierCount, 8));
  return { "--store-plan-cols": `repeat(${n}, minmax(0, 1fr))` };
}
