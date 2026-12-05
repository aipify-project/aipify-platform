/**
 * Email Studio design tokens — allowlisted colors/typography for preview + render.
 * Footer styling is never controlled here (server-locked).
 */

export type EmailStudioDesignTokens = {
  headerBackground: string;
  canvasBackground: string;
  bodyBackground: string;
  headingColor: string;
  bodyColor: string;
  buttonBackground: string;
  buttonTextColor: string;
  fontFamily: "system" | "serif" | "rounded";
  logoPlacement: "left" | "center";
  logoMaxWidthPx: number;
};

export const EMAIL_STUDIO_DESIGN_PRESETS = [
  { id: "companion_purple", headerBackground: "#7453dc", buttonBackground: "#7453dc" },
  { id: "slate", headerBackground: "#171b25", buttonBackground: "#171b25" },
  { id: "green", headerBackground: "#136a51", buttonBackground: "#136a51" },
  { id: "blue", headerBackground: "#235aa6", buttonBackground: "#235aa6" },
  { id: "gold", headerBackground: "#b28a48", buttonBackground: "#b28a48" },
  { id: "rose", headerBackground: "#bd4356", buttonBackground: "#bd4356" },
] as const;

const HEX = /^#([0-9a-fA-F]{6})$/;

export function defaultEmailStudioDesign(
  primaryColor = "#7C3AED",
): EmailStudioDesignTokens {
  const primary = HEX.test(primaryColor) ? primaryColor : "#7C3AED";
  return {
    headerBackground: primary,
    canvasBackground: "#F7F6F3",
    bodyBackground: "#ffffff",
    headingColor: "#172033",
    bodyColor: "#344054",
    buttonBackground: primary,
    buttonTextColor: "#ffffff",
    fontFamily: "system",
    logoPlacement: "left",
    logoMaxWidthPx: 160,
  };
}

export function sanitizeHexColor(value: string | null | undefined, fallback: string): string {
  const raw = String(value ?? "").trim();
  return HEX.test(raw) ? raw : fallback;
}

export function sanitizeEmailStudioDesign(
  input: Partial<EmailStudioDesignTokens> | null | undefined,
  primaryColor?: string,
): EmailStudioDesignTokens {
  const base = defaultEmailStudioDesign(primaryColor);
  if (!input) return base;
  return {
    headerBackground: sanitizeHexColor(input.headerBackground, base.headerBackground),
    canvasBackground: sanitizeHexColor(input.canvasBackground, base.canvasBackground),
    bodyBackground: sanitizeHexColor(input.bodyBackground, base.bodyBackground),
    headingColor: sanitizeHexColor(input.headingColor, base.headingColor),
    bodyColor: sanitizeHexColor(input.bodyColor, base.bodyColor),
    buttonBackground: sanitizeHexColor(input.buttonBackground, base.buttonBackground),
    buttonTextColor: sanitizeHexColor(input.buttonTextColor, base.buttonTextColor),
    fontFamily:
      input.fontFamily === "serif" || input.fontFamily === "rounded"
        ? input.fontFamily
        : "system",
    logoPlacement: input.logoPlacement === "center" ? "center" : "left",
    logoMaxWidthPx: Math.min(
      320,
      Math.max(64, Number(input.logoMaxWidthPx) || base.logoMaxWidthPx),
    ),
  };
}

export function designFontStack(family: EmailStudioDesignTokens["fontFamily"]): string {
  if (family === "serif") return "Georgia,'Times New Roman',serif";
  if (family === "rounded") return "ui-rounded,system-ui,-apple-system,sans-serif";
  return "system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";
}

/** Initials for logo fallback — never invent a company name. */
export function companyInitials(companyName: string): string {
  const parts = companyName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (parts.length === 0) return "A";
  return parts.map((p) => p[0]!.toUpperCase()).join("");
}

/** Core / generator placeholders that must never appear in customer-facing email identity. */
const STUDIO_IDENTITY_PLACEHOLDER_RE =
  /\b(?:NETTSTED(?:_NAVN)?|WEBSITE_NAME|ORGANIZATION)\b/gi;

/**
 * Replace Core placeholders inside sender, signature, and company identity text.
 * Empty or placeholder-only values fall back to the localized company name.
 */
export function scrubStudioIdentityPlaceholders(
  text: string | null | undefined,
  fallback = "Your company",
): string {
  const raw = String(text ?? "").trim();
  if (!raw) return fallback;
  if (/^(?:NETTSTED(?:_NAVN)?|WEBSITE_NAME|ORGANIZATION)$/i.test(raw)) return fallback;
  const scrubbed = raw
    .replace(STUDIO_IDENTITY_PLACEHOLDER_RE, fallback)
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return scrubbed || fallback;
}

/**
 * Reject literal Core placeholders and empty display names.
 */
export function resolveStudioCompanyDisplayName(
  candidate: string | null | undefined,
  fallback = "Your company",
): string {
  return scrubStudioIdentityPlaceholders(candidate, fallback);
}

/** Sanitize sender + signature (+ signature section) before load/save/preview. */
export function sanitizeEmailStudioDraftIdentity<
  T extends {
    senderDisplayName: string;
    signature: string;
    sections: Array<{ type: string; content: Record<string, string> }>;
  },
>(draft: T, companyFallback = "Your company"): T {
  const sender = scrubStudioIdentityPlaceholders(draft.senderDisplayName, companyFallback);
  // Always replace Core placeholders with the localized company fallback — never an
  // already-resolved English default that may have been stored earlier.
  const signatureRaw = String(draft.signature ?? "").trim();
  const signature = signatureRaw
    ? scrubStudioIdentityPlaceholders(draft.signature, companyFallback)
    : sender;
  const sections = draft.sections.map((section) => {
    if (section.type !== "signature") return section;
    const sectionText = String(section.content.text ?? "").trim();
    return {
      ...section,
      content: {
        ...section.content,
        text: sectionText
          ? scrubStudioIdentityPlaceholders(section.content.text, companyFallback)
          : signature,
      },
    };
  });
  return { ...draft, senderDisplayName: sender, signature, sections };
}
