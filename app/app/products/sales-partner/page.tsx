import { redirect } from "next/navigation";
import { SALES_PARTNER_COMMERCIAL_SALES_ROUTE } from "@/lib/sales-partner-commercial-product/constants";

export default function SalesPartnerCommercialProductAliasPage() {
  redirect(SALES_PARTNER_COMMERCIAL_SALES_ROUTE);
}
