import type {
  MarketingMaterialStatus,
  MarketingMaterialType,
} from "./constants";

export type MarketingMaterialCounts = {
  banners: number | null;
  links: number | null;
  files: number | null;
  emails: number | null;
  /** True when Core returned complete counts (including zeros). */
  measured: boolean;
};

export type MarketingMaterialRecord = {
  id: string;
  materialKey: string;
  type: MarketingMaterialType;
  category: string;
  productKeys: string[];
  locales: string[];
  title: string;
  description: string | null;
  assetPath: string;
  mimeHint: string | null;
  formatLabel: string | null;
  version: string;
  status: MarketingMaterialStatus;
  featured: boolean;
  publishedAt: string | null;
  withdrawnAt: string | null;
  updatedAt: string;
  targetAudience: string | null;
  dimensions: string | null;
  /** Email-only fields when type=email */
  emailSubject: string | null;
  emailBody: string | null;
  favorite: boolean;
};

export type MarketingMaterialCategoryRecord = {
  id: string;
  key: string;
  title: string;
  sortOrder: number;
  active: boolean;
};

export type MarketingMaterialsOverview = {
  counts: MarketingMaterialCounts;
  featuredBanners: MarketingMaterialRecord[];
  recent: MarketingMaterialRecord[];
  programKey: string;
  writersActivated: boolean;
  storageActivated: boolean;
  backendReady: boolean;
};
