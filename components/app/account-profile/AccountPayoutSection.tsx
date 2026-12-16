"use client";

import { CertifiedSalesPartnerBankPanel } from "@/components/partners-portal/CertifiedSalesPartnerBankPanel";
import type { AccountProfileLabels } from "@/lib/app/account-profile/labels";
import type { CspBankPanelLabels } from "@/lib/partners-portal/csp-section-labels";
import { AccountProfileFormCard } from "./AccountProfileFormCard";

export function AccountPayoutSection({
  labels,
  bankLabels,
  available,
}: {
  labels: AccountProfileLabels;
  bankLabels: CspBankPanelLabels;
  available: boolean;
}) {
  if (!available) {
    return (
      <AccountProfileFormCard title={labels.payoutTitle}>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.payoutUnavailable}</p>
      </AccountProfileFormCard>
    );
  }

  return (
    <div className="space-y-4">
      <AccountProfileFormCard title={labels.payoutTitle}>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.payoutBody}</p>
      </AccountProfileFormCard>
      <CertifiedSalesPartnerBankPanel labels={bankLabels} />
    </div>
  );
}
