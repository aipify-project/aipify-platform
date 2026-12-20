export type AcademyModuleLink = {
  label: string;
  href: string;
};

export type AcademyModuleContent = {
  body: string;
  image_url: string | null;
  image_alt: string;
  image_caption: string;
  video_url: string | null;
  video_caption: string;
  transcript: string;
  links: AcademyModuleLink[];
  files: AcademyModuleLink[];
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function parseLinks(raw: unknown): AcademyModuleLink[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => asRecord(item))
    .map((item) => {
      const href = safeHttpUrl(item.href);
      if (!href) return null;
      const label = typeof item.label === "string" && item.label.trim() ? item.label.trim() : href;
      return { label, href };
    })
    .filter((item): item is AcademyModuleLink => item != null);
}

export function parseAcademyModuleContent(raw: unknown): AcademyModuleContent {
  const row = asRecord(raw);
  return {
    body: typeof row.body === "string" ? row.body : "",
    image_url: safeHttpUrl(row.image_url),
    image_alt: typeof row.image_alt === "string" ? row.image_alt : "",
    image_caption: typeof row.image_caption === "string" ? row.image_caption : "",
    video_url: safeHttpUrl(row.video_url),
    video_caption: typeof row.video_caption === "string" ? row.video_caption : "",
    transcript: typeof row.transcript === "string" ? row.transcript : "",
    links: parseLinks(row.links),
    files: parseLinks(row.files),
  };
}

export function academyModuleHasContent(content: AcademyModuleContent): boolean {
  return Boolean(
    content.body.trim() ||
      content.image_url ||
      content.video_url ||
      content.transcript.trim() ||
      content.links.length > 0 ||
      content.files.length > 0,
  );
}

export function buildAcademyModuleContent(input: {
  body?: string;
  image_url?: string;
  image_alt?: string;
  image_caption?: string;
  video_url?: string;
  video_caption?: string;
  transcript?: string;
  links?: AcademyModuleLink[];
  files?: AcademyModuleLink[];
}): AcademyModuleContent {
  return parseAcademyModuleContent(input);
}
