import "server-only";

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  SALES_GUIDE_ARTICLES,
  SALES_GUIDE_FAQ_IDS,
  SALES_GUIDE_SOURCE_REVISION,
} from "./catalog";
import type { SalesGuideLocalePack } from "./types";

const CONTENT_DIR = join(process.cwd(), "lib/sales-guide/content");

export function listSalesGuideContentLocales(): string[] {
  return readdirSync(CONTENT_DIR)
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.replace(/\.json$/, ""))
    .sort();
}

function packIsComplete(pack: SalesGuideLocalePack): boolean {
  if (pack.sourceRevision !== SALES_GUIDE_SOURCE_REVISION) return false;
  if (pack.publicationState !== "published") return false;
  for (const article of SALES_GUIDE_ARTICLES) {
    const text = pack.articles[article.id];
    if (!text?.title || !text.intro || text.steps.length < 3 || !text.example || !text.next) {
      return false;
    }
  }
  for (const id of SALES_GUIDE_FAQ_IDS) {
    const faq = pack.faq[id];
    if (!faq?.question || !faq.answer || faq.articles.length === 0) return false;
  }
  return true;
}

/** Load a published locale pack. Missing or incomplete packs stay unavailable. */
export function loadSalesGuideLocalePack(locale: string): SalesGuideLocalePack | null {
  const normalized = locale.trim().toLowerCase();
  if (!/^[a-z]{2}(-[a-z0-9]+)?$/.test(normalized)) return null;
  try {
    const raw = readFileSync(join(CONTENT_DIR, `${normalized}.json`), "utf8");
    const pack = JSON.parse(raw) as SalesGuideLocalePack;
    if (pack.locale !== normalized || !packIsComplete(pack)) return null;
    return pack;
  } catch {
    return null;
  }
}
