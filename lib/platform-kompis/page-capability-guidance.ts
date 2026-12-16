/**
 * Page-capability guidance for shared internal Kompis (Platform / APP).
 * Uses pathname + question language — never hardcodes a single FAQ pair.
 * Distinguishes publication workflow from public audience selection.
 */

import type { CoreLocale } from "@/lib/i18n/config";
import { detectPlatformAdminMessageLocale } from "./platform-admin-answer-policy";

export type PageCapabilityIntent =
  | "kc_audience_public"
  | "kc_publish_workflow"
  | "kc_approve_workflow"
  | "kc_classification"
  | null;

export function isKnowledgeCenterPath(pathname: string): boolean {
  const path = pathname.trim().toLowerCase();
  return (
    path.includes("/platform/knowledge") ||
    path.includes("/platform/platform-knowledge") ||
    path.includes("evolution-center") ||
    path.includes("/knowledge/faq") ||
    path.includes("/knowledge/articles")
  );
}

export function detectPageCapabilityIntent(
  message: string,
  pathname: string,
): PageCapabilityIntent {
  if (!isKnowledgeCenterPath(pathname)) return null;
  const q = message.toLowerCase();

  if (
    /\b(classif|målgruppe|audience|audiences|public\s*aipify|offentlig\s*målgruppe)\b/i.test(q) ||
    /\b(endre|change|set|sett|bytt).+\b(status|målgruppe|audience).+\b(public|offentlig)\b/i.test(
      q,
    ) ||
    /\b(status).+\b(public|offentlig)\b/i.test(q) ||
    /\b(public|offentlig)\b.+\b(status|målgruppe|audience)\b/i.test(q) ||
    /\bhvor.+\b(public|offentlig|målgruppe)\b/i.test(q)
  ) {
    return "kc_audience_public";
  }

  if (
    /\b(classif|klassifiser|classification|pending.?classification)\b/i.test(q)
  ) {
    return "kc_classification";
  }

  if (/\b(approve|godkjenn|approval|godkjenning)\b/i.test(q)) {
    return "kc_approve_workflow";
  }

  if (/\b(publish|publiser|publication|publisering|unpublish)\b/i.test(q)) {
    return "kc_publish_workflow";
  }

  return null;
}

export function resolvePageCapabilityAnswerLocale(input: {
  message: string;
  uiLocale: string;
}): CoreLocale {
  const detected = detectPlatformAdminMessageLocale(input.message);
  if (detected) return detected;
  if (
    input.uiLocale === "en" ||
    input.uiLocale === "no" ||
    input.uiLocale === "sv" ||
    input.uiLocale === "da" ||
    input.uiLocale === "pl" ||
    input.uiLocale === "uk" ||
    input.uiLocale === "es"
  ) {
    return input.uiLocale;
  }
  return "en";
}

type CapabilityCopy = {
  answer: string;
  href: string;
  actionKey: string;
  sourceLabel: string;
};

const KC_HREF = "/platform/knowledge/evolution-center";

