/**
 * Email Studio contrast guidance — uses shared white-label luminance math.
 * Does not block save; warns before activate when pairs fail WCAG AA for normal text.
 */

import { contrastRatioApprox } from "@/lib/sales-partner-commercial-product/white-label";
import type { EmailStudioDesignTokens } from "./design";

export type EmailStudioContrastPair = {
  id: "heading_on_body" | "body_on_canvas" | "button_label" | "header_on_canvas";
  ratio: number;
  aaPass: boolean;
  aaaPass: boolean;
};

export type EmailStudioContrastReport = {
  pairs: EmailStudioContrastPair[];
  allAaPass: boolean;
  goldRisk: boolean;
};

const AA = 4.5;
const AAA = 7;

function pair(
  id: EmailStudioContrastPair["id"],
  foreground: string,
  background: string,
): EmailStudioContrastPair {
  const ratio = Number(contrastRatioApprox(foreground, background).toFixed(2));
  return {
    id,
    ratio,
    aaPass: ratio >= AA,
    aaaPass: ratio >= AAA,
  };
}

export function evaluateEmailStudioContrast(
  design: EmailStudioDesignTokens,
): EmailStudioContrastReport {
  const pairs = [
    pair("heading_on_body", design.headingColor, design.bodyBackground),
    pair("body_on_canvas", design.bodyColor, design.bodyBackground),
    pair("button_label", design.buttonTextColor, design.buttonBackground),
    pair("header_on_canvas", "#ffffff", design.headerBackground),
  ];
  const goldRisk = /^#b28a48$/i.test(design.headerBackground) || /^#b28a48$/i.test(design.buttonBackground);
  return {
    pairs,
    allAaPass: pairs.every((p) => p.aaPass),
    goldRisk,
  };
}
