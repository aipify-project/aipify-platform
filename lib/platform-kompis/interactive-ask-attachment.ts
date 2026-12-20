import type { SupabaseClient } from "@supabase/supabase-js";
import { parseMeetingList } from "@/lib/app-portal/meetings";
import {
  parseGlobalSearchResult,
  searchGlobalKnowledgeDocuments,
} from "@/lib/document-knowledge";
import { parseEmployeeAnswer } from "@/lib/employee-knowledge-engine";
import type { Translator } from "@/lib/i18n/translate";
import type { KompisCatalogProductCard } from "./load-app-catalog-for-ask";
import type { KompisKnowledgeVideoRecommendation } from "@/lib/platform-kompis-knowledge-video/recommendation";
import type { PlatformKompisScope } from "./scope";
import {
  sanitizeKompisComponentHref,
  sanitizeKompisThumbnailUrl,
  type KompisStructuredComponent,
} from "./structured-components";
import { resolveKompisTrustedTimeZone } from "./trusted-local-clock";

type InteractiveAskSource = {
  id: string;
  label: string;
  kind: string;
  href?: string;
};

const CALENDAR_INTENT =
  /(calendar|kalender|møte|møter|meeting|meetings|agenda|schedule|planlagt|upcoming)/i;
const GALLERY_INTENT =
  /(image|images|picture|pictures|photo|photos|gallery|bilde|bilder|bildene|galleri|foto)/i;
const TABLE_INTENT = /(compare|comparison|sammenlign|sammenligning|table|tabell)/i;
const MEETINGS_HREF = "/app/kompis-bedrift/meetings";
const KNOWLEDGE_HREF = "/app/kompis-bedrift/knowledge";
const DOCUMENTS_HREF = "/app/kompis-bedrift/documents";

export type InteractiveAskAttachment = {
  answer: string;
  sources: InteractiveAskSource[];
  components: KompisStructuredComponent[];
  usedCompanyKnowledge: boolean;
};

export function looksLikeCalendarAsk(message: string, pathname: string): boolean {
  return CALENDAR_INTENT.test(message) || pathname.includes("/meetings");
}

export function looksLikeGalleryAsk(message: string): boolean {
  return GALLERY_INTENT.test(message);
}

