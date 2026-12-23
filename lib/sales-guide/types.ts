export type SalesGuideArticleText = {
  title: string;
  summary: string;
  synonyms: string[];
  intro: string;
  steps: string[];
  example: string;
  questions: string[];
  mistakes: string[];
  next: string;
};

export type SalesGuideFaqText = {
  question: string;
  answer: string;
  articles: string[];
};

export type SalesGuideLocalePack = {
  locale: string;
  sourceLocale: "no";
  sourceRevision: string;
  publicationState: "published";
  reviewState: "reviewed";
  articles: Record<string, SalesGuideArticleText>;
  faq: Record<string, SalesGuideFaqText>;
};
