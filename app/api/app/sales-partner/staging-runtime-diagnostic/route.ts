import { NextResponse } from "next/server";

const STAGING_REF = "auedugihkduoaikfusqe";
const PRODUCTION_REF = "qbcqoixhrvhnuwphefvw";
const NO_STORE = { "Cache-Control": "no-store" } as const;

function classifyUrl(url: string | undefined): "staging" | "production" | "other" | "missing" {
  const value = (url ?? "").trim();
  if (!value) return "missing";
  if (value.includes(STAGING_REF) && !value.includes(PRODUCTION_REF)) return "staging";
  if (value.includes(PRODUCTION_REF)) return "production";
  return "other";
}

/**
 * Staging-only boolean diagnostic for service-role presence.
 * Never returns secret values, JWT material, or Production credentials.
 */
export async function GET() {
  const coreEnv = (process.env.AIPIFY_CORE_ENV ?? "").toLowerCase();
  if (coreEnv !== "staging") {
    return NextResponse.json(
      { ok: false, reason: "staging_only" },
      { status: 404, headers: NO_STORE },
    );
  }

  const urlClass = classifyUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceRoleConfigured = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  const anonConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());
  const merchantGates = process.env.AIPIFY_STAGING_MERCHANT_GATES === "1";

  return NextResponse.json(
    {
      ok: true,
      coreEnv: "staging",
      supabaseUrlClass: urlClass,
      serviceRoleConfigured,
      anonConfigured,
      merchantGatesMaster: merchantGates,
      productionCredentialSuspected: urlClass === "production",
      clientBundleSafe: true,
      note:
        "Boolean presence only. Vercel sensitive env values are not readable via Management API decrypt.",
    },
    { headers: NO_STORE },
  );
}