function copyFor(
  intent: Exclude<PageCapabilityIntent, null>,
  locale: CoreLocale,
): CapabilityCopy {
  if (intent === "kc_audience_public") {
    const byLocale: Record<string, string> = {
      no: "På denne Knowledge Center-siden er «Public» en målgruppe (hvem som kan se kunnskapen), ikke det samme som publiseringsstatus.\n\nSlik endrer du til Public aipify.ai:\n1) Velg FAQ eller artikkel.\n2) Sett målgrupper i redigeringspanelet (inkl. Public aipify.ai når det er riktig).\n3) Lagre — det bekrefter også klassifisering når målgrupper er satt.\n4) Publisering er et eget steg etter godkjenning, og krever fortsatt gyldige målgrupper og synlighetsformål.\n\nIntern Aipify-kunnskap blir ikke automatisk sendt til kundens Website Kompis eller Kompis Bedrift.",
      en: "On this Knowledge Center page, “Public” is an audience (who may see the knowledge)—not the same as publication status.\n\nTo set Public aipify.ai:\n1) Select the FAQ or article.\n2) Set audiences in the editor (include Public aipify.ai when appropriate).\n3) Save — this also confirms classification when audiences are set.\n4) Publish is a separate step after approval and still requires valid audiences and visibility purposes.\n\nInternal Aipify knowledge is never auto-distributed to customer Website Kompis or Kompis Business.",
      sv: "På den här Knowledge Center-sidan är «Public» en målgrupp (vem som får se kunskapen)—inte samma sak som publiceringsstatus.\n\nSå sätter du Public aipify.ai:\n1) Välj FAQ eller artikel.\n2) Ange målgrupper i redigeraren.\n3) Spara — det bekräftar också klassificering när målgrupper är satta.\n4) Publicering är ett separat steg efter godkännande.\n\nIntern Aipify-kunskap skickas inte automatiskt till kundens Website Kompis eller Kompis Business.",
      da: "På denne Knowledge Center-side er «Public» en målgruppe (hvem der må se viden)—ikke det samme som publiceringsstatus.\n\nSådan sætter du Public aipify.ai:\n1) Vælg FAQ eller artikel.\n2) Angiv målgrupper i editoren.\n3) Gem — det bekræfter også klassificering, når målgrupper er sat.\n4) Publicering er et separat trin efter godkendelse.\n\nIntern Aipify-viden sendes ikke automatisk til kundens Website Kompis eller Kompis Business.",
      pl: "Na tej stronie Knowledge Center «Public» to odbiorca (kto może widzieć wiedzę)—to nie to samo co status publikacji.\n\nAby ustawić Public aipify.ai:\n1) Wybierz FAQ lub artykuł.\n2) Ustaw odbiorców w edytorze.\n3) Zapisz — potwierdza też klasyfikację przy ustawionych odbiorcach.\n4) Publikacja to osobny krok po zatwierdzeniu.\n\nWewnętrzna wiedza Aipify nie jest automatycznie dystrybuowana do Website Kompis ani Kompis Business klienta.",
      uk: "На цій сторінці Knowledge Center «Public» — це аудиторія (хто може бачити знання), а не статус публікації.\n\nЩоб встановити Public aipify.ai:\n1) Оберіть FAQ або статтю.\n2) Вкажіть аудиторії в редакторі.\n3) Збережіть — це також підтверджує класифікацію.\n4) Публікація — окремий крок після схвалення.\n\nВнутрішні знання Aipify не розповсюджуються автоматично до Website Kompis чи Kompis Business клієнта.",
      es: "En esta página de Knowledge Center, «Public» es una audiencia (quién puede ver el conocimiento), no el estado de publicación.\n\nPara establecer Public aipify.ai:\n1) Seleccione la FAQ o el artículo.\n2) Defina audiencias en el editor.\n3) Guarde — también confirma la clasificación.\n4) Publicar es un paso aparte tras la aprobación.\n\nEl conocimiento interno de Aipify no se distribuye automáticamente a Website Kompis ni Kompis Business del cliente.",
    };
    return {
      answer: byLocale[locale] ?? byLocale.en!,
      href: KC_HREF,
      actionKey: "platform.knowledgeCenter",
      sourceLabel: "Knowledge Center",
    };
  }

  if (intent === "kc_classification") {
    const byLocale: Record<string, string> = {
      no: "Klassifisering betyr at målgrupper er bekreftet for oppføringen. Velg oppføringen, sett minst én målgruppe, og lagre. Publisering krever godkjent status pluss klassifiserte målgrupper og synlighetsformål (faq_display / kompis_retrieval).",
      en: "Classification means audiences are confirmed for the entry. Select the entry, set at least one audience, then Save. Publishing still requires approved status plus classified audiences and visibility purposes (faq_display / kompis_retrieval).",
    };
    return {
      answer: byLocale[locale] ?? byLocale.en!,
      href: KC_HREF,
      actionKey: "platform.knowledgeCenter",
      sourceLabel: "Knowledge Center",
    };
  }

  if (intent === "kc_approve_workflow") {
    const byLocale: Record<string, string> = {
      no: "Godkjenning er et eget arbeidsflytsteg før publisering. Åpne FAQ eller artikkelen, bruk Godkjenn når status er klar for gjennomgang, og publiser først etterpå når målgrupper og synlighetsformål er i orden.",
      en: "Approval is a separate workflow step before publish. Open the FAQ or article, use Approve when ready for review, then publish only after audiences and visibility purposes are in place.",
    };
    return {
      answer: byLocale[locale] ?? byLocale.en!,
      href: KC_HREF,
      actionKey: "platform.knowledgeCenter",
      sourceLabel: "Knowledge Center",
    };
  }

  // kc_publish_workflow
  const byLocale: Record<string, string> = {
    no: "Publisering på denne siden krever: godkjent status, minst én målgruppe, klassifisering bekreftet, og synlighetsformål (faq_display og/eller kompis_retrieval). Bruk Publiser på den valgte oppføringen. Massepublisering av hele inventaret er ikke tillatt uten egen autorisert bulk-aktivering.",
    en: "Publishing on this page requires: approved status, at least one audience, classification confirmed, and visibility purposes (faq_display and/or kompis_retrieval). Use Publish on the selected entry. Mass-publishing the full inventory is not allowed without a separate authorized bulk activation.",
  };
  return {
    answer: byLocale[locale] ?? byLocale.en!,
    href: KC_HREF,
    actionKey: "platform.knowledgeCenter",
    sourceLabel: "Knowledge Center",
  };
}

export function buildPageCapabilityGuidance(input: {
  intent: Exclude<PageCapabilityIntent, null>;
  message: string;
  uiLocale: string;
}): {
  answer: string;
  href: string;
  actionKeys: string[];
  sources: Array<{ id: string; label: string; href: string }>;
  naturalDraft: string;
} {
  const locale = resolvePageCapabilityAnswerLocale(input);
  const copy = copyFor(input.intent, locale);
  return {
    answer: copy.answer,
    naturalDraft: copy.answer,
    href: copy.href,
    actionKeys: [copy.actionKey],
    sources: [{ id: copy.href, label: copy.sourceLabel, href: copy.href }],
  };
}
