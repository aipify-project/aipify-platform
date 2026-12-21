import type { EmptyStateModel } from "@/components/partners-portal/sales-experience";

const NS = "customerApp.salesPartnerCommercial.approvedSeller";

export function buildAppSellerEmptyModel(
  tApp: (key: string) => string,
  key: "leads" | "customers" | "sales",
): EmptyStateModel {
  const href = key === "sales" ? "/app/sales-partner/products" : "/app/sales-partner/links";
  return {
    title: tApp(`${NS}.${key}EmptyTitle`),
    body: tApp(`${NS}.${key}EmptyBody`),
    action: { href, label: tApp(`${NS}.${key}EmptyCta`) },
  };
}
