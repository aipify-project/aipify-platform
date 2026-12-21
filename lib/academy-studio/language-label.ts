import type { AcademyStudioLabels } from "./types";

export function academyStudioLanguageLabel(
  code: string,
  labels: Pick<AcademyStudioLabels, "languages">,
  locale: string,
): string {
  const known = labels.languages[code];
  if (known) return known;
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}
