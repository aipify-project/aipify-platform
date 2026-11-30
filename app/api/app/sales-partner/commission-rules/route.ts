import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import {
  defaultMerchantCommissionRuleDraft,
  MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED,
  validateMerchantCommissionRuleDraft,
} from "@/lib/sales-partner-commercial-product/commission-rules";
import {
  majorToMinor,
  percentToBasisPoints,
} from "@/lib/sales-partner-commercial-product/merchant-writer-core";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    return NextResponse.json({
      rule: defaultMerchantCommissionRuleDraft(),
      persisted: false,
      writesActivated: MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load commission rules";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.manage",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ saved: false, error: "invalid_body" }, { status: 400 });
    }

    const validated = validateMerchantCommissionRuleDraft({
      mode: body.mode === "percent" ? "percent" : "fixed",
      fixedAmountMajor:
        typeof body.fixedAmountMajor === "number" ? body.fixedAmountMajor : null,
      currency: typeof body.currency === "string" ? body.currency : null,
      percentOfEligible:
        typeof body.percentOfEligible === "number" ? body.percentOfEligible : null,
      approvalDelayDays:
        typeof body.approvalDelayDays === "number" ? body.approvalDelayDays : null,
      exampleOrderNetMajor:
        typeof body.exampleOrderNetMajor === "number" ? body.exampleOrderNetMajor : 1000,
    });

    if (!validated.ok) {
      return NextResponse.json(
        { saved: false, issues: validated.issues, error: "validation_failed" },
        { status: 400 },
      );
    }

    if (!MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED) {
      return NextResponse.json({
        saved: false,
        persisted: false,
        writesActivated: false,
        notice: "commission_rule_writer_not_activated",
        rule: validated.value,
      });
    }

    const { data, error } = await supabase.rpc("upsert_sales_partner_merchant_commission_rule", {
      p_program_key: "tenant_commercial",
      p_mode: validated.value.mode,
      p_fixed_amount_minor:
        validated.value.mode === "fixed" && validated.value.fixedAmountMajor != null
          ? majorToMinor(validated.value.fixedAmountMajor)
          : null,
      p_currency: validated.value.currency,
      p_percent_basis_points:
        validated.value.mode === "percent" && validated.value.percentOfEligible != null
          ? percentToBasisPoints(validated.value.percentOfEligible)
          : null,
      p_approval_delay_days: validated.value.approvalDelayDays,
      p_idempotency_key:
        typeof body.idempotencyKey === "string" ? body.idempotencyKey : crypto.randomUUID(),
    });

    if (error) {
      console.error("[sales-partner/commission-rules PATCH rpc]", error.message);
      return NextResponse.json({
        saved: false,
        persisted: false,
        writesActivated: true,
        notice: "commission_rule_core_writer_pending",
        error: error.message,
      });
    }

    const payload = data as {
      ok?: boolean;
      persisted?: boolean;
      reason?: string;
      rule?: Record<string, unknown>;
    } | null;

    if (!payload?.ok || !payload.persisted) {
      return NextResponse.json({
        saved: false,
        persisted: false,
        writesActivated: true,
        notice: payload?.reason ?? "commission_rule_core_rejected",
        rule: validated.value,
      });
    }

    return NextResponse.json({
      saved: true,
      persisted: true,
      writesActivated: true,
      rule: validated.value,
      core: payload.rule,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save commission rules";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state, saved: false, persisted: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
