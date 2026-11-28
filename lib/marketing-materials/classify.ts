import type { MarketingMaterialStatus, MarketingMaterialType } from "./constants";

/** Map legacy CSP categories → Master V1 material type. */
export function classifyMaterialType(input: {
  category?: string | null;
  mimeHint?: string | null;
  assetPath?: string | null;
  materialType?: string | null;
}): MarketingMaterialType {
  const explicit = (input.materialType || "").trim().toLowerCase();
  if (explicit === "banner" || explicit === "link" || explicit === "file" || explicit === "email") {
    return explicit;
  }

  const category = (input.category || "").trim().toLowerCase();
  if (
    category === "email" ||
    category === "email_templates" ||
    category === "emails" ||
    category === "signatures"
  ) {
    return "email";
  }
  if (category === "link" || category === "links" || category === "landing") {
    return "link";
  }
  if (
    category === "banner" ||
    category === "banners" ||
    category === "social" ||
    category === "product_images"
  ) {
    return "banner";
  }
  if (
    category === "file" ||
    category === "files" ||
    category === "pdf_sheets" ||
    category === "logos"
  ) {
    return "file";
  }

  const mime = (input.mimeHint || "").toLowerCase();
  if (mime.startsWith("image/")) return "banner";
  if (mime.includes("pdf") || mime.includes("presentation")) return "file";
  if (mime.startsWith("text/")) return "email";

  const path = (input.assetPath || "").toLowerCase();
  if (/\.(png|jpe?g|webp|gif)(\?|$)/.test(path)) return "banner";
  if (/\.(pdf|pptx?|docx?)(\?|$)/.test(path)) return "file";

  return "file";
}

/** Derive Master status from CSP published/withdrawn flags (+ optional status column). */
export function classifyMaterialStatus(input: {
  status?: string | null;
  published?: boolean | null;
  withdrawnAt?: string | null;
}): MarketingMaterialStatus {
  const explicit = (input.status || "").trim().toLowerCase();
  if (
    explicit === "draft" ||
    explicit === "approved" ||
    explicit === "published" ||
    explicit === "withdrawn"
  ) {
    return explicit;
  }
  if (input.withdrawnAt) return "withdrawn";
  if (input.published === true) return "published";
  return "draft";
}

export function formatLabelFromPath(assetPath: string | null | undefined): string | null {
  if (!assetPath) return null;
  const match = assetPath.toLowerCase().match(/\.([a-z0-9]+)(?:\?|$)/);
  return match ? match[1].toUpperCase() : null;
}
