/**
 * SERVER-ONLY: load locked pass-rule snapshots for the authenticated seller.
 * Scoped to the caller. Does not invent a historical rule from the current catalog.
 */
import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  academyPassRequirementFromLockedRule,
  type AcademyPassRequirementSnapshot,
} from "./pass-requirement";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function loadCallerCertificatePassRequirements(input: {
  authUserId: string;
  partnerId: string;
  productKeys: readonly string[];
}): Promise<Record<string, AcademyPassRequirementSnapshot>> {
  const authUserId = input.authUserId.trim();
  const partnerId = input.partnerId.trim();
  const wanted = new Set(
    input.productKeys.map((key) => key.trim().toLowerCase()).filter(Boolean),
  );
  const out: Record<string, AcademyPassRequirementSnapshot> = {};
  if (!UUID_RE.test(authUserId) || wanted.size === 0) return out;

  try {
    const admin = createServiceRoleClient();
    let query = admin
      .from("csp_academy_active_exam_sessions")
      .select(
        "product_key, partner_id, auth_user_id, mode, submitted_at, locked_pass_score, locked_exam_question_count",
      )
      .eq("mode", "certification")
      .not("submitted_at", "is", null)
      .order("submitted_at", { ascending: false });
    query = UUID_RE.test(partnerId)
      ? query.or(`auth_user_id.eq.${authUserId},partner_id.eq.${partnerId}`)
      : query.eq("auth_user_id", authUserId);
    const { data, error } = await query;
    if (error || !Array.isArray(data)) return out;

    for (const row of data) {
      const productKey = typeof row.product_key === "string" ? row.product_key.trim().toLowerCase() : "";
      if (!productKey || !wanted.has(productKey) || out[productKey]) continue;
      const rowPartner = typeof row.partner_id === "string" ? row.partner_id : "";
      const rowAuth = typeof row.auth_user_id === "string" ? row.auth_user_id : "";
      if (rowAuth !== authUserId && (!partnerId || rowPartner !== partnerId)) continue;
      const snapshot = academyPassRequirementFromLockedRule({
        lockedPassScore: row.locked_pass_score,
        lockedExamQuestionCount: row.locked_exam_question_count,
      });
      if (snapshot) out[productKey] = snapshot;
    }
  } catch {
    return out;
  }
  return out;
}
