import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";

export type PublishedKnowledgeArticleRow = {
  id: string;
  title: string | null;
  slug: string | null;
  summary: string | null;
  locale: string | null;
  category_key: string | null;
  subcategory_key: string | null;
  external_id: string | null;
  published_at: string | null;
  updated_at: string | null;
  audiences: string[] | null;
  audience_classification_status: string | null;
  visibility_purposes: string[] | null;
  program_scope: string | null;
  workflow_status: string | null;
};

function list(value: string[] | null | undefined): string[] {
  return Array.isArray(value) ? value.map((item) => String(item)) : [];
}

export function isAppPublishedKnowledgeArticleEligible(
  row: Pick<
    PublishedKnowledgeArticleRow,
    | "audiences"
    | "audience_classification_status"
    | "visibility_purposes"
    | "program_scope"
    | "workflow_status"
  >,
): boolean {
  const audiences = list(row.audiences);
  const visibility = list(row.visibility_purposes);
  if (row.workflow_status !== "published") return false;
  if (!audiences.includes("app_customer")) return false;
  if (audiences.includes("public_aipify")) return false;
  if (audiences.includes("platform_admin") || audiences.includes("platform_support")) return false;
  if ((row.audience_classification_status ?? "") !== "classified") return false;
  if (!visibility.includes("faq_display")) return false;
  if (visibility.includes("internal_only")) return false;
  if ((row.program_scope ?? "").trim()) return false;
  return true;
}

export function knowledgeGroupKey(row: Pick<PublishedKnowledgeArticleRow, "id" | "external_id">): string {
  const externalId = (row.external_id ?? "").trim();
  return externalId || row.id;
}

export function resolvePublishedKnowledgeLocale(
  value: string | null | undefined,
): string | null {
  return matchCustomerActiveLocale(value);
}

function localeRank(locale: string | null | undefined, preferred: string): number {
  const value = resolvePublishedKnowledgeLocale(locale) ?? (locale ?? "").trim().toLowerCase();
  if (preferred && value === preferred) return 1;
  return 0;
}

export function pickPublishedKnowledgeLocale(
  rows: PublishedKnowledgeArticleRow[],
  locale: string,
): PublishedKnowledgeArticleRow | null {
  if (rows.length === 0) return null;
  const preferred = resolvePublishedKnowledgeLocale(locale) ?? locale.trim().toLowerCase();
  return [...rows].sort((left, right) => {
    const localeDelta = localeRank(right.locale, preferred) - localeRank(left.locale, preferred);
    if (localeDelta !== 0) return localeDelta;
    return String(right.updated_at ?? "").localeCompare(String(left.updated_at ?? ""));
  })[0] ?? null;
}
