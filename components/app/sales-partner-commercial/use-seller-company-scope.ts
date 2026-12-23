"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  SELLER_COMPANY_SCOPE_QUERY,
  resolveSellerCompanyScope,
} from "@/lib/sales-partner-commercial-product/seller-company-scope";
import type { SellerAuthorizedCompany } from "@/lib/sales-partner-commercial-product/seller-company-nav";
import { isMerchantSellerCompanyScope } from "./SellerCompanyScopeBar";

export function useSellerCompanyScope(companies: readonly SellerAuthorizedCompany[]) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const companyId = resolveSellerCompanyScope(
    searchParams.get(SELLER_COMPANY_SCOPE_QUERY),
    companies,
  );

  function setCompanyId(next: string) {
    const resolved = resolveSellerCompanyScope(next, companies);
    const params = new URLSearchParams(searchParams.toString());
    params.set(SELLER_COMPANY_SCOPE_QUERY, resolved);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return {
    companyId,
    setCompanyId,
    merchantScope: isMerchantSellerCompanyScope(companyId),
  };
}
