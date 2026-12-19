import { NextResponse } from "next/server";
import { normalizeEstablishmentCountry } from "@/lib/app/company-guidance/countries";
import { loadCompanyGuidanceState } from "@/lib/app/company-guidance/load";
import { ESTABLISHMENT_COUNTRY_METADATA_KEY } from "@/lib/app/company-guidance/metadata";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });
}

export async function GET() {
  const state = await loadCompanyGuidanceState();
  if (!state) return fail("unauthorized", 401);
  return NextResponse.json({ ok: true, ...state }, { headers: NO_STORE });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", 401);

  let body: { country?: unknown };
  try {
    body = (await request.json()) as { country?: unknown };
  } catch {
    return fail("invalid_request", 400);
  }

  const country = normalizeEstablishmentCountry(body.country);
  if (!country) return fail("invalid_country", 400);

  const { error } = await supabase.auth.updateUser({
    data: {
      ...(user.user_metadata ?? {}),
      [ESTABLISHMENT_COUNTRY_METADATA_KEY]: country,
    },
  });
  if (error) return fail("save_failed", 500);

  const state = await loadCompanyGuidanceState();
  if (!state || state.establishmentCountry !== country) {
    return fail("save_unverified", 500);
  }
  return NextResponse.json({ ok: true, ...state }, { headers: NO_STORE });
}
