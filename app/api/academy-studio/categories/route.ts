import { NextResponse } from "next/server";
import { isMissingAcademyRpcError } from "@/lib/aipify/academy/legacy-rpc";
import { createClient } from "@/lib/supabase/server";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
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
      if (isMissingAcademyRpcError(error.message)) {
        return NextResponse.json({ categories: [], unavailable: true });
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    const payload = asRecord(data);
    const categories = Array.isArray(payload.categories) ? payload.categories : [];
    return NextResponse.json({ categories });
  } catch {
    return NextResponse.json({ error: "Failed to load categories" }, { status: 500 });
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
      action?: string;
      category_id?: string;
      title?: string;
      description?: string;
      sort_order?: number;
    };
    const surface = body.surface ?? "platform";
    const action = asString(body.action) || "upsert";
    const categoryId = asString(body.category_id);

    if (action === "archive") {
      if (!categoryId) return NextResponse.json({ error: "category_id required" }, { status: 400 });
      const archived = await supabase.rpc("archive_academy_studio_category", {
        p_surface: surface,
        p_category_id: categoryId,
      });
      if (archived.error) {
        if (isMissingAcademyRpcError(archived.error.message)) {
          return NextResponse.json({ error: "categories_unavailable" }, { status: 503 });
        }
        return NextResponse.json({ error: archived.error.message }, { status: 400 });
      }
      return NextResponse.json(archived.data ?? { ok: true });
    }

    const title = asString(body.title);
    if (!title) return NextResponse.json({ error: "title_required" }, { status: 400 });

    if (categoryId) {
      const updated = await supabase.rpc("update_academy_studio_category", {
        p_surface: surface,
        p_category_id: categoryId,
        p_title: title,
        p_description: typeof body.description === "string" ? body.description : "",
        p_sort_order: typeof body.sort_order === "number" ? body.sort_order : null,
      });
      if (updated.error) {
        if (isMissingAcademyRpcError(updated.error.message)) {
          return NextResponse.json({ error: "categories_unavailable" }, { status: 503 });
        }
        return NextResponse.json({ error: updated.error.message }, { status: 400 });
      }
      return NextResponse.json(updated.data ?? { ok: true });
    }

    const { data, error } = await supabase.rpc("upsert_academy_studio_category", {
      p_surface: surface,
      p_title: title,
      p_description: typeof body.description === "string" ? body.description : "",
    });
    if (error) {
      if (isMissingAcademyRpcError(error.message)) {
        return NextResponse.json({ error: "categories_unavailable" }, { status: 503 });
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    const payload = asRecord(data);
    if (payload.ok === false) {
      return NextResponse.json({ error: asString(payload.error) || "category_unavailable" }, { status: 400 });
    }
    return NextResponse.json(data ?? { ok: true });
  } catch {
    return NextResponse.json({ error: "categories_unavailable" }, { status: 503 });
  }
}
