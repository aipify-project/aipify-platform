import { redirect } from "next/navigation";
import { SELLER_PANEL_ROUTE } from "@/lib/growth-partner-signup/canonical-seller-destination";

export default function GrowthPartnerOperationsPage() {
  redirect(SELLER_PANEL_ROUTE);
}
