import {
  retrieveStripeHostedInvoiceById,
  selectStripeInvoiceDocumentUrl,
} from "@/lib/app-commerce/stripe-hosted-invoices";
import { collectKnownStripeInvoiceIdsFromPaymentEvents } from "@/lib/platform-portal/saas-invoices-read";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

type RouteContext = {
  params: Promise<{ invoiceId: string }>;
};

/**
 * Platform-admin Stripe document access for SaaS invoices known in Core.
 * Refreshes provider URL server-side — no arbitrary invoice-id browsing.
 */
export async function GET(request: Request, context: RouteContext) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  const profile = await getPlatformProfile(supabase);
  if (!profile) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
  }

  const { invoiceId: rawId } = await context.params;
  const invoiceId = typeof rawId === "string" ? rawId.trim() : "";
  if (!invoiceId.startsWith("in_")) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  }

  const url = new URL(request.url);
  const kindRaw = (url.searchParams.get("kind") ?? "pdf").trim().toLowerCase();
  const kind =
    kindRaw === "hosted" || kindRaw === "receipt" || kindRaw === "invoice" || kindRaw === "pdf"
      ? kindRaw
      : null;
  if (!kind) {
    return NextResponse.json({ error: "invalid_kind" }, { status: 400, headers: NO_STORE });
  }

  try {
    const admin = createServiceRoleClient();
    const { data: events } = await admin
      .from("payment_events")
      .select("provider_event_id, status, event_type, customer_id, raw_payload")
      .eq("provider", "stripe")
      .order("created_at", { ascending: false })
      .limit(500);

    const known = collectKnownStripeInvoiceIdsFromPaymentEvents(events ?? []);
    if (!known.some((row) => row.invoiceId === invoiceId)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
    }

    const fresh = await retrieveStripeHostedInvoiceById({ invoiceId });
    if (!fresh?.id) {
      return NextResponse.json({ error: "document_unavailable" }, { status: 404, headers: NO_STORE });
    }

    const target = selectStripeInvoiceDocumentUrl({ invoice: fresh, kind });

    if (!target) {
      return NextResponse.json({ error: "document_unavailable" }, { status: 404, headers: NO_STORE });
    }

    return NextResponse.redirect(target, { status: 302, headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "document_unavailable" }, { status: 502, headers: NO_STORE });
  }
}
