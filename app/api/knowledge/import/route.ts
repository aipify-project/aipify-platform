import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const body = (await request.json()) as Record<string, unknown>;
    const { data, error } = await supabase.rpc("import_organization_knowledge", { p_payload: body });
    if (error) return NextResponse.json({ error: "import_failed" }, { status: 403 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "import_failed" }, { status: 500 });
  }
}
