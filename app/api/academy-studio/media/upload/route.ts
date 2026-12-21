import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  ACADEMY_STUDIO_MEDIA_BUCKET,
  ACADEMY_STUDIO_MEDIA_MAX_BYTES,
  academyStudioMediaAbsoluteUrl,
  academyStudioMediaExtension,
  academyStudioMediaObjectPath,
  validateAcademyStudioMediaBytes,
} from "@/lib/academy-studio/studio-media";
import { callerCanWriteAcademyStudioCourse } from "@/lib/academy-studio/studio-media-access";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const MAX_REQUEST_BYTES = ACADEMY_STUDIO_MEDIA_MAX_BYTES + 64 * 1024;

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return fail("Unauthorized", 401);

    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
      return fail("too_large", 413);
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return fail("invalid_request", 400);
    }

    const surface = typeof form.get("surface") === "string" ? String(form.get("surface")).trim() : "platform";
    const courseId = typeof form.get("course_id") === "string" ? String(form.get("course_id")).trim() : "";
    const file = form.get("file");
    if (!courseId) return fail("course_id_required", 400);
    if (!(file instanceof File)) return fail("invalid_request", 400);
    if (!(await callerCanWriteAcademyStudioCourse(supabase, surface, courseId))) {
      return fail("Forbidden", 403);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const validation = validateAcademyStudioMediaBytes(bytes, file.type || "");
    if (!validation.ok) {
      return fail(validation.code, validation.code === "too_large" ? 413 : 400);
    }
    const ext = academyStudioMediaExtension(validation.mime);
    if (!ext) return fail("unsupported_type", 400);

    const objectPath = academyStudioMediaObjectPath(courseId, randomUUID(), ext);
    let admin;
    try {
      admin = createServiceRoleClient();
    } catch {
      return fail("upload_unavailable", 503);
    }

    const uploaded = await admin.storage.from(ACADEMY_STUDIO_MEDIA_BUCKET).upload(objectPath, bytes, {
      contentType: validation.mime,
      upsert: false,
    });
    if (uploaded.error) {
      const message = uploaded.error.message.toLowerCase();
      if (message.includes("bucket") || message.includes("not found") || message.includes("not exist")) {
        return fail("upload_unavailable", 503);
      }
      return fail("upload_failed", 400);
    }

    const origin = new URL(request.url).origin;
    return NextResponse.json(
      {
        ok: true,
        object: objectPath,
        image_url: academyStudioMediaAbsoluteUrl(origin, objectPath),
      },
      { headers: NO_STORE },
    );
  } catch {
    return fail("upload_unavailable", 503);
  }
}
