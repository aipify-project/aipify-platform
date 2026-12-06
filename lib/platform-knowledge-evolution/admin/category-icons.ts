import type { AipifyIconId } from "@/lib/design/icons";

/** Semantic icons per category key — never one headset for every category. */
const CATEGORY_ICON_BY_KEY: Record<string, AipifyIconId> = {
  general: "nav.knowledge",
  install: "nav.installation",
  wordpress: "system.integrations",
  subscription: "sales.payment",
  plans: "sales.contract",
  team: "nav.team",
  roles: "system.permissions",
  support: "comm.support",
  tickets: "comm.inbox",
  onboarding: "action.next",
  "first-login": "action.login",
  firstLogin: "action.login",
  academy: "comm.academy",
  billing: "sales.invoice",
  security: "nav.security",
  mfa: "system.privacy",
};

export function iconForKnowledgeCategoryKey(categoryKey: string): AipifyIconId {
  const key = categoryKey.trim();
  return CATEGORY_ICON_BY_KEY[key] ?? "nav.knowledge";
}
