import { NextResponse } from "next/server";
import { getAipifyHostsKnowledgeDashboard } from "@/lib/core/aipify-hosts-knowledge";
import { parseAipifyHostsKnowledgeDashboard } from "@/lib/aipify/aipify-hosts-knowledge/parse";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });
    }

    const data = await getAipifyHostsKnowledgeDashboard(supabase);
    const parsed = parseAipifyHostsKnowledgeDashboard(data);
    if (!parsed) return NextResponse.json({ has_customer: false });

    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "read_failed", error_code: "read_failed" }, { status: 500 });
  }
}
