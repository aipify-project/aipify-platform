import { NextResponse } from "next/server";
import {
  describeAdminNotifyConfiguration,
  resolveSellerAdminNotifyRecipients,
} from "@/lib/growth-partner-signup/admin-notify-settings";
import { createClient } from "@/lib/supabase/server";

/**
 * Platform Communication Center — seller application admin notify status.
 * Read-only: never invents recipients; never returns plaintext mailboxes.
 * Configuration is managed via Platform Communication Center deploy settings
 * (CSP_ADMIN_NOTIFY_EMAILS / GP_SELLER_ADMIN_NOTIFY_EMAILS) after owner confirms
 * the authorized mailbox — never hardcoded in source.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
    }

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_platform_admin");
    if (adminError || isAdmin !== true) {
      return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    const resolution = resolveSellerAdminNotifyRecipients({ programKind: "aipify_public" });
    const described = describeAdminNotifyConfiguration(resolution);

    return NextResponse.json({
      ok: true,
      configured: described.configured,
      recipient_count: described.recipientCount,
      source: described.source,
      masked_recipients: described.maskedRecipients,
      manage_via: "/platform/communications?tab=settings",
      note:
        "Administrator notification recipients are configured through Platform Communication Center. " +
        "Confirm the authorized mailbox with the owner, then set Communication Center deploy settings. " +
        "no_recipients is not a successful administrator notification. " +
        "Customer-owned seller programs resolve recipients from the recruiting company's own settings only.",
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Request failed" }, { status: 500 });
  }
}
