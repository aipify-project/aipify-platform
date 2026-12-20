import type { SupabaseClient } from "@supabase/supabase-js";

type PresenceNotification = {
  event_type?: string;
  metadata?: { course_id?: string } | null;
};

type PresencePayload = {
  notifications?: PresenceNotification[];
  unread_count?: number;
  counts?: { unread?: number; all?: number; archived?: number };
};

function courseIdOf(row: PresenceNotification): string | null {
  const value = row.metadata?.course_id;
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function filterAcademyPublicationNotifications(
  supabase: SupabaseClient,
  payload: unknown,
): Promise<unknown> {
  if (!payload || typeof payload !== "object") return payload;
  const data = payload as PresencePayload;
  const notifications = Array.isArray(data.notifications) ? data.notifications : [];
  if (!notifications.some((row) => row.event_type === "academy_course_published")) {
    return payload;
  }

  const catalog = await supabase.rpc("list_academy_learner_studio_courses");
  const allowed = new Set<string>();
  if (!catalog.error) {
    const courses = (catalog.data as { courses?: Array<{ id?: string }> } | null)?.courses ?? [];
    for (const course of courses) {
      if (typeof course.id === "string") allowed.add(course.id);
    }
  }

  const visible = notifications.filter((row) => {
    if (row.event_type !== "academy_course_published") return true;
    const courseId = courseIdOf(row);
    return Boolean(courseId && allowed.has(courseId));
  });
  const hidden = notifications.length - visible.length;
  return {
    ...data,
    notifications: visible,
    unread_count:
      typeof data.unread_count === "number"
        ? Math.max(0, data.unread_count - hidden)
        : data.unread_count,
    counts: data.counts
      ? {
          unread:
            typeof data.counts.unread === "number"
              ? Math.max(0, data.counts.unread - hidden)
              : data.counts.unread,
          all:
            typeof data.counts.all === "number"
              ? Math.max(0, data.counts.all - hidden)
              : data.counts.all,
          archived: data.counts.archived,
        }
      : data.counts,
  };
}
