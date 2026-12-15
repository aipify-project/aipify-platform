/**
 * Public Kompis Web pricing CTA destinations.
 * Checkout remains closed (catalog checkoutEnabled=false) — paid plans
 * continue into the short /start registration flow with plan preselected.
 * Free “Start free” CTAs must always set plan=free — never inherit a prior Pro selection.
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

/**
 * Build a plan-scoped registration href.
 * Preserves existing query params (e.g. personal-sales channel/lang) and forces product+plan.
 */
export function kompisWebPlanStartHref(
  plan: KompisWebPublicPlanId,
  startPathOrHref = "/start",
): string {
  const raw = (startPathOrHref || "/start").trim() || "/start";
  const qIndex = raw.indexOf("?");
  const path = (qIndex >= 0 ? raw.slice(0, qIndex) : raw) || "/start";
  const existing = qIndex >= 0 ? raw.slice(qIndex + 1) : "";
  const params = new URLSearchParams(existing);
  params.set("product", "kompis_web");
  params.set("plan", plan);
  return `${path}?${params.toString()}`;
}

/** Canonical free Kompis Web registration — 150 answers, no card, never Pro. */
export function kompisWebFreeRegistrationHref(startPathOrHref = "/start"): string {
  return kompisWebPlanStartHref("free", startPathOrHref);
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

export function clearKompisWebSelectedPlan(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(KOMPIS_WEB_PLAN_HANDOFF_KEY);
  } catch {
    // ignore
  }
}

/**
 * Resolve plan for /start: query wins; otherwise session.
 * Bare /start with no session defaults to free — never silently Pro.
 */
export function resolveKompisWebStartPlan(
  planFromQuery: string | null,
  sessionPlan: KompisWebPublicPlanId | null,
): KompisWebPublicPlanId {
  if (isKompisWebPublicPlanId(planFromQuery)) return planFromQuery;
  if (sessionPlan) return sessionPlan;
  return "free";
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
