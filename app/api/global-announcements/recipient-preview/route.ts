import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { callCspRpc } from "@/lib/certified-sales-partner";
import {
  BROADCAST_RECIPIENT_GROUPS,
  type BroadcastRecipientGroup,
} from "@/lib/global-announcements/broadcast-recipient-groups";
import { buildAnnouncementRecipientPreview } from "@/lib/global-announcements/recipient-preview";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Preview unique recipient count for a mapped broadcast group.
 * Returns uniqueCount null when Core cannot prove a complete set.
 * Never emails. Never mass-sends. Never returns addresses.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const raw = new URL(request.url).searchParams.get("group") ?? "sellers";
    const group = (BROADCAST_RECIPIENT_GROUPS as readonly string[]).includes(raw)
      ? (raw as BroadcastRecipientGroup)
      : null;
    if (!group) {
      return NextResponse.json(
        { found: false, error: "invalid_group", uniqueCount: null, massSend: false },
        { status: 400, headers: NO_STORE },
      );
    }

    if (group === "app_customers" || group === "both") {
      const preview = buildAnnouncementRecipientPreview({
        group,
        available: true,
        recipients: [],
      });
      return NextResponse.json(
        {
          found: true,
          ...preview,
          uniqueCount: null,
          note: "app_customer_count_unproven",
        },
        { headers: NO_STORE },
      );
    }

    const result = await callCspRpc(supabase, "csp_get_platform_overview", {});
    if (!result.ready) {
      return NextResponse.json(
        {
          found: false,
          uniqueCount: null,
          massSend: false,
          emailDeliveryAllowed: false,
          error: "preview_unavailable",
        },
        { status: 503, headers: NO_STORE },
      );
    }
    const data = (result.data ?? {}) as { partners?: unknown };
    const partners = Array.isArray(data.partners) ? data.partners : [];
    const recipients = partners
      .map((row) => {
        if (!row || typeof row !== "object") return { id: null as string | null };
        const rec = row as { id?: unknown };
        return { id: typeof rec.id === "string" ? rec.id : null };
      })
      .filter((row) => row.id);
    const preview = buildAnnouncementRecipientPreview({
      group: "sellers",
      available: true,
      recipients,
    });
    return NextResponse.json({ found: true, ...preview }, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { found: false, uniqueCount: null, massSend: false, error: "preview_failed" },
      { status: 500, headers: NO_STORE },
    );
  }
}
