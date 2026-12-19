import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  proxySellerApplyDraftToMarketing,
  shouldProxySellerApplyDraftToMarketing,
} from "@/lib/growth-partner-signup/application-draft-proxy";
import {
  createSellerApplyDraftRef,
  deleteSellerApplyDraft,
  loadSellerApplyDraft,
  parseSellerApplyDraftRef,
  saveSellerApplyDraft,
  sellerApplyDraftClearCookieOptions,
  sellerApplyDraftCookieOptions,
  GP_SELLER_APPLY_DRAFT_REF_COOKIE,
} from "@/lib/growth-partner-signup/application-draft-store";
import { consumeSharedRateLimit } from "@/lib/public-forms/shared-rate-limit";
import { resolveGrowthPartnerSignupUser } from "@/lib/growth-partner-signup/resolve-signup-user";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function clientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown"
  );
}

function hostOf(request: Request): string | null {
  return request.headers.get("x-forwarded-host") ?? request.headers.get("host");
}

async function proxyIfNeeded(request: Request): Promise<NextResponse | null> {
  if (!shouldProxySellerApplyDraftToMarketing(hostOf(request))) return null;
  try {
    const proxied = await proxySellerApplyDraftToMarketing(request);
    const response = new NextResponse(proxied.body, {
      status: proxied.status,
      headers: {
        "content-type": proxied.contentType,
        "cache-control": "no-store",
      },
    });
    for (const cookie of proxied.setCookie) {
      response.headers.append("set-cookie", cookie);
    }
    return response;
  } catch {
    return NextResponse.json({ ok: false, error: "unavailable" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const proxied = await proxyIfNeeded(request);
  if (proxied) return proxied;

  const limited = await consumeSharedRateLimit({
    key: `gp-apply-draft:${clientIp(request)}`,
    limit: 20,
    windowSeconds: 15 * 60,
  });
  if (!limited.ok && !("unavailable" in limited && limited.unavailable)) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const created = createSellerApplyDraftRef();
  if (!created) {
    return NextResponse.json({ ok: false, error: "unavailable" }, { status: 503 });
  }

  const supabase = await createClient();
  const user = await resolveGrowthPartnerSignupUser(supabase);

  try {
    const saved = await saveSellerApplyDraft({
      id: created.id,
      payload: body,
      boundUserId: user?.id ?? null,
    });
    if (!saved) {
      return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ ok: false, error: "unavailable" }, { status: 503 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(
    GP_SELLER_APPLY_DRAFT_REF_COOKIE,
    created.cookieValue,
    sellerApplyDraftCookieOptions(hostOf(request)),
  );
  return response;
}

export async function GET(request: Request) {
  const proxied = await proxyIfNeeded(request);
  if (proxied) return proxied;

  const cookieStore = await cookies();
  const parsed = parseSellerApplyDraftRef(cookieStore.get(GP_SELLER_APPLY_DRAFT_REF_COOKIE)?.value);
  if (!parsed) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  const supabase = await createClient();
  const user = await resolveGrowthPartnerSignupUser(supabase);

  try {
    const draft = await loadSellerApplyDraft({ id: parsed.id, userId: user?.id ?? null });
    if (!draft) return NextResponse.json({ ok: false }, { status: 404 });
    return NextResponse.json({ ok: true, draft });
  } catch {
    return NextResponse.json({ ok: false, error: "unavailable" }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  const proxied = await proxyIfNeeded(request);
  if (proxied) return proxied;

  const cookieStore = await cookies();
  const parsed = parseSellerApplyDraftRef(cookieStore.get(GP_SELLER_APPLY_DRAFT_REF_COOKIE)?.value);
  if (parsed) {
    try {
      await deleteSellerApplyDraft(parsed.id);
    } catch {
      /* fail closed on cookie clear even if store delete fails */
    }
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(
    GP_SELLER_APPLY_DRAFT_REF_COOKIE,
    "",
    sellerApplyDraftClearCookieOptions(hostOf(request)),
  );
  return response;
}
