/**
 * Split recruitment benefits/criteria text for public landing presentation.
 * Green-check benefit rows + separate criteria list. Presentation only.
 */

export type RecruitmentBenefitsSections = {
  benefits: string[];
  criteria: string[];
};

const CRITERIA_HEADINGS = [
  /^criteria\s*:?\s*$/i,
  /^kriterier\s*:?\s*$/i,
  /^krav\s*:?\s*$/i,
  /^villkor\s*:?\s*$/i,
  /^kryteria\s*:?\s*$/i,
  /^критерії\s*:?\s*$/i,
  /^criterios?\s*:?\s*$/i,
];

const BENEFITS_HEADINGS = [
  /^benefits?\s*:?\s*$/i,
  /^fordeler\s*:?\s*$/i,
  /^fördelar\s*:?\s*$/i,
  /^fordele\s*:?\s*$/i,
  /^korzyści\s*:?\s*$/i,
  /^переваги\s*:?\s*$/i,
  /^beneficios?\s*:?\s*$/i,
];

function isHeading(line: string, patterns: RegExp[]): boolean {
  const trimmed = line.trim();
  return patterns.some((re) => re.test(trimmed));
}

function cleanBullet(line: string): string {
  return line.replace(/^[-•*]\s+/, "").replace(/^\d+[.)]\s+/, "").trim();
}

export function parseRecruitmentBenefitsText(raw: string): RecruitmentBenefitsSections {
  const lines = (raw ?? "").split(/\r?\n/);
  const benefits: string[] = [];
  const criteria: string[] = [];
  let mode: "benefits" | "criteria" = "benefits";

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (isHeading(trimmed, CRITERIA_HEADINGS)) {
      mode = "criteria";
      continue;
    }
    if (isHeading(trimmed, BENEFITS_HEADINGS)) {
      mode = "benefits";
      continue;
    }
    const item = cleanBullet(trimmed);
    if (!item) continue;
    if (mode === "criteria") criteria.push(item);
    else benefits.push(item);
  }

  return { benefits, criteria };
}
