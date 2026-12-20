import assert from "node:assert/strict";
import test from "node:test";
import { emptyBookingPresentation } from "./booking-presentation";
import { looksLikeCalendarAsk, looksLikeGalleryAsk } from "./interactive-ask-attachment";
import {
  parseKompisStructuredComponents,
  sanitizeKompisComponentHref,
  sanitizeKompisThumbnailUrl,
} from "./structured-components";
import { kompisPanelClassForSize } from "./presentation";

test("calendar and gallery intents stay explicit", () => {
  assert.equal(looksLikeCalendarAsk("Hvilke møter har jeg?", "/app"), true);
  assert.equal(looksLikeCalendarAsk("Hva koster Kompis?", "/app/kompis-bedrift/meetings"), true);
  assert.equal(looksLikeCalendarAsk("Hva koster Kompis?", "/app"), false);
  assert.equal(looksLikeGalleryAsk("Vis bildene"), true);
});

test("structured components reject unsafe hrefs and thumbnails", () => {
  assert.equal(sanitizeKompisComponentHref("https://evil.example"), null);
  assert.equal(sanitizeKompisComponentHref("/app/kompis-bedrift/meetings"), "/app/kompis-bedrift/meetings");
  assert.equal(sanitizeKompisThumbnailUrl("javascript:alert(1)"), null);
  assert.equal(
    sanitizeKompisThumbnailUrl("https://i.ytimg.com/vi/abc/hqdefault.jpg"),
    "https://i.ytimg.com/vi/abc/hqdefault.jpg",
  );
  const parsed = parseKompisStructuredComponents([
    {
      type: "calendar",
      title: "Meetings",
      state: "ready",
      timezone: "UTC",
      href: "/app/kompis-bedrift/meetings",
      events: [
        {
          id: "m1",
          title: "Standup",
          startsAt: "2026-12-21T08:00:00.000Z",
          durationMinutes: 30,
          status: "scheduled",
          href: "https://evil.example",
        },
      ],
    },
  ]);
  assert.equal(parsed[0]?.type, "calendar");
  if (parsed[0]?.type === "calendar") {
    assert.equal(parsed[0].events[0]?.href, null);
  }
});

test("booking presentation cannot confirm from Kompis", () => {
  const booking = emptyBookingPresentation("Europe/Oslo");
  assert.equal(booking.canConfirm, false);
  assert.equal(booking.slots.length, 0);
});

test("expanded and fullscreen panels stay wider than compact", () => {
  assert.match(kompisPanelClassForSize("compact"), /450px/);
  assert.match(kompisPanelClassForSize("expanded"), /1280px/);
  assert.match(kompisPanelClassForSize("fullscreen"), /inset-/);
});
