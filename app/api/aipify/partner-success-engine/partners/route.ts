import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const body = (await request.json()) as Record<string, unknown>;
    const { data, error } = await supabase.rpc("upsert_organization_partner_record", {
      p_payload: body,
    });
    if (error) return NextResponse.json({ error: "partner_save_failed" }, { status: 400 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "partner_save_failed" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const body = (await request.json()) as { partner_id?: string; status?: string };
    if (!body.partner_id || !body.status) {
      return NextResponse.json({ error: "partner_status_required" }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("update_partner_status", {
      p_partner_id: body.partner_id,
      p_status: body.status,
    });
    if (error) return NextResponse.json({ error: "partner_status_update_failed" }, { status: 400 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "partner_status_update_failed" }, { status: 500 });
  }
}
