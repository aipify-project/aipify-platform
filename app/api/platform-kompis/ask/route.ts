import { NextRequest, NextResponse } from "next/server";
import { askPlatformKompis } from "@/lib/platform-kompis/ask";
import { buildPlatformKompisScope, type PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";
import { getCustomerAppDictionaryForSplits, getDictionary } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";
import type { UserRole } from "@/lib/tenant/types";
import { LOCALES, type Locale } from "@/lib/i18n/config";

function asWorkspace(value: unknown): PlatformKompisWorkspace {
  switch (value) {
    case "platform":
    case "app":
    case "growth_partner":
    case "merchant_sales_partner":
    case "public":
    case "support":
      return value;
    default:
      return "platform";
  }
}

function asLocale(value: unknown): Locale {
  if (typeof value === "string" && (LOCALES as readonly string[]).includes(value)) {
    return value as Locale;
  }
  return "en";
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const workspace = asWorkspace(body.workspace);
    const locale = asLocale(body.locale);
    const pathname = typeof body.pathname === "string" ? body.pathname : "/platform";
    const message = typeof body.message === "string" ? body.message : "";

    if (workspace === "platform" || workspace === "support") {
      const profile = await getPlatformProfile(supabase);
      if (!profile) {
        return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
      }
    }

    const dict = await getDictionary(locale, ["platform"]);
    const customerAppDict = await getCustomerAppDictionaryForSplits(locale, [
      "companion",
      "companionPlatformKnowledge",
    ]);
    const t = createTranslator({ ...dict, customerApp: customerAppDict.customerApp });

    const scope = buildPlatformKompisScope({
      workspace,
      locale,
      isPlatformOperator: workspace === "platform" || workspace === "support",
      organizationId: typeof body.organizationId === "string" ? body.organizationId : null,
    });

    const result = await askPlatformKompis({
      message,
      pathname,
      scope,
      userRole: "admin" as UserRole,
      t,
      customerAppDict: customerAppDict.customerApp as Record<string, unknown>,
    });

    if (!result.ok && result.errorCode === "empty_message") {
      return NextResponse.json({ ok: false, error: "empty_message" }, { status: 400 });
    }

    return NextResponse.json({
      ok: result.ok,
      answer: result.answer,
      sources: result.sources,
      pageContext: result.pageContext,
      modelRoute: {
        tier: result.modelRoute.tier,
        profileId: result.modelRoute.profileId,
        costClass: result.modelRoute.costClass,
      },
      confidence: result.confidence,
      usedTool: result.usedTool,
      error: result.errorCode,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "failed" }, { status: 500 });
  }
}
