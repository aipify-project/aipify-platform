import { redirect } from "next/navigation";
import { SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE } from "@/lib/sales-partner-commercial-product/constants";

export default function SalesPartnerEmailTemplatesAliasPage() {
  redirect(SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE);
}
