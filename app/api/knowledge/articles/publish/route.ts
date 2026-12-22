import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const body = (await request.json()) as { article_id?: string };
    if (!body.article_id) {
      return NextResponse.json({ error: "invalid_input" }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("publish_organization_knowledge_article", {
      p_article_id: body.article_id,
    });
    if (error) return NextResponse.json({ error: "publish_failed" }, { status: 403 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "publish_failed" }, { status: 500 });
  }
}
