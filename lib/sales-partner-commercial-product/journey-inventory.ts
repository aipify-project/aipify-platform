/**
 * Commercial Sales Partner customer journey inventory (owner + seller).
 * Routes are APP hosts; Core is authoritative. No fabricated counts.
 */

import {
  SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
  SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE,
  SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
  SALES_PARTNER_COMMERCIAL_SALES_ROUTE,
} from "./constants";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "./commercial-surfaces";
import { SALES_PARTNER_PRODUCT_ADMIN_ROUTE } from "./product-admin";

export type JourneyActor = "owner_admin" | "seller";

export type JourneyStepStatus =
  | "live_core"
  | "live_ui_thin"
  | "read_only_until_yes"
  | "agent1_commerce"
  | "agent3_messages"
  | "unavailable_honest";

export type JourneyStep = {
  id: string;
  actor: JourneyActor | "both";
  href: string;
  status: JourneyStepStatus;
  notes: string;
};

export const SALES_PARTNER_COMMERCIAL_JOURNEY: readonly JourneyStep[] = [
  {
    id: "owner_dashboard",
    actor: "owner_admin",
    href: SALES_PARTNER_COMMERCIAL_SURFACE_BASE,
    status: "live_ui_thin",
    notes: "Gated by resolveCommercialPanelAccess (tenant_commercial preferred, CSP fallback)",
  },
  {
    id: "owner_grow_with_aipify",
    actor: "owner_admin",
    href: SALES_PARTNER_COMMERCIAL_SURFACE_BASE,
    status: "live_ui_thin",
    notes: "Contextual Grow with Aipify recommendations from catalog/entitlement reads — no fabricated prices or auto-purchase",
  },
  {
    id: "owner_sellers",
    actor: "owner_admin",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sellers`,
    status: "live_ui_thin",
    notes: "Seat capacity from Core license max_active_sellers / active_seller_count — never hardcode 10 globally",
  },
  {
    id: "owner_products",
    actor: "owner_admin",
    href: SALES_PARTNER_PRODUCT_ADMIN_ROUTE,
    status: "live_ui_thin",
    notes: "Catalog/prices from Product Center / Core; Agent 1 owns checkout",
  },
  {
    id: "owner_links",
    actor: "both",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/links`,
    status: "live_ui_thin",
    notes: "Personal attribution links; server-resolved program",
  },
  {
    id: "owner_sales_registration",
    actor: "both",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sales?tab=sales`,
    status: "live_ui_thin",
    notes: "Sales registration hub; verified payment only qualifies commission; writers gated Y1–Y7",
  },
  {
    id: "owner_commissions",
    actor: "both",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sales?tab=commissions`,
    status: "read_only_until_yes",
    notes: "Null != 0; merchant rules gated; Growth Partners CSP plane separate; Agent 1 owns economy",
  },
  {
    id: "owner_messages",
    actor: "both",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/messages`,
    status: "agent3_messages",
    notes: "Agent 3 TCM contracts + notification-plan — Agent 4 does not rebuild messaging/email",
  },
  {
    id: "owner_materials",
    actor: "both",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/marketing?tab=materials`,
    status: "read_only_until_yes",
    notes: "Y7 schema LIVE on Staging; publish/storage writers CODE_READY behind V9 YES candidates",
  },
  {
    id: "owner_seller_rights",
    actor: "owner_admin",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sellers`,
    status: "live_ui_thin",
    notes: "Seller rights matrix fail-closed; dual membership requires explicit plane",
  },
  {
    id: "owner_branding",
    actor: "owner_admin",
    href: SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
    status: "live_ui_thin",
    notes: "Write requires license SoR assert (V20 SQL candidate) + APP writer LIVE",
  },
  {
    id: "owner_academy",
    actor: "both",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/academy`,
    status: "live_ui_thin",
    notes: "Academy/help surfaces",
  },
  {
    id: "owner_onboarding",
    actor: "owner_admin",
    href: SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
    status: "live_ui_thin",
    notes: "Post-purchase onboarding checklist",
  },
  {
    id: "owner_email_templates",
    actor: "owner_admin",
    href: SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE,
    status: "read_only_until_yes",
    notes: "Preview allowed; send fail-closed",
  },
  {
    id: "purchase_store",
    actor: "owner_admin",
    href: SALES_PARTNER_COMMERCIAL_SALES_ROUTE,
    status: "agent1_commerce",
    notes: "Upgrade CTA delegates to Agent 1 commerce path",
  },
  {
    id: "seller_profile",
    actor: "seller",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/profile`,
    status: "live_ui_thin",
    notes: "Seller profile / payout info display only",
  },
] as const;

export function listJourneyForActor(actor: JourneyActor): JourneyStep[] {
  return SALES_PARTNER_COMMERCIAL_JOURNEY.filter(
    (s) => s.actor === actor || s.actor === "both",
  );
}
