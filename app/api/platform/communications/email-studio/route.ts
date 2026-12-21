/**
 * Platform Email Studio save/load/preview — platform admin only.
 * Reuses Core persistence when platform company exists; otherwise session-only.
 * Never arms outbound send.
 */

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { EmailStudioDraft } from "@/lib/email-studio/types";
import {
  diagnosePlatformEmailStudioPersistence,
  loadPlatformEmailStudioDraft,
  previewPlatformEmailStudioDraft,
  savePlatformEmailStudioDraft,
} from "@/lib/email-studio/platform-draft-store";
import { openPlatformEmailStudioSession } from "@/lib/email-studio/platform-workspace";
import { getLocale } from "@/lib/i18n/get-locale";
import { resolveEmailStudioWorkingLocale } from "@/lib/email-studio/working-locale";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

async function requirePlatformAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false as const, response: NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE }) };
  }
  const { data: isAdmin, error } = await supabase.rpc("is_platform_admin");
  if (error || !isAdmin) {
    return { ok: false as const, response: NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE }) };
  }
  return { ok: true as const, supabase, user };
}

/** GET ?diagnose=1 | ?templateKey=&locale=&preview=1 */
export async function GET(request: Request) {
  const access = await requirePlatformAdmin();
  if (!access.ok) return access.response;

  const url = new URL(request.url);
  if (url.searchParams.get("diagnose") === "1") {
    const diagnosis = await diagnosePlatformEmailStudioPersistence();
    return NextResponse.json(
      { ok: true, ...diagnosis, sendArmed: false, published: false },
      { headers: NO_STORE },
    );
  }

  const templateKey = (url.searchParams.get("templateKey") ?? "").trim();
  const locale = resolveEmailStudioWorkingLocale(
    url.searchParams.get("locale"),
    await getLocale(),
  );
  const wantPreview = url.searchParams.get("preview") === "1";
  if (!templateKey) {
    return NextResponse.json({ ok: false, reason: "invalid_input" }, { status: 400, headers: NO_STORE });
  }
  if (!locale) {
    return NextResponse.json({ ok: false, reason: "missing_locale_copy" }, { status: 400, headers: NO_STORE });
  }

  const loaded = await loadPlatformEmailStudioDraft({
    userId: access.user.id,
    templateKey,
    locale,
  });

  const session = openPlatformEmailStudioSession({ templateKey, locale });
  if ("ok" in session && session.ok === false) {
    return NextResponse.json({ ok: false, reason: session.reason }, { status: 400, headers: NO_STORE });
  }

  const working =
    loaded.draft ??
    (session as Exclude<typeof session, { ok: false }>).working;

  if (wantPreview) {
    const preview = previewPlatformEmailStudioDraft(working);
    return NextResponse.json(
      {
        ok: true,
        mode: loaded.mode,
        blocker: loaded.blocker,
        published: false,
        sendArmed: false,
        preview: {
          ok: preview.ok,
          html: preview.ok ? preview.html : null,
          plainText: preview.ok ? preview.plainText : null,
          subject: preview.ok ? preview.subject : working.subject,
          footerLocked: preview.footerLocked,
        },
      },
      { headers: NO_STORE },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      mode: loaded.mode,
      blocker: loaded.blocker,
      draft: working,
      history: loaded.history,
      published: false,
      sendArmed: false,
    },
    { headers: NO_STORE },
  );
}

/** POST { action: save|preview, draft, expectedRevision? } */
export async function POST(request: Request) {
  const access = await requirePlatformAdmin();
  if (!access.ok) return access.response;

  let body: {
    action?: string;
    draft?: EmailStudioDraft;
    expectedRevision?: string | null;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, reason: "invalid_input" }, { status: 400, headers: NO_STORE });
  }

  const action = (body.action ?? "").trim();
  const draft = body.draft;
  if (!draft || typeof draft !== "object") {
    return NextResponse.json({ ok: false, reason: "invalid_input" }, { status: 400, headers: NO_STORE });
  }

  if (action === "preview") {
    const preview = previewPlatformEmailStudioDraft(draft);
    return NextResponse.json(
      {
        ok: true,
        sendArmed: false,
        preview: {
          ok: preview.ok,
          html: preview.ok ? preview.html : null,
          plainText: preview.ok ? preview.plainText : null,
          subject: preview.ok ? preview.subject : draft.subject,
          footerLocked: preview.footerLocked,
        },
      },
      { headers: NO_STORE },
    );
  }

  if (action !== "save") {
    return NextResponse.json({ ok: false, reason: "unknown_action" }, { status: 400, headers: NO_STORE });
  }

  const locale = resolveEmailStudioWorkingLocale(draft.locale, await getLocale());
  if (!locale) {
    return NextResponse.json({ ok: false, reason: "missing_locale_copy" }, { status: 400, headers: NO_STORE });
  }

  const saved = await savePlatformEmailStudioDraft({
    userId: access.user.id,
    draft: { ...draft, locale },
    expectedRevision: body.expectedRevision,
  });
  if (!saved.ok) {
    const status =
      saved.reason === "conflict"
        ? 409
        : saved.reason === "send_unexpectedly_armed"
          ? 403
          : 400;
    return NextResponse.json(saved, { status, headers: NO_STORE });
  }

  return NextResponse.json(
    {
      ok: true,
      mode: saved.mode,
      blocker: saved.blocker,
      draft: saved.draft,
      revision: saved.revision,
      sendArmed: false,
      published: false,
    },
    { headers: NO_STORE },
  );
}
