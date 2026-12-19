import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const surface = new URL(request.url).searchParams.get("surface") ?? "platform";
    const { data, error } = await supabase.rpc("list_academy_studio_categories", {
      p_surface: surface,
    });
    if (error) {
      return NextResponse.json({ categories: [], unavailable: true });
    }
    const payload = asRecord(data);
    const categories = Array.isArray(payload.categories) ? payload.categories : [];
    return NextResponse.json({ categories });
  } catch {
    return NextResponse.json({ categories: [], unavailable: true });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json()) as {
      surface?: string;
      title?: string;
      description?: string;
    };
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) return NextResponse.json({ error: "title_required" }, { status: 400 });

    const { data, error } = await supabase.rpc("upsert_academy_studio_category", {
      p_surface: body.surface ?? "platform",
      p_title: title,
      p_description: typeof body.description === "string" ? body.description : "",
    });
    if (error) {
      return NextResponse.json({ error: "categories_unavailable" }, { status: 503 });
    }
    return NextResponse.json(data ?? { ok: true });
  } catch {
    return NextResponse.json({ error: "categories_unavailable" }, { status: 503 });
  }
}
