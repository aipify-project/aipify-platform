/**
 * Tenant-commercial Sales Partner surface map — auto-access after confirmed license.
 * CSP (/partners) remains separate. No manual license creation here.
 */

import {
  SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
  SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE,
  SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
} from "./constants";
import { SALES_PARTNER_PRODUCT_ADMIN_ROUTE } from "./product-admin";

export const SALES_PARTNER_COMMERCIAL_SURFACE_BASE = "/app/sales-partner" as const;

export type SalesPartnerCommercialSurfaceId =
  | "overview"
  | "onboarding"
  | "branding"
  | "products"
  | "sellers"
  | "customers"
  | "links"
  | "commissions"
  | "materials"
  | "messages"
  | "academy"
  | "email_templates";

export type SalesPartnerCommercialSurface = {
  id: SalesPartnerCommercialSurfaceId;
  href: string;
  /** Core is source of truth; UI is thin. */
  coreOwned: true;
  adminFacing: boolean;
  sellerFacing: boolean;
};

export const SALES_PARTNER_COMMERCIAL_SURFACES: readonly SalesPartnerCommercialSurface[] = [
  {
    id: "overview",
    href: SALES_PARTNER_COMMERCIAL_SURFACE_BASE,
    coreOwned: true,
    adminFacing: true,
    sellerFacing: true,
  },
  {
    id: "onboarding",
    href: SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
    coreOwned: true,
    adminFacing: true,
    sellerFacing: false,
  },
  {
    id: "branding",
    href: SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
    coreOwned: true,
    adminFacing: true,
    sellerFacing: false,
  },
  {
    id: "products",
    href: SALES_PARTNER_PRODUCT_ADMIN_ROUTE,
    coreOwned: true,
    adminFacing: true,
    sellerFacing: true,
  },
  {
    id: "sellers",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sellers`,
    coreOwned: true,
    adminFacing: true,
    sellerFacing: false,
  },
  {
    id: "customers",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/customers`,
    coreOwned: true,
    adminFacing: true,
    sellerFacing: true,
  },
  {
    id: "links",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/links`,
    coreOwned: true,
    adminFacing: true,
    sellerFacing: true,
  },
  {
    id: "commissions",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/commissions`,
    coreOwned: true,
    adminFacing: true,
    sellerFacing: true,
  },
  {
    id: "materials",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/materials`,
    coreOwned: true,
    adminFacing: true,
    sellerFacing: true,
  },
  {
    id: "messages",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/messages`,
    coreOwned: true,
    adminFacing: true,
    sellerFacing: true,
  },
  {
    id: "academy",
    href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/academy`,
    coreOwned: true,
    adminFacing: true,
    sellerFacing: true,
  },
  {
    id: "email_templates",
    href: SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE,
    coreOwned: true,
    adminFacing: true,
    sellerFacing: false,
  },
] as const;

export function listAdminCommercialSurfaces(): SalesPartnerCommercialSurface[] {
  return SALES_PARTNER_COMMERCIAL_SURFACES.filter((s) => s.adminFacing);
}
