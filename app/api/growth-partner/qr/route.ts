import QRCode from "qrcode";
import { NextResponse } from "next/server";
import { growthPartnerSalesRightsGranted } from "@/lib/growth-partner-operations-center/certification-gate";
import { resolveGrowthPartnerSignupUser } from "@/lib/growth-partner-signup/resolve-signup-user";
import { createClient } from "@/lib/supabase/server";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const user = await resolveGrowthPartnerSignupUser(supabase);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const access = await supabase.rpc("_gp456_access");
    const accessRow = asRecord(access.data);
    if (
      accessRow.found === true &&
      !growthPartnerSalesRightsGranted(
        typeof accessRow.partner_status === "string" ? accessRow.partner_status : null,
        typeof accessRow.certification_status === "string" ? accessRow.certification_status : null,
      )
    ) {
      return NextResponse.json({ error: "Certification required" }, { status: 403 });
    }

    const urlParam = new URL(request.url).searchParams.get("url");
    const { data, error } = await supabase.rpc("get_growth_partner_marketing_attribution_center");
    if (error) return NextResponse.json({ error: "unavailable" }, { status: 400 });

    const targetUrl = urlParam ?? (typeof data?.partner_url === "string" ? data.partner_url : null);
    if (!targetUrl) return NextResponse.json({ error: "Partner URL not available" }, { status: 400 });

    const png = await QRCode.toBuffer(targetUrl, { type: "png", margin: 2, width: 512 });
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to generate QR code" }, { status: 500 });
  }
}
