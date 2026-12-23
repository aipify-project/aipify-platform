"use client";

/**
 * Shared seller company/program scope control.
 * Display scope only — never an implicit create, publish, email, or signature scope.
 */

import {
  CspCampaignProductCombobox,
  type CspCampaignComboboxOption,
} from "@/components/partners-portal/CspCampaignProductCombobox";
import {
  SELLER_COMPANY_NAV_AIPIFY_ID,
  type SellerAuthorizedCompany,
} from "@/lib/sales-partner-commercial-product/seller-company-nav";
import {
  sellerCompanyInitials,
  sellerCompanyProgramHint,
  sellerHasMerchantCompanies,
} from "@/lib/sales-partner-commercial-product/seller-company-scope";

export type SellerCompanyScopeLabels = {
  companyLabel: string;
  companyAll: string;
  companyAipify: string;
  oneCompany: string;
  search: string;
  noMatch: string;
};

function CompanyMark({
  name,
  logoUrl,
}: {
  name: string;
  logoUrl: string | null;
}) {
  if (logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- authorized Core logo URL
      <img src={logoUrl} alt="" className="h-5 w-5 rounded object-cover" />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#F0EAFE] text-[10px] font-semibold text-[#7C3AED]"
    >
      {sellerCompanyInitials(name)}
    </span>
  );
}

export function sellerCompanyScopeOptions(input: {
  companies: SellerAuthorizedCompany[];
  labels: SellerCompanyScopeLabels;
}): CspCampaignComboboxOption[] {
  const options: CspCampaignComboboxOption[] = [
    { id: "all", label: input.labels.companyAll },
    {
      id: SELLER_COMPANY_NAV_AIPIFY_ID,
      label: input.labels.companyAipify,
      icon: <CompanyMark name={input.labels.companyAipify} logoUrl={null} />,
    },
  ];
  for (const company of input.companies) {
    if (!company.companyId || company.companyId === SELLER_COMPANY_NAV_AIPIFY_ID) continue;
    options.push({
      id: company.companyId,
      label: company.displayName,
      hint: sellerCompanyProgramHint(company, input.companies),
      icon: <CompanyMark name={company.displayName} logoUrl={company.logoUrl} />,
    });
  }
  return options;
}

export function SellerCompanyScopeBar({
  companies,
  value,
  onChange,
  labels,
}: {
  companies: SellerAuthorizedCompany[];
  value: string;
  onChange: (id: string) => void;
  labels: SellerCompanyScopeLabels;
}) {
  if (!sellerHasMerchantCompanies(companies)) {
    return (
      <p className="text-sm text-[color:var(--aipify-text-secondary)]">
        {labels.oneCompany}: {labels.companyAipify}
      </p>
    );
  }
  return (
    <div className="max-w-md">
      <CspCampaignProductCombobox
        value={value}
        options={sellerCompanyScopeOptions({ companies, labels })}
        onChange={onChange}
        label={labels.companyLabel}
        placeholder={labels.companyAll}
        searchLabel={labels.search}
        noMatchLabel={labels.noMatch}
        listLabel={labels.companyLabel}
      />
    </div>
  );
}

export function isMerchantSellerCompanyScope(companyId: string): boolean {
  return companyId !== "all" && companyId !== SELLER_COMPANY_NAV_AIPIFY_ID;
}
