import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import type { EmailStudioDraft } from "@/lib/email-studio/types";
import { previewEmailStudioDraft } from "@/lib/email-studio/preview";
import {
  createEmailStudioFullPreviewSession,
  readEmailStudioFullPreviewSession,
} from "@/lib/email-studio/preview-session";
import type { SalesPartnerWhiteLabelBranding } from "@/lib/sales-partner-commercial-product/white-label";

const NO_STORE = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

async function requireAccess() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 }),
    };
  }
  const access = await requireReadyAppPortalContext(supabase);
  if (!access.ok) return access;
  const permission = await requireOrganizationViewPermission(
    supabase,
    "settings.view",
    "settings.manage",
  );
  if (!permission.ok) return permission;
  const organizationId = access.context.organization_id;
  if (!organizationId) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "organization_context_required" }, { status: 409 }),
    };
  }
  return { ok: true as const, organizationId };
}

/** POST — create short-lived full preview token for unsaved or saved draft. */
export async function POST(request: Request) {
  const access = await requireAccess();
  if (!access.ok) return access.response;

  const body = (await request.json().catch(() => null)) as {
    draft?: EmailStudioDraft;
    branding?: SalesPartnerWhiteLabelBranding | null;
    companyFallback?: string;
    programFallback?: string;
  } | null;
  if (!body?.draft?.templateKey) {
    return NextResponse.json({ ok: false, reason: "invalid_input" }, { status: 400 });
  }

  const rendered = previewEmailStudioDraft({
    draft: body.draft,
    branding: body.branding ?? null,
    companyFallback: body.companyFallback,
    programFallback: body.programFallback,
  });
  if (!rendered.ok) {
    return NextResponse.json({ ok: false, reason: rendered.reason }, { status: 400 });
  }

  const session = createEmailStudioFullPreviewSession({
    organizationId: access.organizationId,
    draft: body.draft,
    branding: body.branding ?? null,
  });

  return NextResponse.json(
    {
      ok: true,
      token: session.token,
      expiresAt: new Date(session.expiresAt).toISOString(),
      ttlMs: session.ttlMs,
      path: `/api/app/sales-partner/email-studio/full-preview?token=${encodeURIComponent(session.token)}`,
      sendActivated: false,
    },
    { headers: NO_STORE },
  );
}

/** GET — render authorized full-page HTML preview (no send). */
export async function GET(request: Request) {
  const access = await requireAccess();
  if (!access.ok) return access.response;

  const token = new URL(request.url).searchParams.get("token")?.trim() ?? "";
  if (!token) {
    return NextResponse.json({ ok: false, reason: "invalid_input" }, { status: 400, headers: NO_STORE });
  }

  const session = readEmailStudioFullPreviewSession({
    token,
    organizationId: access.organizationId,
  });
  if (!session) {
    return NextResponse.json({ ok: false, reason: "expired_or_forbidden" }, { status: 404, headers: NO_STORE });
  }

  const rendered = previewEmailStudioDraft({
    draft: session.draft,
    branding: session.branding,
  });
  if (!rendered.ok) {
    return NextResponse.json({ ok: false, reason: rendered.reason }, { status: 400, headers: NO_STORE });
  }

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><meta name="robots" content="noindex,nofollow"/><title>${escapeAttr(rendered.subject)}</title></head><body style="margin:0;background:#F7F6F3;">${rendered.html.replace(/^<!DOCTYPE html><html><body[^>]*>/i, "").replace(/<\/body><\/html>$/i, "")}<p style="text-align:center;font:12px system-ui;color:#64748b;padding:16px;">Email Studio full preview · illustrative data · no send</p></body></html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      ...NO_STORE,
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}
