import { redirect } from "next/navigation";
import { CUSTOMER_CATALOG_ROUTE } from "@/lib/app-portal/customer-catalog/model";

/** Legacy marketplace home — Aipify product store is /app/explore. Pack routes stay. */
export default function AppStorePage() {
  redirect(CUSTOMER_CATALOG_ROUTE);
}
