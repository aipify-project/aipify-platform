import { redirect } from "next/navigation";
import {
  canonicalCustomerStoreHref,
  type LegacyStoreSearchParams,
} from "@/lib/product-catalog/canonical-store-redirect";

export const dynamic = "force-dynamic";

/** Legacy APP software catalogue — customer store lives at /app/explore. */
export default async function SoftwareCatalogPage({
  searchParams,
}: {
  searchParams?: Promise<LegacyStoreSearchParams>;
}) {
  const params = (await searchParams) ?? {};
  redirect(canonicalCustomerStoreHref({ searchParams: params }));
}
