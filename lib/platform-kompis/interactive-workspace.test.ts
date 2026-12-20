import assert from "node:assert/strict";
import test from "node:test";
import { emptyBookingPresentation } from "./booking-presentation";
import {
  attachInteractiveKompisAsk,
  looksLikeCalendarAsk,
  looksLikeGalleryAsk,
} from "./interactive-ask-attachment";
import { buildPlatformKompisScope } from "./scope";
import {
  parseKompisStructuredComponents,
  sanitizeKompisComponentHref,
  sanitizeKompisThumbnailUrl,
} from "./structured-components";
import { kompisPanelClassForSize } from "./presentation";

const t = (key: string) => {
  const map: Record<string, string> = {
    "platform.platformKompis.assistant.calendarTitle": "Kalender",
    "platform.platformKompis.assistant.calendarEmpty":
      "Ingen kommende møter er tilgjengelige i den autoriserte kalenderen din.",
    "platform.platformKompis.assistant.calendarUnavailable":
      "Kalenderen kunne ikke lastes. Prøv igjen eller åpne Møter.",
    "platform.platformKompis.assistant.calendarForbidden":
      "Du har ikke tilgang til møter i dette arbeidsområdet.",
    "platform.platformKompis.assistant.calendarNoCompanyWorkspace":
      "Denne kontoen har ikke et bedriftsarbeidsområde, så møtekalenderen er utilgjengelig. Jeg finner ikke opp møter eller eksterne kalendere.",
    "platform.platformKompis.assistant.calendarAuthorizedIntro":
      "Dette er møtene i den autoriserte kalenderen din:",
    "platform.platformKompis.assistant.galleryTitle": "Bilder",
    "platform.platformKompis.assistant.galleryEmpty":
      "Ingen autoriserte bilder er tilgjengelige for dette svaret.",
    "platform.platformKompis.assistant.galleryUnavailable":
      "Autoriserte bilder er ikke tilgjengelige for dette svaret.",
    "platform.platformKompis.assistant.insufficientEvidence": "Ingen god nok evidens.",
    "platform.platformKompis.assistant.companyKnowledgeSource": "Bedriftskunnskap",
  };
  return map[key] ?? key;
};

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

test("personal calendar ask matches the unavailable typed component", async () => {
  const result = await attachInteractiveKompisAsk({
    message: "Vis kalenderen min for denne uken",
    pathname: "/app/kompis-bedrift",
    scope: buildPlatformKompisScope({
      workspace: "app",
      locale: "no",
      organizationId: null,
    }),
    t,
    answer: "Sjekk Outlook eller Google Kalender for denne uken.",
    unknown: "unknown",
    sources: [],
  });
  const calendar = result.components.find((component) => component.type === "calendar");
  assert.equal(calendar?.type, "calendar");
  if (calendar?.type === "calendar") {
    assert.equal(calendar.state, "unavailable");
    assert.equal(calendar.timezone, "Europe/Oslo");
    assert.equal(calendar.events.length, 0);
  }
  assert.match(result.answer, /bedriftsarbeidsområde/);
  assert.doesNotMatch(result.answer, /outlook|google/i);
});

test("gallery ask matches the unavailable typed component", async () => {
  const result = await attachInteractiveKompisAsk({
    message: "Vis bildene",
    pathname: "/app/kompis-bedrift",
    scope: buildPlatformKompisScope({
      workspace: "app",
      locale: "no",
      organizationId: null,
    }),
    t,
    answer: "Hvilken side vil du se bildene fra?",
    unknown: "unknown",
    sources: [],
  });
  const gallery = result.components.find((component) => component.type === "image_gallery");
  assert.equal(gallery?.type, "image_gallery");
  if (gallery?.type === "image_gallery") {
    assert.equal(gallery.state, "unavailable");
    assert.equal(gallery.items.length, 0);
  }
  assert.match(result.answer, /Autoriserte bilder er ikke tilgjengelige/);
  assert.doesNotMatch(result.answer, /hvilken side/i);
});

test("company calendar without a client stays unavailable without inventing meetings", async () => {
  const result = await attachInteractiveKompisAsk({
    message: "Vis kalenderen min for denne uken",
    pathname: "/app/kompis-bedrift",
    scope: buildPlatformKompisScope({
      workspace: "app",
      locale: "no",
      organizationId: "org-1",
      hasKompisBedriftEntitlement: true,
    }),
    t,
    answer: "Jeg fant møtene dine i Google Calendar.",
    unknown: "unknown",
    sources: [],
  });
  const calendar = result.components.find((component) => component.type === "calendar");
  assert.equal(calendar?.type, "calendar");
  if (calendar?.type === "calendar") {
    assert.equal(calendar.state, "unavailable");
  }
  assert.match(result.answer, /Kalenderen kunne ikke lastes/);
  assert.doesNotMatch(result.answer, /google/i);
});
