import { NextResponse } from "next/server";
import { parseEconomyInvoices } from "@/lib/partners-portal/economy-engine";
import { requirePartnersPortalApiAccess } from "@/lib/partners-portal/server-access";

export async function GET() {
  try {
    const gate = await requirePartnersPortalApiAccess();
    if (!gate.ok) return gate.response;
    const { data, error } = await gate.access.supabase.rpc("list_growth_partner_economy_invoices");
    if (error) return NextResponse.json({ error: "economy_invoices_unavailable" }, { status: 503 });
    return NextResponse.json({ invoices: parseEconomyInvoices(data) });
  } catch {
    return NextResponse.json({ error: "economy_invoices_failed" }, { status: 500 });
  }
}
