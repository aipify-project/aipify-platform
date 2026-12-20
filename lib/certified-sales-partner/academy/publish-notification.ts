import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

function isMissingRpc(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes("could not find the function") ||
    (m.includes("function") && m.includes("does not exist")) ||
    m.includes("pgrst202") ||
    m.includes("42883")
  );
}

export async function notifyAcademyCoursePublished(
  supabase: SupabaseClient,
  input: {
    courseId: string;
    courseTitle: string;
    issuerKind: "platform" | "company";
    issuerName?: string | null;
    actionHref: string;
    locale?: string;
  },
): Promise<{ ok: true; recipientCount?: number } | { ok: false; pending: boolean }> {
  const fanout = await supabase.rpc("notify_academy_course_published", {
    p_course_id: input.courseId,
    p_course_title: input.courseTitle,
    p_issuer_kind: input.issuerKind,
    p_action_href: input.actionHref,
  });
  // Core derives issuer, title, href, and recipient scope from the stored course.
  // Client fields remain only for signature compatibility.
  if (!fanout.error) {
    const row = (fanout.data ?? {}) as { ok?: boolean; recipient_count?: number };
    if (row.ok === true) {
      return { ok: true, recipientCount: row.recipient_count };
    }
    return { ok: false, pending: false };
  }
  if (isMissingRpc(fanout.error.message ?? "")) {
    return { ok: false, pending: true };
  }
  return { ok: false, pending: false };
}
