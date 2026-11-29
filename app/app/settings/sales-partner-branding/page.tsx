import { redirect } from "next/navigation";
import { SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE } from "@/lib/sales-partner-commercial-product/constants";

export default function SalesPartnerBrandingAliasPage() {
  redirect(SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE);
}
