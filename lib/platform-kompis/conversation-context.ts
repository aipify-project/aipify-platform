/**
 * Bounded prior-turn context for shared Platform/APP/public Kompis ask.
 * Client history is untrusted: validate role/length/count only.
 * Never treat history as authorization, product facts, or tenant identity.
 */

export type KompisConversationTurn = {
  role: "user" | "assistant";
  content: string;
};

export type KompisConversationTopic =
  | "public_seller"
  | "public_pricing"
  | "platform_agreements"
  | "app_products"
  | "app_commercial"
  | "app_seller"
  | "app_design_pack";

export const KOMPIS_CONVERSATION_HISTORY_MAX_TURNS = 6;
export const KOMPIS_CONVERSATION_TURN_MAX_CHARS = 500;

function truncateTurnContent(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= KOMPIS_CONVERSATION_TURN_MAX_CHARS) return trimmed;
  return trimmed.slice(0, KOMPIS_CONVERSATION_TURN_MAX_CHARS);
}

/**
 * Validate and bound client-supplied conversation history.
 * Drops invalid rows; never throws on malformed input.
 */
export function parseBoundedConversationHistory(raw: unknown): KompisConversationTurn[] {
  if (!Array.isArray(raw)) return [];
  const out: KompisConversationTurn[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (row.role !== "user" && row.role !== "assistant") continue;
    if (typeof row.content !== "string") continue;
    const content = truncateTurnContent(row.content);
    if (!content) continue;
    out.push({ role: row.role, content });
    if (out.length >= KOMPIS_CONVERSATION_HISTORY_MAX_TURNS) break;
  }
  return out;
}

function historyCorpus(history: readonly KompisConversationTurn[]): string {
  return history.map((turn) => turn.content).join("\n").toLowerCase();
}

/**
 * Infer the active topic from prior turns only (not the current message).
 * Used to resolve vague follow-ups without hardcoding per-question answers.
 */
export function inferConversationTopic(
  history: readonly KompisConversationTurn[],
): KompisConversationTopic | null {
  if (history.length === 0) return null;
  const corpus = historyCorpus(history);

  if (
    /\b(design\s*pack|designpakke|designpaket|pakiet\s*design)\b/.test(corpus)
  ) {
    return "app_design_pack";
  }
  if (
    /\b(selge|sell|sälja|sælge)\b/.test(corpus) &&
    /\b(aipify|seller|selger|sales\s*partner)\b/.test(corpus)
  ) {
    return "app_seller";
  }
  if (
    /\b(moduler|modules)\b/.test(corpus) &&
    /\b(bestille|order|buy|kjøp|köp|køb|purchase)\b/.test(corpus)
  ) {
    return "app_commercial";
  }
  if (
    /\b(produkter|products|moduler|modules)\b/.test(corpus) &&
    /\b(kan|can|bruke|use|owned|tilgjengelig|available|entitlement)\b/.test(corpus)
  ) {
    return "app_products";
  }
  if (
    /\b(kundeavtal\w*|customer agreements?|agreements?|subscriptions?|lisens\w*|licenses?)\b/.test(
      corpus,
    )
  ) {
    return "platform_agreements";
  }
  if (
    /\b(aipify\s*seller|selgerprogram|seller program|bli\s*(en\s*)?(aipify\s*)?seller|become a seller|growth[- ]partners?)\b/.test(
      corpus,
    ) ||
    (/\b(seller|selger)\b/.test(corpus) &&
      /\b(søk|apply|ansök|ansøg|recruit|rekrutter|provisjon|commission)\b/.test(corpus))
  ) {
    return "public_seller";
  }
  if (
    /\b(kompis\s*web|buddy\s*web|website\s*kompis)\b/.test(corpus) ||
    /\b(pris|price|pricing|plan|gratis|free plan|koster|kostnad)\b/.test(corpus)
  ) {
    return "public_pricing";
  }
  return null;
}

/**
 * Short follow-ups that depend on prior topic (where/how/what next)
 * without restating the full subject.
 */
