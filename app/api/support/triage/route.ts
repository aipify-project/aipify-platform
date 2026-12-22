import { NextResponse } from "next/server";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

/** Omnichannel triage entry point — delegates to ASO triage engine. */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const body = (await request.json()) as {
      subject?: string;
      body?: string;
      channel?: string;
      customer_name?: string;
      language?: string;
    };

    const requestedRaw = typeof body.language === "string" ? body.language.trim() : "";
    const language =
      matchCustomerActiveLocale(requestedRaw) ||
      matchCustomerActiveLocale(await getLocale());
    if (!language) {
      return NextResponse.json({ error: "missing_locale_copy" }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("triage_support_case", {
      p_subject: body.subject ?? "",
      p_body: body.body ?? "",
      p_channel: body.channel ?? "email",
      p_customer_name: body.customer_name ?? null,
      p_language: language,
    });

    if (error) return NextResponse.json({ error: "support_triage_failed" }, { status: 400 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "support_triage_failed" }, { status: 500 });
  }
}
