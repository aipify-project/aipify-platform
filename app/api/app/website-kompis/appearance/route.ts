import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveWebsiteKompisAppearanceWriterGate } from "@/lib/website-kompis-appearance/activation-gate";
import {
  readWebsiteKompisAppearanceSettings,
  writeWebsiteKompisAppearanceSettings,
} from "@/lib/website-kompis-appearance/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Appearance settings API — fail-closed until Core writer activation YES.
 * Feature owner: CUSTOMER APP. No public-chain mutation. No fake save success.
 */
export async function GET() {
  const gate = resolveWebsiteKompisAppearanceWriterGate();
  if (!gate.writerLive) {
    return NextResponse.json(
      {
        ok: false,
        code: "writer_unavailable",
        reason: gate.reason,
        bindsPublicWidgetRuntime: false,
      },
      { status: 503, headers: NO_STORE },
    );
  }

  const supabase = await createClient();
  const result = await readWebsiteKompisAppearanceSettings(supabase);
  if (result.kind === "available") {
    return NextResponse.json(
      { ok: true, settings: result.settings, bindsPublicWidgetRuntime: false },
      { headers: NO_STORE },
    );
  }
  if (result.kind === "unauthorized") {
    return NextResponse.json(
      { ok: false, code: "unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }
  return NextResponse.json(
    { ok: false, code: result.kind === "writer_unavailable" ? "writer_unavailable" : "unavailable" },
    { status: 503, headers: NO_STORE },
  );
}

export async function PATCH(request: Request) {
  const gate = resolveWebsiteKompisAppearanceWriterGate();
  if (!gate.writerLive) {
    return NextResponse.json(
      {
        ok: false,
        code: "writer_unavailable",
        reason: gate.reason,
        saved: false,
      },
      { status: 503, headers: NO_STORE },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "invalid_body", saved: false },
      { status: 400, headers: NO_STORE },
    );
  }

  const record =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  if (!record) {
    return NextResponse.json(
      { ok: false, code: "invalid_body", saved: false },
      { status: 400, headers: NO_STORE },
    );
  }

  const supabase = await createClient();
  // Product of Aipify attribution is fixed — never accept a client off-switch.
  const result = await writeWebsiteKompisAppearanceSettings(
    {
      accentToken: typeof record.accentToken === "string" ? record.accentToken : "",
      welcomeMessage:
        typeof record.welcomeMessage === "string" ? record.welcomeMessage : null,
      showBranding: true,
      idempotencyKey:
        typeof record.idempotencyKey === "string" ? record.idempotencyKey : "",
    },
    supabase,
  );

  if (!result.ok) {
    const status =
      result.reason === "validation_failed"
        ? 400
        : result.reason === "unauthorized"
          ? 401
          : 503;
    return NextResponse.json(
      { ok: false, code: result.reason, messageKey: result.messageKey, saved: false },
      { status, headers: NO_STORE },
    );
  }

  return NextResponse.json(
    { ok: true, saved: true, settings: result.settings, bindsPublicWidgetRuntime: false },
    { headers: NO_STORE },
  );
}