export async function attachInteractiveKompisAsk(input: {
  message: string;
  pathname: string;
  scope: PlatformKompisScope;
  supabase?: SupabaseClient;
  t: Translator;
  answer: string;
  unknown: string;
  sources: InteractiveAskSource[];
  productCards?: KompisCatalogProductCard[];
  videoRecommendations?: KompisKnowledgeVideoRecommendation[];
}): Promise<InteractiveAskAttachment> {
  let answer = input.answer;
  const sources = [...input.sources];
  const components: KompisStructuredComponent[] = [];
  let usedCompanyKnowledge = false;

  if (
    input.scope.workspace === "app" &&
    input.scope.allowBedriftInternalKnowledge &&
    input.supabase
  ) {
    const company = await loadAuthorizedCompanyKnowledge(
      input.supabase,
      input.message,
      input.t,
    );
    if (company) {
      usedCompanyKnowledge = true;
      const coreUnknown =
        !answer.trim() ||
        answer.trim() === input.unknown ||
        answer.trim() === input.t("platform.platformKompis.assistant.insufficientEvidence");
      if (coreUnknown) {
        answer = company.answer;
      } else if (!answer.includes(company.answer)) {
        answer = `${answer}\n\n${company.answer}`;
      }
      sources.push({
        id: company.sourceId,
        label: company.sourceLabel,
        kind: "employee_knowledge",
        href: KNOWLEDGE_HREF,
      });
    }
    const documents = await loadAuthorizedCompanyDocuments(input.supabase, input.message);
    if (documents.length > 0) {
      usedCompanyKnowledge = true;
      const coreUnknown =
        !answer.trim() ||
        answer.trim() === input.unknown ||
        answer.trim() === input.t("platform.platformKompis.assistant.insufficientEvidence");
      const documentAnswer = documents
        .map((doc) =>
          doc.description.trim()
            ? `${doc.title}: ${doc.description.trim()}`
            : doc.title,
        )
        .join("\n");
      if (coreUnknown && !company) {
        answer = documentAnswer;
      } else if (!answer.includes(documents[0]!.title)) {
        answer = `${answer}\n\n${documentAnswer}`;
      }
      for (const doc of documents) {
        sources.push({
          id: doc.id,
          label: doc.title,
          kind: "company_document",
          href: sanitizeKompisComponentHref(DOCUMENTS_HREF) ?? DOCUMENTS_HREF,
        });
      }
    }
  }

  if (input.scope.workspace === "app" && looksLikeCalendarAsk(input.message, input.pathname)) {
    if (!input.scope.organizationId) {
      const title = input.t("platform.platformKompis.assistant.calendarTitle");
      components.push({
        type: "calendar",
        title,
        state: "unavailable",
        timezone: resolveKompisTrustedTimeZone(input.scope.locale),
        events: [],
        href: sanitizeKompisComponentHref(MEETINGS_HREF),
      });
    } else {
      components.push(
        await loadAuthorizedCalendarComponent({
          supabase: input.supabase,
          t: input.t,
          locale: input.scope.locale,
        }),
      );
    }
  }

  const gallery = buildAuthorizedGalleryComponent({
    t: input.t,
    message: input.message,
    videos: input.videoRecommendations ?? [],
  });
  if (gallery) components.push(gallery);

  if (TABLE_INTENT.test(input.message) && (input.productCards?.length ?? 0) > 0) {
    components.push({
      type: "data_table",
      title: input.t("platform.platformKompis.assistant.tableTitle"),
      state: "ready",
      columns: [
        input.t("platform.platformKompis.assistant.tableProduct"),
        input.t("platform.platformKompis.assistant.tableStatus"),
        input.t("platform.platformKompis.assistant.tablePrice"),
      ],
      rows: (input.productCards ?? []).map((card) => [
        card.title,
        localizeProductState(card.state, card.lifetime, input.t),
        card.priceLabel ?? input.t("platform.platformKompis.assistant.productStateUnknown"),
      ]),
    });
  }

  const calendar = components.find((component) => component.type === "calendar");
  if (calendar?.type === "calendar") {
    answer = rewriteCalendarAnswer({
      answer,
      calendar,
      t: input.t,
      personalWorkspace: !input.scope.organizationId,
    });
  }
  const galleryComponent = components.find((component) => component.type === "image_gallery");
  if (galleryComponent?.type === "image_gallery") {
    answer = rewriteGalleryAnswer(answer, galleryComponent, input.t);
  }

  return { answer, sources, components, usedCompanyKnowledge };
}

function rewriteCalendarAnswer(input: {
  answer: string;
  calendar: Extract<KompisStructuredComponent, { type: "calendar" }>;
  t: Translator;
  personalWorkspace: boolean;
}): string {
  if (input.calendar.state === "forbidden") {
    return input.t("platform.platformKompis.assistant.calendarForbidden");
  }
  if (input.calendar.state === "unavailable") {
    return input.personalWorkspace
      ? input.t("platform.platformKompis.assistant.calendarNoCompanyWorkspace")
      : input.t("platform.platformKompis.assistant.calendarUnavailable");
  }
  if (input.calendar.state === "empty") {
    return input.t("platform.platformKompis.assistant.calendarEmpty");
  }
  if (/outlook|google\s*kalender|google\s*calendar|ical|ekstern kalender|external calendar/i.test(input.answer)) {
    const titles = input.calendar.events
      .slice(0, 8)
      .map((event) => event.title)
      .filter(Boolean);
    const intro = input.t("platform.platformKompis.assistant.calendarAuthorizedIntro");
    return titles.length > 0 ? `${intro}\n${titles.map((title) => `• ${title}`).join("\n")}` : intro;
  }
  return input.answer;
}

function rewriteGalleryAnswer(
  answer: string,
  gallery: Extract<KompisStructuredComponent, { type: "image_gallery" }>,
  t: Translator,
): string {
  if (gallery.state === "unavailable") {
    return t("platform.platformKompis.assistant.galleryUnavailable");
  }
  if (gallery.state === "empty") {
    return t("platform.platformKompis.assistant.galleryEmpty");
  }
  return answer;
}

