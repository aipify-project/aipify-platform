/**
 * Banner pack model — one pack per product/campaign, variants by locale + format.
 * Variants publish independently; packs are a UI grouping over Core materials.
 */

import {
  matchBannerFormat,
  parseBannerDimensions,
  type MarketingBannerFormatMatch,
} from "./banner-formats";
import type { MarketingMaterialRecord } from "./types";

export type MarketingBannerPackVariant = {
  material: MarketingMaterialRecord;
  locale: string | null;
  format: MarketingBannerFormatMatch | null;
};

export type MarketingBannerPack = {
  packKey: string;
  productKey: string | null;
  campaignKey: string | null;
  title: string;
  variants: MarketingBannerPackVariant[];
  publishedCount: number;
  draftCount: number;
  withdrawnCount: number;
  locales: string[];
  formatIds: string[];
};

function campaignFromKey(materialKey: string): string | null {
  const parts = materialKey.split("__");
  if (parts.length >= 2 && parts[0]) return parts[0];
  return null;
}

export function buildMarketingBannerPacks(
  materials: MarketingMaterialRecord[],
): MarketingBannerPack[] {
  const banners = materials.filter((m) => m.type === "banner");
  const groups = new Map<string, MarketingMaterialRecord[]>();

  for (const item of banners) {
    const product = item.productKeys[0] ?? "unassigned";
    const campaign = (campaignFromKey(item.materialKey) ?? item.category) || "default";
    const packKey = `${product}::${campaign}`;
    const list = groups.get(packKey) ?? [];
    list.push(item);
    groups.set(packKey, list);
  }

  const packs: MarketingBannerPack[] = [];
  for (const [packKey, items] of groups) {
    const [productKey, campaignKey] = packKey.split("::");
    const variants: MarketingBannerPackVariant[] = items.map((material) => {
      const dims = parseBannerDimensions(material.dimensions);
      return {
        material,
        locale: material.locales[0] ?? null,
        format: dims ? matchBannerFormat(dims.width, dims.height) : null,
      };
    });
    const locales = [...new Set(variants.map((v) => v.locale).filter(Boolean) as string[])].sort();
    const formatIds = [
      ...new Set(variants.map((v) => v.format?.presetId).filter(Boolean) as string[]),
    ].sort();
    packs.push({
      packKey,
      productKey: productKey === "unassigned" ? null : productKey,
      campaignKey: campaignKey === "default" ? null : campaignKey,
      title: items[0]?.title ?? packKey,
      variants,
      publishedCount: items.filter((i) => i.status === "published").length,
      draftCount: items.filter((i) => i.status === "draft" || i.status === "approved").length,
      withdrawnCount: items.filter((i) => i.status === "withdrawn").length,
      locales,
      formatIds,
    });
  }

  return packs.sort((a, b) => a.packKey.localeCompare(b.packKey));
}

export async function readImageDimensionsFromFile(
  file: File,
): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith("image/")) return null;
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      const dims = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return dims;
    } catch {
      /* fall through */
    }
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth, height: img.naturalHeight };
      URL.revokeObjectURL(url);
      resolve(dims.width > 0 ? dims : null);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

export function isValidHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:";
  } catch {
    return false;
  }
}
