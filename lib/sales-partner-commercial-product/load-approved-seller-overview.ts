import "server-only";

import { callCspRpc } from "@/lib/certified-sales-partner/core-rpc";
import {
  parsePartnerOverview,
  uniqueCspOverviewCurrency,
} from "@/lib/certified-sales-partner/partner-overview";
import {
  createCspListClient,
  countCspPartnerUniqueCustomers,
  loadCspPartnerLeads,
  resolveCspPartnerScope,
} from "@/lib/certified-sales-partner/partner-scoped-read";
import { buildWorkspacePartnerSummary } from "@/lib/app-workspace-dashboard/partner-summary";
import { paidCommissionFromEconomyPayload } from "@/lib/sales-partner-commercial-product/paid-commission-from-sales";
import { createClient } from "@/lib/supabase/server";
import type { PublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";

export type ApprovedSellerOverviewKpis = {
  potentialCustomers: number | null;
  customers: number | null;
  registeredSales: number | null;
  pendingCommission: number | null;
  earnedCommission: number | null;
  paidCommission: number | null;
  currency: string | null;
};

export type ApprovedSellerOverviewModel = {
  kpis: ApprovedSellerOverviewKpis;
  partnerStatus: string | null;
  certificationStatus: string | null;
};

function emptyKpis(): ApprovedSellerOverviewKpis {
  return {
    potentialCustomers: null,
    customers: null,
    registeredSales: null,
    pendingCommission: null,
    earnedCommission: null,
    paidCommission: null,
    currency: null,
  };
}

export async function loadApprovedSellerOverview(input: {
  authUserId: string;
  profile: PublicSellerCanonicalProfile;
}): Promise<ApprovedSellerOverviewModel> {
  const kpis = emptyKpis();
  const supabase = await createClient();

  try {
    const [overview, economy] = await Promise.all([
      callCspRpc(supabase, "csp_get_partner_overview").then(
        (result) => (result.ready ? result.data : null),
        () => null,
      ),
      supabase.rpc("csp_list_qualified_sales").then(
        (result) => result,
        () => ({ data: null, error: { message: "sales_unavailable" } }),
      ),
    ]);
    const partner = buildWorkspacePartnerSummary({
      authorized: true,
      overviewPayload: overview,
      economyPayload: economy.data,
      economyError: economy.error?.message ?? null,
    });
    if (partner.availability === "authorized") {
      kpis.registeredSales = partner.kpis.registeredSales;
      kpis.pendingCommission = partner.kpis.pendingCommission;
      kpis.earnedCommission = partner.kpis.earnedCommission;
      kpis.paidCommission = paidCommissionFromEconomyPayload(economy.data);
      kpis.currency = partner.kpis.currency;
    }
    const parsed = parsePartnerOverview(overview);
    if (!kpis.currency) {
      kpis.currency = uniqueCspOverviewCurrency(parsed.products);
    }
    const scope = await resolveCspPartnerScope(input.authUserId);
    const partnerId = scope.ok ? scope.partnerId : parsed.partnerId;
    if (partnerId) {
      try {
        const client = createCspListClient();
        const [leads, customers] = await Promise.all([
          loadCspPartnerLeads(client, partnerId),
          countCspPartnerUniqueCustomers(client, partnerId),
        ]);
        kpis.potentialCustomers = leads.length;
        kpis.customers = customers;
      } catch {
        kpis.potentialCustomers = null;
        kpis.customers = null;
      }
    }
  } catch {
    return {
      kpis: emptyKpis(),
      partnerStatus: input.profile.partnerStatus,
      certificationStatus: input.profile.certificationStatus,
    };
  }

  return {
    kpis,
    partnerStatus: input.profile.partnerStatus,
    certificationStatus: input.profile.certificationStatus,
  };
}