async function loadAuthorizedCompanyKnowledge(
  supabase: SupabaseClient,
  question: string,
  t: Translator,
): Promise<{ answer: string; sourceId: string; sourceLabel: string } | null> {
  try {
    const { data, error } = await supabase.rpc("answer_employee_question", {
      p_question: question,
    });
    if (error) return null;
    const parsed = parseEmployeeAnswer(data);
    if (!parsed.has_customer || parsed.enabled === false) return null;
    const answer = (parsed.answer ?? "").trim();
    if (!answer) return null;
    const score = parsed.confidence_score ?? 0;
    if (score < 50) return null;
    if (/no approved knowledge found/i.test(parsed.title ?? "")) return null;
    return {
      answer,
      sourceId: parsed.source_reference?.trim() || "employee-knowledge",
      sourceLabel:
        (parsed.title ?? "").trim() ||
        t("platform.platformKompis.assistant.companyKnowledgeSource"),
    };
  } catch {
    return null;
  }
}

async function loadAuthorizedCompanyDocuments(
  supabase: SupabaseClient,
  question: string,
): Promise<Array<{ id: string; title: string; description: string }>> {
  try {
    const data = await searchGlobalKnowledgeDocuments(supabase, question);
    const parsed = parseGlobalSearchResult(data);
    if (!parsed?.found) return [];
    return parsed.documents
      .filter((doc) => doc.status === "published")
      .slice(0, 3)
      .map((doc) => ({
        id: doc.id,
        title: doc.title,
        description: (doc.description ?? "").slice(0, 280),
      }));
  } catch {
    return [];
  }
}

async function loadAuthorizedCalendarComponent(input: {
  supabase?: SupabaseClient;
  t: Translator;
  locale: string;
}): Promise<KompisStructuredComponent> {
  const title = input.t("platform.platformKompis.assistant.calendarTitle");
  const href = sanitizeKompisComponentHref(MEETINGS_HREF);
  const timezone = resolveKompisTrustedTimeZone(input.locale);
  if (!input.supabase) {
    return { type: "calendar", title, state: "unavailable", timezone, events: [], href };
  }
  try {
    const { data, error } = await input.supabase.rpc("list_app_portal_meetings", {
      p_meeting_type: null,
      p_organizer_id: null,
      p_status: null,
      p_date_from: null,
      p_date_to: null,
      p_participant_id: null,
      p_outstanding_actions: null,
      p_search: null,
    });
    if (error) {
      const forbidden = /permission|forbidden|not authorized|42501/i.test(error.message);
      return {
        type: "calendar",
        title,
        state: forbidden ? "forbidden" : "unavailable",
        timezone,
        events: [],
        href,
      };
    }
    const parsed = parseMeetingList(data);
    if (!parsed.found) {
      return { type: "calendar", title, state: "unavailable", timezone, events: [], href };
    }
    const events = parsed.items
      .filter((item) => item.status !== "cancelled")
      .slice(0, 40)
      .map((item) => ({
        id: item.id,
        title: item.title,
        startsAt: item.meeting_at,
        durationMinutes: item.duration_minutes,
        status: item.status,
        href,
      }));
    return {
      type: "calendar",
      title,
      state: events.length > 0 ? "ready" : "empty",
      timezone,
      events,
      href,
    };
  } catch {
    return { type: "calendar", title, state: "unavailable", timezone, events: [], href };
  }
}

function localizeProductState(
  state: string,
  lifetime: boolean,
  t: Translator,
): string {
  if (lifetime && state === "active") {
    return t("platform.platformKompis.assistant.productStateLifetime");
  }
  if (state === "active") return t("platform.platformKompis.assistant.productStateActive");
  if (state === "coming_later") return t("platform.platformKompis.assistant.productStateComingSoon");
  if (state === "not_licensed") return t("platform.platformKompis.assistant.productStateAvailable");
  return t("platform.platformKompis.assistant.productStateUnknown");
}

function buildAuthorizedGalleryComponent(input: {
  t: Translator;
  message: string;
  videos: KompisKnowledgeVideoRecommendation[];
}): KompisStructuredComponent | null {
  const items = input.videos
    .map((video) => {
      const thumbnailUrl = sanitizeKompisThumbnailUrl(video.thumbnailUrl);
      if (!thumbnailUrl) return null;
      return {
        id: video.videoId,
        alt: video.title,
        thumbnailUrl,
        href: null as string | null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (items.length > 0) {
    return {
      type: "image_gallery",
      title: input.t("platform.platformKompis.assistant.galleryTitle"),
      state: "ready",
      items,
    };
  }
  if (!looksLikeGalleryAsk(input.message)) return null;
  return {
    type: "image_gallery",
    title: input.t("platform.platformKompis.assistant.galleryTitle"),
    state: "unavailable",
    items: [],
  };
}
