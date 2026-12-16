/**
 * Role-scoped next actions for Kompis Bedrift dashboard.
 * Suggestions only — never invents license truth. Feature owner: CUSTOMER APP.
 */

import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { subscriptionTabHref } from "@/lib/commercial-packages/subscription-tabs";
import type { BedriftCapacityOpportunity } from "@/lib/commercial-packages/bedrift-capacity-opportunity";

export type BedriftNextAction = {
  href: string;
  titleKey: string;
  descriptionKey: string;
  /** Special client action — opens existing floating Kompis. */
  action?: "ask_kompis";
};

export function resolveBedriftNextActions(input: {
  userRole: string | null;
  bedriftAccess: "licensed" | "not_licensed" | "unknown";
  capacityOpportunity?: BedriftCapacityOpportunity | null;
}): BedriftNextAction[] {
  if (input.bedriftAccess === "not_licensed") {
    return [
      {
        href: FOUNDATION_NAV_BINDINGS.accountSubscription,
        titleKey: "bedrift.nextSubscription",
        descriptionKey: "bedrift.nextSubscriptionBody",
      },
      {
        href: FOUNDATION_NAV_BINDINGS.supportTickets,
        titleKey: "bedrift.nextSupport",
        descriptionKey: "bedrift.nextSupportBody",
      },
    ];
  }

  if (input.bedriftAccess === "unknown") {
    return [
      {
        href: FOUNDATION_NAV_BINDINGS.kompisBedriftConnection,
        titleKey: "bedrift.nextConnection",
        descriptionKey: "bedrift.nextConnectionBody",
      },
      {
        href: "#ask-kompis",
        titleKey: "bedrift.nextAskKompis",
        descriptionKey: "bedrift.nextAskKompisBody",
        action: "ask_kompis",
      },
    ];
  }

  const role = (input.userRole ?? "").toLowerCase();
  const isAdmin =
    role === "owner" ||
    role === "admin" ||
    role === "administrator" ||
    role === "organization_owner";

  const actions: BedriftNextAction[] = [];

  if (input.capacityOpportunity) {
    actions.push({
      href: input.capacityOpportunity.href,
      titleKey: "bedrift.nextExtraSeats",
      descriptionKey: "bedrift.nextExtraSeatsBody",
    });
  }

  if (isAdmin) {
    actions.push(
      {
        href: FOUNDATION_NAV_BINDINGS.kompisBedriftEmployees,
        titleKey: "bedrift.nextInviteEmployee",
        descriptionKey: "bedrift.nextInviteEmployeeBody",
      },
      {
        href: FOUNDATION_NAV_BINDINGS.kompisBedriftEmployees,
        titleKey: "bedrift.nextEmployeesAdmin",
        descriptionKey: "bedrift.nextEmployeesAdminBody",
      },
      {
        href: FOUNDATION_NAV_BINDINGS.kompisBedriftFaq,
        titleKey: "bedrift.nextKnowledgeAdmin",
        descriptionKey: "bedrift.nextKnowledgeAdminBody",
      },
      {
        href: FOUNDATION_NAV_BINDINGS.kompisBedriftDocuments,
        titleKey: "bedrift.nextDocuments",
        descriptionKey: "bedrift.nextDocumentsBody",
      },
      {
        href: FOUNDATION_NAV_BINDINGS.kompisBedriftSettings,
        titleKey: "bedrift.nextSettings",
        descriptionKey: "bedrift.nextSettingsBody",
      },
      {
        href: subscriptionTabHref("overview"),
        titleKey: "bedrift.nextSubscriptionManage",
        descriptionKey: "bedrift.nextSubscriptionManageBody",
      },
    );
  } else {
    actions.push(
      {
        href: FOUNDATION_NAV_BINDINGS.kompisBedriftFaq,
        titleKey: "bedrift.nextKnowledgeStaff",
        descriptionKey: "bedrift.nextKnowledgeStaffBody",
      },
      {
        href: FOUNDATION_NAV_BINDINGS.kompisBedriftComms,
        titleKey: "bedrift.nextComms",
        descriptionKey: "bedrift.nextCommsBody",
      },
      {
        href: FOUNDATION_NAV_BINDINGS.kompisBedriftMeetings,
        titleKey: "bedrift.nextMeetings",
        descriptionKey: "bedrift.nextMeetingsBody",
      },
    );
  }

  const askKompis: BedriftNextAction = {
    href: "#ask-kompis",
    titleKey: "bedrift.nextAskKompis",
    descriptionKey: "bedrift.nextAskKompisBody",
    action: "ask_kompis",
  };

  // Keep the dashboard focused — max six actions, always including Ask Kompis.
  const focused = actions.slice(0, 5);
  focused.push(askKompis);
  return focused;
}
