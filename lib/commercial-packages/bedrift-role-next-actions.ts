/**
 * Role-scoped next actions for Kompis Bedrift dashboard.
 * Suggestions only — never invents license truth. Feature owner: CUSTOMER APP.
 */

import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";

export type BedriftNextAction = {
  href: string;
  titleKey: string;
  descriptionKey: string;
};

export function resolveBedriftNextActions(input: {
  userRole: string | null;
  bedriftAccess: "licensed" | "not_licensed" | "unknown";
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
    ];
  }

  const role = (input.userRole ?? "").toLowerCase();
  const isAdmin =
    role === "owner" ||
    role === "admin" ||
    role === "administrator" ||
    role === "organization_owner";

  if (isAdmin) {
    return [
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
    ];
  }

  return [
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
  ];
}
