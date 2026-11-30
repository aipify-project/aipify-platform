/**
 * Email recruitment track persistence (V22).
 * Aggregate raw request counts only — no recipient/tenant/email identifiers.
 * Persistence OFF until exact owner YES.
 */

export const EMAIL_SALEPARTNER_TRACK_PERSISTENCE_ACTIVATED = false as const;

export type EmailSalepartnerTrackHit = {
  path: "/r/email-salepartner";
  atIso: string;
  /** Coarse UA class only — never store raw UA string in Production until policy allows. */
  likelyScanner: boolean;
};

/** In-process counter for local/dev — never claims Production durability. */
let processRawHits = 0;
let processScannerHits = 0;

export function classifyLikelyEmailScanner(userAgent: string | null | undefined): boolean {
  const ua = (userAgent ?? "").toLowerCase();
  if (!ua) return true;
  return (
    ua.includes("googleimageproxy") ||
    ua.includes("yahoo mail proxy") ||
    ua.includes("prefetch") ||
    ua.includes("bot") ||
    ua.includes("crawler") ||
    ua.includes("spider") ||
    ua.includes("outlook-ios") ||
    ua.includes("microsoft office") ||
    ua.includes("proofpoint") ||
    ua.includes("mimecast")
  );
}

export function recordEmailSalepartnerTrackHit(input: {
  userAgent?: string | null;
  nowIso?: string;
}): {
  recorded: boolean;
  persistenceActivated: false | true;
  hit: EmailSalepartnerTrackHit;
  processTotals: { raw: number; likelyScanner: number };
} {
  const likelyScanner = classifyLikelyEmailScanner(input.userAgent);
  const hit: EmailSalepartnerTrackHit = {
    path: "/r/email-salepartner",
    atIso: input.nowIso ?? new Date().toISOString(),
    likelyScanner,
  };

  processRawHits += 1;
  if (likelyScanner) processScannerHits += 1;

  if (!EMAIL_SALEPARTNER_TRACK_PERSISTENCE_ACTIVATED) {
    return {
      recorded: false,
      persistenceActivated: false,
      hit,
      processTotals: { raw: processRawHits, likelyScanner: processScannerHits },
    };
  }

  // Production durable write path requires YES + Core table — not implemented silently.
  return {
    recorded: false,
    persistenceActivated: true,
    hit,
    processTotals: { raw: processRawHits, likelyScanner: processScannerHits },
  };
}

export function resetEmailSalepartnerTrackProcessCountersForTests(): void {
  processRawHits = 0;
  processScannerHits = 0;
}
