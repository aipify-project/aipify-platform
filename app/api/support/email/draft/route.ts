import { NextResponse } from "next/server";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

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
      customer_name?: string;
      variables?: Record<string, string>;
      language?: string;
    };

    const requestedRaw = typeof body.language === "string" ? body.language.trim() : "";
    const language =
      matchCustomerActiveLocale(requestedRaw) ||
      matchCustomerActiveLocale(await getLocale());
    if (!language) {
      return NextResponse.json({ error: "missing_locale_copy" }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("draft_support_email_response", {
      p_subject: body.subject ?? "",
      p_body: body.body ?? "",
      p_customer_name: body.customer_name ?? "",
      p_variables: body.variables ?? {},
      p_language: language,
    });

    if (error) return NextResponse.json({ error: "support_draft_failed" }, { status: 400 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "support_draft_failed" }, { status: 500 });
  }
}
