import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  parsePlatformFinanceInvoiceRegisterPayload,
  unavailableInvoiceRegisterPayload,
} from "@/lib/platform-portal/finance-metrics-contract";

function isMissingRpc(error: { message?: string; code?: string } | null): boolean {
  const message = (error?.message ?? "").toLowerCase();
  return (
    message.includes("could not find the function") ||
    message.includes("does not exist") ||
    error?.code === "PGRST202" ||
    error?.code === "42883"
  );
}

/**
 * Authoritative Finance invoice register read.
 * Definition: finance_invoice_register_v1_20261205
 * verifiedCashOnly=true excludes manual Lifetime placeholders from cash results.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const verifiedCashOnly = searchParams.get("verifiedCashOnly") !== "false";
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("get_platform_finance_invoice_register", {
    p_verified_cash_only: verifiedCashOnly,
  });

  if (error) {
    if (isMissingRpc(error)) {
      return NextResponse.json(
        unavailableInvoiceRegisterPayload("invoice_register_feed_not_wired", verifiedCashOnly),
      );
    }
    return NextResponse.json(
      unavailableInvoiceRegisterPayload("invoice_register_read_failed", verifiedCashOnly),
      { status: 500 },
    );
  }

  return NextResponse.json(parsePlatformFinanceInvoiceRegisterPayload(data));
}
