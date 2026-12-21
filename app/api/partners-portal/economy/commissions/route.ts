import { NextResponse } from "next/server";
import { parseEconomyCommissions } from "@/lib/partners-portal/economy-engine";
import { requirePartnersPortalApiAccess } from "@/lib/partners-portal/server-access";

export async function GET() {
  try {
    const gate = await requirePartnersPortalApiAccess();
    if (!gate.ok) return gate.response;
    const { data, error } = await gate.access.supabase.rpc("list_growth_partner_economy_commissions");
    if (error) return NextResponse.json({ error: "economy_commissions_unavailable" }, { status: 503 });
    return NextResponse.json({ commissions: parseEconomyCommissions(data) });
  } catch {
    return NextResponse.json({ error: "economy_commissions_failed" }, { status: 500 });
  }
}
