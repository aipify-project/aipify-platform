import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { mapGrowthPartnerPathToSellerPanel } from "@/lib/growth-partner-signup/canonical-seller-destination";

/**
 * Legacy Growth Partner Operations Center is no longer a user-facing experience.
 * Compatible deep links continue on the canonical APP seller panel.
 */
export default async function GrowthPartnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  void children;
  const headerStore = await headers();
  const pathname = headerStore.get("x-pathname") ?? "/app/growth-partner";
  const search = headerStore.get("x-search") ?? "";
  redirect(mapGrowthPartnerPathToSellerPanel(pathname, search));
}
