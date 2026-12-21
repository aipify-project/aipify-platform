export type AppPublishedKnowledgeCategory = {
  key: string;
  count: number;
};

export type AppPublishedKnowledgeItem = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  locale: string | null;
  category_key: string | null;
  subcategory_key: string | null;
  external_id: string | null;
  published_at: string | null;
  updated_at: string | null;
  translation_missing: boolean;
  original_locale: string | null;
};

export type AppPublishedKnowledgeList = {
  found: boolean;
  locale: string;
  total: number;
  limit: number;
  offset: number;
  categories: AppPublishedKnowledgeCategory[];
  items: AppPublishedKnowledgeItem[];
};

export type AppKnowledgeLabels = {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  search: string;
  categories: string;
  allCategories: string;
  loading: string;
  emptyTitle: string;
  emptyBody: string;
  emptySearch: string;
  loadErrorTitle: string;
  loadErrorBody: string;
  retry: string;
  missingTranslation: string;
  originalMarked: string;
  footer: string;
  askCompanion: string;
  contactSupport: string;
  back: string;
  missingArticle: string;
  categoryUnknown: string;
  loadMore: string;
  loadErrorPermission: string;
  openArticle: string;
  languages: string;
  categoryLabels: Record<string, string>;
};
