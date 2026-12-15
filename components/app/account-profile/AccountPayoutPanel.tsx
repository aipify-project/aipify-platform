"use client";

import { Wallet } from "lucide-react";
import { CertifiedSalesPartnerBankPanel } from "@/components/partners-portal/CertifiedSalesPartnerBankPanel";
import type { AccountProfileLabels } from "@/lib/app/account-profile/labels";
import type { CspBankPanelLabels } from "@/lib/partners-portal/csp-section-labels";
import {
  AccountProfileFormCard,
} from "./AccountProfileFormCard";
import { ACCOUNT_PROFILE_HINT_CLASS } from "@/lib/app/account-profile/form-styles";

type Props = {
  labels: AccountProfileLabels;
  bankLabels: CspBankPanelLabels;
};

/**
 * Seller payout tab — reuses existing CSP bank profile component and Core encrypt route.
 * No automatic payouts. No bank details in Kompis context.
 */
export function AccountPayoutPanel({ labels, bankLabels }: Props) {
  return (
    <div className="space-y-4">
      <AccountProfileFormCard
        title={labels.payoutTitle}
        titleIcon={<Wallet aria-hidden className="h-4 w-4 text-[#7C3AED]" />}
      >
        <p className={ACCOUNT_PROFILE_HINT_CLASS}>{labels.payoutIntro}</p>
        <p className={`${ACCOUNT_PROFILE_HINT_CLASS} mt-2`}>{labels.payoutKompisHint}</p>
      </AccountProfileFormCard>
      <CertifiedSalesPartnerBankPanel labels={bankLabels} />
    </div>
  );
}
