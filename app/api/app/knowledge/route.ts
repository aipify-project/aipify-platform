import { NextResponse } from "next/server";
import { getKnowledgeManagementCenter, parseKnowledgeManagementCenter } from "@/lib/document-knowledge";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const data = await getKnowledgeManagementCenter(supabase);
    return NextResponse.json(parseKnowledgeManagementCenter(data) ?? { found: false });
  } catch {
    return NextResponse.json({ error: "read_failed" }, { status: 500 });
  }
}
