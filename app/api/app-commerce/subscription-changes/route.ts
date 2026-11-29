import { getCommerceSubscriptionChangePolicy } from "@/lib/app-commerce/subscription-change-policy";
import { executeSalesPartnerSubscriptionOps } from "@/lib/app-commerce/subscription-ops";
import type { SalesPartnerLicenseLevelKey } from "@/lib/app-commerce/subscription-lifecycle";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const LEVELS: readonly SalesPartnerLicenseLevelKey[] = [
  "starter",
  "business",
  "professional",
  "enterprise",
  "custom",
];

function asLevel(value: unknown): SalesPartnerLicenseLevelKey | null {
  return typeof value === "string" && (LEVELS as readonly string[]).includes(value)
    ? (value as SalesPartnerLicenseLevelKey)
    : null;
}

/**
 * Self-serve plan changes: authenticated decisions are computed;
 * Stripe/Core mutations stay fail-closed until owner YES.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  const action = body.action;
  if (action !== "upgrade" && action !== "downgrade" && action !== "cancel") {
    const policy = getCommerceSubscriptionChangePolicy();
    return NextResponse.json(
      {
        ok: false,
        ...policy,
        message: "Provide action=upgrade|downgrade|cancel with from/to levels.",
      },
      { status: 400 },
    );
  }

  const from = asLevel(body.from);
  if (!from) {
    return NextResponse.json(
      { ok: false, reason: "from_level_required", message: "from license level is required." },
      { status: 400 },
    );
  }

  const to = asLevel(body.to) ?? undefined;
  const activeSellerCount =
    typeof body.activeSellerCount === "number" && Number.isInteger(body.activeSellerCount)
      ? Math.max(0, body.activeSellerCount)
      : 0;

  const result = executeSalesPartnerSubscriptionOps({
    action,
    from,
    to,
    activeSellerCount,
    ownerYesOverCapacity: body.ownerYesOverCapacity === true,
  });

  if (!result.ok) {
    return NextResponse.json(result, { status: 403 });
  }

  // Decision ready but not mutated — 200 with mutated:false (honest, not fake success save).
  return NextResponse.json(result, { status: 200 });
}

export async function GET() {
  return NextResponse.json({
    ...getCommerceSubscriptionChangePolicy(),
    salesPartnerOps: {
      decisionsAvailable: true,
      mutationsActivated: false,
      actions: ["upgrade", "downgrade", "cancel"],
    },
  });
}
