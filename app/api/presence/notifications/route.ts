import { NextResponse } from "next/server";
import { filterAcademyPublicationNotifications } from "@/lib/certified-sales-partner/academy/filter-publication-notifications";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Number(searchParams.get("limit") ?? "20");
    const unreadOnly = searchParams.get("unread_only") === "true";

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase.rpc("list_presence_notifications", {
      p_limit: limit,
      p_unread_only: unreadOnly,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(await filterAcademyPublicationNotifications(supabase, data));
  } catch {
    return NextResponse.json(
      { error: "Failed to load notifications" },
      { status: 500 }
    );
  }
}
