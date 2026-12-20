import { NextResponse } from "next/server";
import {
  isAllowedDocumentFileType,
  performDocumentManagementAction,
  sanitizeDocumentFileName,
} from "@/lib/document-knowledge";
import { createClient } from "@/lib/supabase/server";

function sanitizeCreatePayload(payload: Record<string, unknown>): Record<string, unknown> {
  const next = { ...payload };
  if (typeof next.file_type === "string" && !isAllowedDocumentFileType(next.file_type)) {
    throw new Error("unsupported_file_type");
  }
  if (typeof next.file_name === "string") {
    next.file_name = sanitizeDocumentFileName(next.file_name);
  }
  if (typeof next.description === "string") {
    next.description = next.description.slice(0, 1000);
  }
  if (typeof next.file_url === "string" && next.file_url.trim()) {
    const url = next.file_url.trim();
    if (!(url.startsWith("/") && !url.startsWith("//")) && !url.startsWith("https://")) {
      throw new Error("unsupported_file_url");
    }
  }
  return next;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json()) as { action_type?: string; payload?: Record<string, unknown> };
    const actionType = body.action_type ?? "";
    const payload =
      actionType === "create_document"
        ? sanitizeCreatePayload(body.payload ?? {})
        : (body.payload ?? {});
    const data = await performDocumentManagementAction(supabase, actionType, payload);
    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Document action failed";
    if (message === "unsupported_file_type" || message === "unsupported_file_url") {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
