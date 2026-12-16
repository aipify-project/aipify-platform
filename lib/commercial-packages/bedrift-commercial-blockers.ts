/**
 * Honest commercial / operational blockers for Kompis Bedrift dashboard.
 * Never invents Stripe readiness or email delivery — reads fail-closed gates.
 * Feature owner: CUSTOMER APP (Agent 5). Payment/email activation = Agent 1 / Agent 3.
 */

import { TEAM_INVITE_DELIVERY_CONNECTED } from "@/lib/app-portal/team/invite-transport";
import { COMMERCIAL_RUNTIME_MASTER } from "@/lib/commercial-billing-sales/runtime";

export type BedriftCommercialBlockerId =
  | "checkout_closed"
  | "invite_email_off"
  | "license_not_active";

export type BedriftCommercialBlocker = {
  readonly id: BedriftCommercialBlockerId;
  /** portalStructure hub key under hubs.bedrift.* */
  readonly titleKey: string;
  readonly bodyKey: string;
};

/**
 * Returns blockers the owner should see so APP never implies false commercial readiness.
 */
export function resolveBedriftCommercialBlockers(input: {
  bedriftAccess: "licensed" | "not_licensed" | "unknown";
}): BedriftCommercialBlocker[] {
  const out: BedriftCommercialBlocker[] = [];

  if (!COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed) {
    out.push({
      id: "checkout_closed",
      titleKey: "blockerCheckoutTitle",
      bodyKey: "blockerCheckoutBody",
    });
  }

  if (!TEAM_INVITE_DELIVERY_CONNECTED) {
    out.push({
      id: "invite_email_off",
      titleKey: "blockerInviteTitle",
      bodyKey: "blockerInviteBody",
    });
  }

  if (input.bedriftAccess === "not_licensed") {
    out.push({
      id: "license_not_active",
      titleKey: "blockerLicenseTitle",
      bodyKey: "blockerLicenseBody",
    });
  }

  return out;
}

export function formatBedriftCapacityNote(input: {
  capacity:
    | {
        kind: "available";
        employeesActive: number | null;
        employeesCapacity: number | null;
      }
    | { kind: "unavailable" };
  labels: {
    unavailable: string;
    unknown: string;
    line: string;
    activeOnly: string;
  };
}): string {
  if (input.capacity.kind === "unavailable") return input.labels.unavailable;
  const active = input.capacity.employeesActive;
  const seats = input.capacity.employeesCapacity;
  if (active == null && seats == null) return input.labels.unknown;
  if (typeof active === "number" && seats == null) {
    return input.labels.activeOnly.replace("{active}", String(active));
  }
  if (active == null && typeof seats === "number") {
    // Active count unverified — do not invent 0 or show a numeric dash.
    return input.labels.unknown;
  }
  return input.labels.line
    .replace("{active}", String(active))
    .replace("{capacity}", String(seats));
}
