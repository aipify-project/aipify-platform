import { notFound, redirect } from "next/navigation";
import { isValidAppProductKeyParam } from "@/lib/product-catalog/app-customer-journey";
import {
  canonicalCustomerStoreHref,
  type LegacyStoreSearchParams,
} from "@/lib/product-catalog/canonical-store-redirect";

export const dynamic = "force-dynamic";

type PageParams = { productKey?: string };

/** Legacy product detail — canonical details live on /app/explore?product=. */
export default async function AppSoftwareProductDetailPage({
  params,
  searchParams,
}: {
  params?: Promise<PageParams>;
  searchParams?: Promise<LegacyStoreSearchParams>;
}) {
  const resolved = await (params ?? Promise.resolve({} as PageParams));
  const rawKey = typeof resolved.productKey === "string" ? resolved.productKey : "";
  if (!isValidAppProductKeyParam(rawKey)) notFound();
  const query = (await searchParams) ?? {};
  redirect(
    canonicalCustomerStoreHref({
      productKey: rawKey,
      searchParams: query,
    }),
  );
}
