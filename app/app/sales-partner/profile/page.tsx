import { redirect } from "next/navigation";

/**
 * Seller-specific profile is retired as a duplicate identity surface.
 * Canonical APP profile owns person + payout (tab=payout).
 * Preserve deep-link compatibility for commissions CTAs and bookmarks.
 */
export default async function SalesPartnerProfileRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const tab = typeof params.tab === "string" ? params.tab.trim().toLowerCase() : "";
  if (tab === "payout" || tab === "utbetaling" || tab === "bank") {
    redirect("/app/profile?tab=payout");
  }
  redirect("/app/profile");
}
