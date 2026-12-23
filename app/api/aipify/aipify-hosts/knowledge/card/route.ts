import { NextResponse } from "next/server";
import { getAipifyHostsKnowledgeCard } from "@/lib/core/aipify-hosts-knowledge";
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

    const data = await getAipifyHostsKnowledgeCard(supabase);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "read_failed", error_code: "read_failed" }, { status: 500 });
  }
}
