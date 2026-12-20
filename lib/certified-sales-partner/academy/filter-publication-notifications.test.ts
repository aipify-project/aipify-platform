import assert from "node:assert/strict";
import test from "node:test";
import { filterAcademyPublicationNotifications } from "./filter-publication-notifications";

test("academy publication notifications stay hidden unless the learner catalog contains the course", async () => {
  const supabase = {
    rpc: async () => ({
      data: { courses: [{ id: "course-allowed" }] },
      error: null,
    }),
  };
  const filtered = (await filterAcademyPublicationNotifications(supabase as never, {
    notifications: [
      { event_type: "other", metadata: {} },
      { event_type: "academy_course_published", metadata: { course_id: "course-allowed" } },
      { event_type: "academy_course_published", metadata: { course_id: "course-hidden" } },
    ],
    unread_count: 3,
    counts: { unread: 3, all: 3, archived: 0 },
  })) as {
    notifications: Array<{ event_type?: string }>;
    unread_count: number;
    counts: { unread: number; all: number };
  };

  assert.equal(filtered.notifications.length, 2);
  assert.equal(filtered.unread_count, 2);
  assert.equal(filtered.counts.unread, 2);
  assert.equal(filtered.counts.all, 2);
});

test("academy publication notifications fail closed when the learner catalog is unavailable", async () => {
  const supabase = {
    rpc: async () => ({ data: null, error: { message: "missing" } }),
  };
  const filtered = (await filterAcademyPublicationNotifications(supabase as never, {
    notifications: [
      { event_type: "academy_course_published", metadata: { course_id: "course-hidden" } },
    ],
    unread_count: 1,
  })) as { notifications: unknown[]; unread_count: number };

  assert.equal(filtered.notifications.length, 0);
  assert.equal(filtered.unread_count, 0);
});
