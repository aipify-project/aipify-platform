import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { parseCustomerDomainsOverview } from "@/lib/platform/license";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase.rpc("get_customer_domains_overview");

    if (error) {
      return NextResponse.json({ error: "read_failed" }, { status: 400 });
    }

    return NextResponse.json(parseCustomerDomainsOverview(data));
  } catch {
    return NextResponse.json({ error: "read_failed" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const domain = typeof body.domain === "string" ? body.domain.trim() : "";

    if (!domain) {
      return NextResponse.json({ error: "invalid_input" }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("add_customer_domain", {
      p_domain: domain,
    });

    if (error) {
      return NextResponse.json({ error: "action_failed" }, { status: 400 });
    }

    return NextResponse.json({ domain: data });
  } catch {
    return NextResponse.json({ error: "action_failed" }, { status: 500 });
  }
}
