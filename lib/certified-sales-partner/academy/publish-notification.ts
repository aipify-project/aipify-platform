import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

function noticeCopy(
  locale: string,
  issuerKind: "platform" | "company",
  issuerName: string | null | undefined,
  courseTitle: string,
) {
  const company = issuerKind === "company" && issuerName;
  const table: Record<string, { platformTitle: string; platformBody: string; companyTitle: string; companyBody: string; cta: string }> = {
    no: {
      platformTitle: "Nytt kurs i Aipify Academy",
      platformBody: `Vi har lagt til et nytt kurs: ${courseTitle}. Lær noe nytt når det passer deg.`,
      companyTitle: `Nytt kurs fra ${issuerName}`,
      companyBody: `${issuerName} har publisert ${courseTitle}. Du finner det i Academy.`,
      cta: "Åpne kurs",
    },
    sv: {
      platformTitle: "Ny kurs i Aipify Academy",
      platformBody: `Vi har lagt till en ny kurs: ${courseTitle}. Lär dig något nytt när det passar dig.`,
      companyTitle: `Ny kurs från ${issuerName}`,
      companyBody: `${issuerName} har publicerat ${courseTitle}. Du hittar den i Academy.`,
      cta: "Öppna kurs",
    },
    da: {
      platformTitle: "Nyt kursus i Aipify Academy",
      platformBody: `Vi har tilføjet et nyt kursus: ${courseTitle}. Lær noget nyt, når det passer dig.`,
      companyTitle: `Nyt kursus fra ${issuerName}`,
      companyBody: `${issuerName} har udgivet ${courseTitle}. Du finder det i Academy.`,
      cta: "Åbn kursus",
    },
    pl: {
      platformTitle: "Nowy kurs w Aipify Academy",
      platformBody: `Dodaliśmy nowy kurs: ${courseTitle}. Ucz się wtedy, gdy Ci pasuje.`,
      companyTitle: `Nowy kurs od ${issuerName}`,
      companyBody: `${issuerName} opublikowała ${courseTitle}. Znajdziesz go w Academy.`,
      cta: "Otwórz kurs",
    },
    uk: {
      platformTitle: "Новий курс в Aipify Academy",
      platformBody: `Ми додали новий курс: ${courseTitle}. Навчайтеся тоді, коли вам зручно.`,
      companyTitle: `Новий курс від ${issuerName}`,
      companyBody: `${issuerName} опублікувала ${courseTitle}. Ви знайдете його в Academy.`,
      cta: "Відкрити курс",
    },
    es: {
      platformTitle: "Nuevo curso en Aipify Academy",
      platformBody: `Hemos añadido un nuevo curso: ${courseTitle}. Aprende cuando te venga bien.`,
      companyTitle: `Nuevo curso de ${issuerName}`,
      companyBody: `${issuerName} ha publicado ${courseTitle}. Lo encontrarás en Academy.`,
      cta: "Abrir curso",
    },
    en: {
      platformTitle: "New course in Aipify Academy",
      platformBody: `We added a new course: ${courseTitle}. Learn something new when it suits you.`,
      companyTitle: `New course from ${issuerName}`,
      companyBody: `${issuerName} published ${courseTitle}. You will find it in Academy.`,
      cta: "Open course",
    },
  };
  const row = table[locale] ?? table.en;
  return company
    ? { title: row.companyTitle, body: row.companyBody, cta: row.cta }
    : { title: row.platformTitle, body: row.platformBody, cta: row.cta };
}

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
  if (!isMissingRpc(fanout.error.message ?? "")) {
    return { ok: false, pending: false };
  }

  if (input.issuerKind === "platform") {
    return { ok: false, pending: true };
  }

  const tenant = await supabase.rpc("_presence_tenant_for_auth");
  if (tenant.error || typeof tenant.data !== "string") {
    return { ok: false, pending: true };
  }

  const locale = (input.locale ?? "en").slice(0, 2);
  const copy = noticeCopy(locale, input.issuerKind, input.issuerName, input.courseTitle);

  const recorded = await supabase.rpc("record_presence_notification", {
    p_tenant_id: tenant.data,
    p_event_type: "academy_course_published",
    p_level: "informational",
    p_title: copy.title,
    p_body: copy.body,
    p_channels: ["in_app"],
    p_actions: [{ label: copy.cta, href: input.actionHref }],
    p_action_href: input.actionHref,
    p_metadata: {
      course_id: input.courseId,
      issuer_kind: input.issuerKind,
      idempotency_key: `academy_course_published:${input.issuerKind}:${input.courseId}`,
    },
  });
  if (recorded.error) return { ok: false, pending: true };
  return { ok: true };
}
