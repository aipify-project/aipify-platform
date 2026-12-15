/**
 * Fixture-only rental center until protected SQL entitlement activation.
 * RUNTIME evidence remains fixture — never claims Production activation.
 */

import type { RentalLifecycleStatus, ExternalPaymentStatus } from "@/lib/aipify-booking-rental/types";

export type RentalCenterRow = {
  id: string;
  title: string;
  summary: string;
  status?: RentalLifecycleStatus | string;
  badge?: string;
};

export type AipifyRentalCenter = {
  available: boolean;
  entitlementActive: boolean;
  tierLabel: string;
  capacityUsed: number;
  capacityMax: number;
  stats: {
    activeReservations: number;
    assets: number;
    returnDue: number;
    maintenance: number;
  };
  reservations: RentalCenterRow[];
  assets: RentalCenterRow[];
  handover: RentalCenterRow[];
  maintenance: RentalCenterRow[];
  payments: Array<RentalCenterRow & { paymentStatus: ExternalPaymentStatus }>;
  policies: RentalCenterRow[];
  reports: RentalCenterRow[];
  connect: RentalCenterRow[];
  calendarBlocks: RentalCenterRow[];
  companionInsights: Array<{
    observation: string;
    recommendation: string;
  }>;
  runtimeMode: "fixture";
};

export function buildFixtureRentalCenter(): AipifyRentalCenter {
  return {
    available: true,
    entitlementActive: false,
    tierLabel: "Solo",
    capacityUsed: 0,
    capacityMax: 5,
    stats: {
      activeReservations: 0,
      assets: 0,
      returnDue: 0,
      maintenance: 0,
    },
    reservations: [],
    assets: [],
    handover: [],
    maintenance: [],
    payments: [],
    policies: [
      {
        id: "pol-merchant",
        title: "Merchant payment status only",
        summary:
          "Aipify records external payment evidence. Aipify Stripe is for SaaS licensing only.",
        badge: "policy",
      },
      {
        id: "pol-capacity",
        title: "Object capacity",
        summary: "Licensed by active rental assets — not by listings or URLs.",
        badge: "policy",
      },
    ],
    reports: [],
    connect: [
      {
        id: "ch-page-studio",
        title: "Page Studio rental inquiry",
        summary: "Embed rental inquiry blocks when the product entitlement is active.",
        badge: "page_studio",
      },
      {
        id: "ch-kompis",
        title: "Kompis rental tools",
        summary: "Prepare reservation drafts and handover checklists — humans approve.",
        badge: "kompis",
      },
      {
        id: "ch-calendar",
        title: "Calendar busy blocks",
        summary: "Confirmed rentals project busy blocks into the Universal Calendar Layer.",
        badge: "calendar",
      },
    ],
    calendarBlocks: [],
    companionInsights: [
      {
        observation: "Aipify Rental is ready for configuration.",
        recommendation:
          "Activate the Rental product entitlement when Agent 1 catalog mapping and owner gates are complete.",
      },
    ],
    runtimeMode: "fixture",
  };
}
