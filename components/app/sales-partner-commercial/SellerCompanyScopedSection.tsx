"use client";

import type { ReactNode } from "react";
import type { SellerAuthorizedCompany } from "@/lib/sales-partner-commercial-product/seller-company-nav";
import { SellerCompanyScopeBar, type SellerCompanyScopeLabels } from "./SellerCompanyScopeBar";
import { useSellerCompanyScope } from "./use-seller-company-scope";

export function SellerCompanyScopedSection({
  companies,
  labels,
  merchantUnavailable,
  allCompaniesNote,
  children,
}: {
  companies: SellerAuthorizedCompany[];
  labels: SellerCompanyScopeLabels;
  merchantUnavailable: string;
  allCompaniesNote: string;
  children: ReactNode;
}) {
  const { companyId, setCompanyId, merchantScope } = useSellerCompanyScope(companies);
  const hasMerchants = companies.some((company) => company.companyId && company.companyId !== "aipify");

  return (
    <div className="space-y-4">
      <SellerCompanyScopeBar
        companies={companies}
        value={companyId}
        onChange={setCompanyId}
        labels={labels}
      />
      {merchantScope ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{merchantUnavailable}</p>
      ) : (
        <>
          {hasMerchants && companyId === "all" ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{allCompaniesNote}</p>
          ) : null}
          {children}
        </>
      )}
    </div>
  );
}
