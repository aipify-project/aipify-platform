export const DOCUMENT_UPLOAD_ACCEPT =
  ".pdf,.docx,.xlsx,.csv,.pptx,.txt,application/pdf,text/csv,text/plain";

export const DOCUMENT_UPLOAD_MAX_BYTES = 8 * 1024 * 1024;

const FILE_TYPES = new Set(["pdf", "docx", "xlsx", "csv", "pptx", "txt"]);

export type PreparedDocumentUpload =
  | {
      ok: true;
      title: string;
      fileType: string;
      description: string;
      fileName: string;
    }
  | {
      ok: false;
      reason: "unsupported" | "too_large";
    };

export function documentFileTypeFromName(fileName: string): string | null {
  const ext = fileName.split(".").pop()?.trim().toLowerCase() ?? "";
  return FILE_TYPES.has(ext) ? ext : null;
}

export function sanitizeDocumentFileName(fileName: string): string {
  return fileName.replace(/[/\\]/g, "").trim().slice(0, 200);
}

export function isAllowedDocumentFileType(fileType: string): boolean {
  return FILE_TYPES.has(fileType.trim().toLowerCase());
}

function looksLikePdf(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  );
}

function looksLikeZip(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
}

function looksLikeText(bytes: Uint8Array): boolean {
  const sample = bytes.slice(0, 512);
  return sample.every((byte) => byte === 9 || byte === 10 || byte === 13 || byte >= 32);
}

export async function prepareDocumentUpload(file: File): Promise<PreparedDocumentUpload> {
  const fileName = sanitizeDocumentFileName(file.name);
  const fileType = documentFileTypeFromName(fileName);
  if (!fileType) return { ok: false, reason: "unsupported" };
  if (file.size > DOCUMENT_UPLOAD_MAX_BYTES) return { ok: false, reason: "too_large" };

  const buffer = new Uint8Array(await file.arrayBuffer());
  if (fileType === "pdf" && !looksLikePdf(buffer)) return { ok: false, reason: "unsupported" };
  if ((fileType === "docx" || fileType === "xlsx" || fileType === "pptx") && !looksLikeZip(buffer)) {
    return { ok: false, reason: "unsupported" };
  }
  if ((fileType === "csv" || fileType === "txt") && !looksLikeText(buffer)) {
    return { ok: false, reason: "unsupported" };
  }

  let description = `${fileName} · ${fileType.toUpperCase()} · ${file.size} B`;
  if (fileType === "csv" || fileType === "txt") {
    const text = new TextDecoder("utf-8", { fatal: false }).decode(buffer).trim();
    if (text) description = text.slice(0, 1000);
  }

  const title = fileName.replace(/\.[^.]+$/, "").trim() || fileName;
  return {
    ok: true,
    title: title.slice(0, 200),
    fileType,
    description: description.slice(0, 1000),
    fileName,
  };
}
