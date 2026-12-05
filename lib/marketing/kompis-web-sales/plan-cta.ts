/**
 * Public Kompis Web pricing CTA destinations.
 * Checkout remains closed (catalog checkoutEnabled=false) — paid plans
 * continue into the short /start registration flow with plan preselected.
 */

export const KOMPIS_WEB_PUBLIC_PLAN_IDS = ["free", "standard", "pro"] as const;
export type KompisWebPublicPlanId = (typeof KOMPIS_WEB_PUBLIC_PLAN_IDS)[number];

export function isKompisWebPublicPlanId(value: unknown): value is KompisWebPublicPlanId {
  return (
    typeof value === "string" &&
    (KOMPIS_WEB_PUBLIC_PLAN_IDS as readonly string[]).includes(value)
  );
}

/** Session key for plan preselection across /start collect → account. */
export const KOMPIS_WEB_PLAN_HANDOFF_KEY = "aipify.kompis_web.selected_plan.v1";

export function kompisWebPlanStartHref(
  plan: KompisWebPublicPlanId,
  startPath = "/start",
): string {
  const params = new URLSearchParams({
    product: "kompis_web",
    plan,
  });
  return `${startPath}?${params.toString()}`;
}

export function writeKompisWebSelectedPlan(plan: KompisWebPublicPlanId): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(KOMPIS_WEB_PLAN_HANDOFF_KEY, plan);
  } catch {
    // ignore
  }
}

export function readKompisWebSelectedPlan(): KompisWebPublicPlanId | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(KOMPIS_WEB_PLAN_HANDOFF_KEY);
    return isKompisWebPublicPlanId(raw) ? raw : null;
  } catch {
    return null;
  }
}

/** Locale-aware thousands for public plan figures (nb: 2 500, en: 2,500). */
export function formatKompisWebQuotaFigure(value: number, locale: string): string {
  try {
    return new Intl.NumberFormat(locale === "no" ? "nb-NO" : locale, {
      useGrouping: true,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return String(value);
  }
}
