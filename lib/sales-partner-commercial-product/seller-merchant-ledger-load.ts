/**
 * Company-seller commission and settlement rows for authorized memberships.
 * Seller-only accounts cannot use owner ledger RPCs that require APP organization.
 * Membership is proven via list_seller_authorized_companies and seller_user_id = auth user.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { readSellerAuthorizedCompaniesPayload } from "./seller-authorized-companies-load";

export type SellerMerchantLedgerEvent = {
  id: string;
  currency: string | null;
  netEligibleMinor: number | null;
  commissionMinor: number | null;
  status: string | null;
  eventKind: string | null;
  occurredAt: string | null;
};

export type SellerMerchantSettlementRow = {
  id: string;
  currency: string | null;
  amountMinor: number | null;
  status: string | null;
  createdAt: string | null;
};

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export async function loadSellerMerchantLedgerForPanel(input: {
  supabase: SupabaseClient;
}): Promise<
  | {
      ok: true;
      events: SellerMerchantLedgerEvent[];
      settlements: SellerMerchantSettlementRow[];
    }
  | { ok: false; reason: "unavailable" | "no_authorized_company" | "unauthorized" }
> {
  const user = await getAuthenticatedUserFromSession(input.supabase);
  if (!user) return { ok: false, reason: "unauthorized" };

  const { data: companiesPayload, error: companiesError } = await input.supabase.rpc(
    "list_seller_authorized_companies",
  );
  if (companiesError) return { ok: false, reason: "unavailable" };
  const companiesRead = readSellerAuthorizedCompaniesPayload(companiesPayload);
  if (!companiesRead.ok) {
    return {
      ok: false,
      reason: companiesRead.reason === "unauthorized" ? "unauthorized" : "unavailable",
    };
  }
  const companies = companiesRead.companies;
  if (companies.length === 0) return { ok: false, reason: "no_authorized_company" };
  const companyIds = new Set(companies.map((company) => company.companyId));

  let admin;
  try {
    admin = createServiceRoleClient();
  } catch {
    return { ok: false, reason: "unavailable" };
  }

  const { data: memberships, error: membershipError } = await admin
    .from("sales_partner_program_memberships")
    .select("id, program_id, seller_user_id, role, status")
    .eq("seller_user_id", user.id)
    .eq("role", "seller")
    .eq("status", "active");
  if (membershipError || !Array.isArray(memberships)) {
    return { ok: false, reason: "unavailable" };
  }

  const programIds = [
    ...new Set(
      memberships
        .map((row) => asString((row as { program_id?: unknown }).program_id))
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  if (programIds.length === 0) {
    return { ok: true, events: [], settlements: [] };
  }

  const { data: programs, error: programError } = await admin
    .from("sales_partner_programs")
    .select("id, owner_tenant_id, kind")
    .in("id", programIds)
    .eq("kind", "tenant_commercial");
  if (programError || !Array.isArray(programs)) {
    return { ok: false, reason: "unavailable" };
  }

  const allowedProgramIds = new Set(
    programs
      .filter((row) => {
        const owner = asString((row as { owner_tenant_id?: unknown }).owner_tenant_id);
        return owner != null && companyIds.has(owner);
      })
      .map((row) => asString((row as { id?: unknown }).id))
      .filter((id): id is string => Boolean(id)),
  );
  const membershipIds = memberships
    .filter((row) => {
      const programId = asString((row as { program_id?: unknown }).program_id);
      return programId != null && allowedProgramIds.has(programId);
    })
    .map((row) => asString((row as { id?: unknown }).id))
    .filter((id): id is string => Boolean(id));

  if (membershipIds.length === 0) {
    return { ok: true, events: [], settlements: [] };
  }

  const [{ data: events, error: eventsError }, { data: settlements, error: settlementsError }] =
    await Promise.all([
      admin
        .from("sales_partner_merchant_conversion_events")
        .select(
          "id, currency, net_eligible_minor, commission_minor, status, event_kind, occurred_at, seller_membership_id",
        )
        .in("seller_membership_id", membershipIds)
        .order("occurred_at", { ascending: false })
        .limit(100),
      admin
        .from("sales_partner_merchant_settlements")
        .select("id, currency, amount_minor, status, created_at, seller_membership_id")
        .in("seller_membership_id", membershipIds)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

  if (eventsError || settlementsError || !Array.isArray(events) || !Array.isArray(settlements)) {
    return { ok: false, reason: "unavailable" };
  }

  return {
    ok: true,
    events: events.map((row) => ({
      id: asString((row as { id?: unknown }).id) ?? "",
      currency: asString((row as { currency?: unknown }).currency),
      netEligibleMinor: asNumber((row as { net_eligible_minor?: unknown }).net_eligible_minor),
      commissionMinor: asNumber((row as { commission_minor?: unknown }).commission_minor),
      status: asString((row as { status?: unknown }).status),
      eventKind: asString((row as { event_kind?: unknown }).event_kind),
      occurredAt: asString((row as { occurred_at?: unknown }).occurred_at),
    })).filter((row) => row.id),
    settlements: settlements.map((row) => ({
      id: asString((row as { id?: unknown }).id) ?? "",
      currency: asString((row as { currency?: unknown }).currency),
      amountMinor: asNumber((row as { amount_minor?: unknown }).amount_minor),
      status: asString((row as { status?: unknown }).status),
      createdAt: asString((row as { created_at?: unknown }).created_at),
    })).filter((row) => row.id),
  };
}