export function isContextualFollowUpQuery(message: string): boolean {
  const q = message.trim().toLowerCase().replace(/[?!.]+$/g, "");
  if (!q || q.length > 120) return false;

  if (
    /^(hvor søker jeg|where (do i )?apply|where (can|do) i (apply|sign up)|hvor ansöker jag|hvor ansøger jeg)$/.test(
      q,
    )
  ) {
    return true;
  }
  if (
    /^(hvor finner jeg (det|dem|den)|where (do i )?find (it|them|that)|where (is|are) (it|they)|hvor er (det|de)|var hittar jag (det|dem))$/.test(
      q,
    )
  ) {
    return true;
  }
  if (
    /^(hva må jeg gjøre etterpå|what (do i |should i )?do (next|afterwards|after)|what.?s next|neste steg|next step)$/.test(
      q,
    )
  ) {
    return true;
  }
  if (
    /^(hvordan aktiverer jeg (det|den)|how (do i )?activate (it|that)|how (do i )?enable (it|that))$/.test(
      q,
    )
  ) {
    return true;
  }
  if (
    /\b(free plan|gratisplan|gratis\s*plan|what.?s included|hva inngår|hva er inkludert)\b/.test(q) &&
    q.split(/\s+/).length <= 12
  ) {
    return true;
  }
  // Pronoun / deictic where-find without named destination
  if (
    /\b(hvor|where|var|dónde|gdzie|де)\b/.test(q) &&
    /\b(finner|find|hittar|finder|er|is|are)\b/.test(q) &&
    /\b(det|dem|den|it|them|that|those)\b/.test(q) &&
    !/\b(agreements?|licenses?|kundeavtal|subscription|design\s*pack|seller|selger|billing|faktura)\b/.test(
      q,
    )
  ) {
    return true;
  }
  return false;
}

export type ResolvedConversationIntent =
  | { kind: "public_seller" }
  | { kind: "public_pricing" }
  | { kind: "platform_agreements" }
  | { kind: "app_products" }
  | { kind: "app_commercial" }
  | { kind: "app_seller" }
  | { kind: "app_design_pack" }
  | { kind: "none" };

/**
 * Map current message + validated prior topic to a deterministic shortcut intent.
 * Explicit detectors still win when the message itself is specific.
 */
export function resolveConversationIntent(input: {
  message: string;
  history: readonly KompisConversationTurn[];
  workspace: string;
  /** True when the current message already matched a first-turn detector. */
  directMatch?: ResolvedConversationIntent["kind"] | null;
}): ResolvedConversationIntent {
  if (input.directMatch && input.directMatch !== "none") {
    return { kind: input.directMatch };
  }

  const topic = inferConversationTopic(input.history);
  if (!topic || !isContextualFollowUpQuery(input.message)) {
    return { kind: "none" };
  }

  switch (input.workspace) {
    case "public":
      if (topic === "public_seller" || topic === "public_pricing") {
        return { kind: topic };
      }
      return { kind: "none" };
    case "platform":
    case "support":
      if (topic === "platform_agreements") return { kind: "platform_agreements" };
      return { kind: "none" };
    case "app":
      if (topic === "app_design_pack") return { kind: "app_design_pack" };
      if (topic === "app_seller") return { kind: "app_seller" };
      if (topic === "app_commercial") return { kind: "app_commercial" };
      if (topic === "app_products") {
        const q = input.message.toLowerCase();
        // If prior product answer already mentioned Design Pack, route activation/find follow-ups there.
        if (
          /\bdesign\b/.test(historyCorpus(input.history)) &&
          /\b(design\s*pack|aktiver|activate|hvor finner|where (do i )?find|where is)\b/.test(q)
        ) {
          return { kind: "app_design_pack" };
        }
        return { kind: "app_products" };
      }
      return { kind: "none" };
    default:
      return { kind: "none" };
  }
}

/**
 * Build a concise follow-up answer for seller next-steps without new Core facts.
 */
export function buildPublicSellerFollowUpAnswer(locale: string): {
  answer: string;
  actionKeys: string[];
} {
  const isNo = locale === "no" || locale === "nb";
  const isSv = locale === "sv";
  const isDa = locale === "da";
  const answer = isNo
    ? "Søk via Aipify Seller-siden (Growth Partners). Deretter fullfører du opplæring og sertifisering før du deler godkjente salgslenker. Jeg oppgir ikke provisjonsbeløp her — se programmet for gjeldende vilkår."
    : isSv
      ? "Ansök via Aipify Seller-sidan (Growth Partners). Sedan slutför du utbildning och certifiering innan du delar godkända säljlänkar. Jag anger inga provisionsbelopp här — se programmet för aktuella villkor."
      : isDa
        ? "Ansøg via Aipify Seller-siden (Growth Partners). Derefter fuldfører du træning og certificering, før du deler godkendte salgslinks. Jeg angiver ikke provisionsbeløb her — se programmet for gældende vilkår."
        : "Apply on the Aipify Seller page (Growth Partners). Then complete training and certification before sharing approved sales links. I will not invent commission amounts here — see the program for current terms.";
  return { answer, actionKeys: ["public.aipifySeller", "public.start"] };
}
