import { NextResponse } from "next/server";
import {
  ACADEMY_STUDIO_MEDIA_BUCKET,
  academyStudioMediaCourseId,
  parseAcademyStudioMediaObject,
} from "@/lib/academy-studio/studio-media";
import { callerCanReadAcademyStudioCourse } from "@/lib/academy-studio/studio-media-access";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

const NO_STORE = { "Cache-Control": "private, no-store" } as const;

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });

    const objectPath = parseAcademyStudioMediaObject(new URL(request.url).searchParams.get("object"));
    if (!objectPath) {
      return NextResponse.json({ error: "invalid_object" }, { status: 400, headers: NO_STORE });
    }
    const courseId = academyStudioMediaCourseId(objectPath);
    if (!courseId || !(await callerCanReadAcademyStudioCourse(supabase, courseId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
    }

    let admin;
    try {
      admin = createServiceRoleClient();
    } catch {
      return NextResponse.json({ error: "media_unavailable" }, { status: 503, headers: NO_STORE });
    }

    const signed = await admin.storage.from(ACADEMY_STUDIO_MEDIA_BUCKET).createSignedUrl(objectPath, 60);
    if (signed.error || !signed.data?.signedUrl) {
      return NextResponse.json({ error: "media_unavailable" }, { status: 503, headers: NO_STORE });
    }
    return NextResponse.redirect(signed.data.signedUrl, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "media_unavailable" }, { status: 503, headers: NO_STORE });
  }
}
