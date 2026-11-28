import {
  isMarketingMaterialsStorageActivated,
  isMarketingMaterialsWritesActivated,
} from "./activation-gates";
import {
  MARKETING_MATERIALS_AIPIFY_PROGRAM_KEY,
} from "./constants";
import {
  classifyMaterialStatus,
  classifyMaterialType,
  formatLabelFromPath,
} from "./classify";
import type {
  MarketingMaterialCounts,
  MarketingMaterialRecord,
  MarketingMaterialsOverview,
} from "./types";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

export function parseMarketingMaterialRow(raw: unknown): MarketingMaterialRecord | null {
  const row = asRecord(raw);
  if (!row) return null;

  const id = asString(row.id);
  const materialKey = asString(row.material_key) ?? asString(row.materialKey);
  const title = asString(row.title);
  const assetPath = asString(row.asset_path) ?? asString(row.assetPath);
  if (!id || !materialKey || !title || !assetPath) return null;

  const category = asString(row.category) ?? "other";
  const mimeHint = asString(row.mime_hint) ?? asString(row.mimeHint);
  const type = classifyMaterialType({
    category,
    mimeHint,
    assetPath,
    materialType: asString(row.material_type) ?? asString(row.materialType),
  });
  const status = classifyMaterialStatus({
    status: asString(row.status),
    published: typeof row.published === "boolean" ? row.published : null,
    withdrawnAt: asString(row.withdrawn_at) ?? asString(row.withdrawnAt),
  });

  return {
    id,
    materialKey,
    type,
    category,
    productKeys: asStringArray(row.product_keys ?? row.productKeys),
    locales: asStringArray(row.locales),
    title,
    description: asString(row.description),
    assetPath,
    mimeHint,
    formatLabel:
      asString(row.format_label) ??
      asString(row.formatLabel) ??
      formatLabelFromPath(assetPath),
    version: asString(row.version) ?? "1.0",
    status,
    featured: row.featured === true,
    publishedAt: asString(row.published_at) ?? asString(row.publishedAt),
    withdrawnAt: asString(row.withdrawn_at) ?? asString(row.withdrawnAt),
    updatedAt: asString(row.updated_at) ?? asString(row.updatedAt) ?? new Date(0).toISOString(),
    targetAudience: asString(row.target_audience) ?? asString(row.targetAudience),
    dimensions: asString(row.dimensions),
    emailSubject: asString(row.email_subject) ?? asString(row.emailSubject),
    emailBody: asString(row.email_body) ?? asString(row.emailBody),
    favorite: row.favorite === true,
  };
}

export function parseMarketingMaterialList(raw: unknown): MarketingMaterialRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((row) => {
    const parsed = parseMarketingMaterialRow(row);
    return parsed ? [parsed] : [];
  });
}

export function countByType(materials: readonly MarketingMaterialRecord[]): MarketingMaterialCounts {
  let banners = 0;
  let links = 0;
  let files = 0;
  let emails = 0;
  for (const item of materials) {
    if (item.type === "banner") banners += 1;
    else if (item.type === "link") links += 1;
    else if (item.type === "email") emails += 1;
    else files += 1;
  }
  return { banners, links, files, emails, measured: true };
}

/** Seller view: published only. Never invent demo rows. */
export function filterPublishedForSeller(
  materials: readonly MarketingMaterialRecord[],
): MarketingMaterialRecord[] {
  return materials.filter((item) => item.status === "published");
}

export function buildOverviewFromMaterials(input: {
  materials: readonly MarketingMaterialRecord[];
  backendReady: boolean;
  favorites?: ReadonlySet<string>;
}): MarketingMaterialsOverview {
  const withFavorites = input.materials.map((item) => ({
    ...item,
    favorite: input.favorites?.has(item.id) === true || item.favorite,
  }));
  const published = filterPublishedForSeller(withFavorites);
  const source = input.backendReady ? published : withFavorites;
  const counts = input.backendReady
    ? countByType(published)
    : { banners: null, links: null, files: null, emails: null, measured: false };

  const featuredBanners = source
    .filter((item) => item.type === "banner" && (item.featured || item.status === "published"))
    .slice(0, 6);
  const recent = [...source]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, 8);

  return {
    counts,
    featuredBanners,
    recent,
    programKey: MARKETING_MATERIALS_AIPIFY_PROGRAM_KEY,
    writersActivated: isMarketingMaterialsWritesActivated(),
    storageActivated: isMarketingMaterialsStorageActivated(),
    backendReady: input.backendReady,
  };
}
