/**
 * Server-only Unicode PDF builder for CSP academy certificates.
 * Do not import from client components — uses node:fs, pdf-lib, and qrcode.
 *
 * A4 landscape 297×210 mm (842×595 pt). Restrained gold double border; issuer logo;
 * QR resolves the canonical public verification URL.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import {
  buildCertificateVerifyUrl,
  certificatePdfCopy,
  formatCertificateDisplayRef,
  toPdfSafeText,
  type CspCertificateMeta,
} from "./certificate";
import { loadCompanyCertificateLogo } from "./certificate-logo";
import { formatExamPassedAtDisplay } from "./exam-result-display";

const ASSETS_DIR = join(
  /* turbopackIgnore: true */ process.cwd(),
  "lib/certified-sales-partner/academy/assets",
);

/** A4 landscape in PDF points (1 pt = 1/72 in). */
const PAGE_WIDTH = 842;
const PAGE_HEIGHT = 595;
const MARGIN = 36; // >= 10 mm (~28.3 pt); use 36 for print-safe essentials
const CONTENT_MAX = 560;

const INK = rgb(0.118, 0.137, 0.216);
const MUTED = rgb(0.38, 0.44, 0.54);
const BRAND = rgb(0.486, 0.227, 0.929);
const GOLD = rgb(0.72, 0.58, 0.2);
const GOLD_SOFT = rgb(0.88, 0.76, 0.42);
const PAPER = rgb(0.988, 0.984, 0.973); // ivory
const PAPER_INNER = rgb(1, 1, 1);

function loadAsset(name: string): Uint8Array {
  return new Uint8Array(readFileSync(join(ASSETS_DIR, name)));
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const normalized = toPdfSafeText(text).trim();
  if (!normalized) return [];
  const words = normalized.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    if (font.widthOfTextAtSize(word, size) <= maxWidth) {
      current = word;
    } else {
      let chunk = "";
      for (const ch of word) {
        const next = chunk + ch;
        if (font.widthOfTextAtSize(next, size) <= maxWidth) chunk = next;
        else {
          if (chunk) lines.push(chunk);
          chunk = ch;
        }
      }
      current = chunk;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function fitSize(
  text: string,
  font: PDFFont,
  preferred: number,
  min: number,
  maxWidth: number,
): number {
  let size = preferred;
  while (size > min && font.widthOfTextAtSize(toPdfSafeText(text), size) > maxWidth) {
    size -= 0.5;
  }
  return size;
}

function drawCentered(
  page: PDFPage,
  text: string,
  size: number,
  font: PDFFont,
  y: number,
  color = INK,
  maxWidth = CONTENT_MAX,
): number {
  const lines = wrapText(text, font, size, maxWidth);
  let cursor = y;
  for (const line of lines) {
    const width = font.widthOfTextAtSize(line, size);
    page.drawText(line, {
      x: Math.max(MARGIN + 20, (PAGE_WIDTH - width) / 2),
      y: cursor,
      size,
      font,
      color,
    });
    cursor -= size + 5;
  }
  return cursor;
}

function drawGoldSeal(
  page: PDFPage,
  font: PDFFont,
  label: string,
  cx: number,
  cy: number,
): void {
  const outer = 52;
  page.drawCircle({ x: cx, y: cy, size: outer, color: GOLD_SOFT, borderColor: GOLD, borderWidth: 2 });
  page.drawCircle({
    x: cx,
    y: cy,
    size: outer - 7,
    borderColor: GOLD,
    borderWidth: 1.1,
    color: PAPER_INNER,
  });
  page.drawCircle({ x: cx, y: cy, size: outer - 14, borderColor: GOLD, borderWidth: 0.75 });

  const sealSize = fitSize(label, font, 8.5, 6, outer * 1.5);
  const width = font.widthOfTextAtSize(label, sealSize);
  page.drawText(label, {
    x: cx - width / 2,
    y: cy - sealSize / 3,
    size: sealSize,
    font,
    color: GOLD,
  });
}

async function embedQrPng(pdfDoc: PDFDocument, verifyUrl: string) {
  const png = await QRCode.toBuffer(verifyUrl, {
    type: "png",
    width: 160,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#1e2337", light: "#ffffff" },
  });
  return pdfDoc.embedPng(png);
}

/**
 * Premium A4 landscape certificate PDF.
 * Validity / id / verify contracts unchanged — visual + QR + recipient text only.
 */
export async function buildCertificatePdfText(meta: CspCertificateMeta): Promise<Uint8Array> {
  const localizedCopy = certificatePdfCopy(
    meta.locale,
    meta.productId === "kompis_web" ||
      meta.productId === "kompis_bedrift" ||
      meta.productId === "sales_partner"
      ? meta.productId
      : "kompis_web",
  );
  const copy = {
    ...localizedCopy,
    productName: meta.productName,
    orgNumberLabel:
      meta.issuerKind !== "company" && meta.locale === "da" ? "Org.nr." : localizedCopy.orgNumberLabel,
  };
  const verifyUrl = buildCertificateVerifyUrl(meta.verifyPath);
  const displayRef = formatCertificateDisplayRef(meta.certificateId);
  const passedLabel = formatExamPassedAtDisplay(meta.passedAt, meta.locale);

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const regular = await pdfDoc.embedFont(loadAsset("NotoSans-Regular.ttf"), { subset: true });
  const bold = await pdfDoc.embedFont(loadAsset("NotoSans-Bold.ttf"), { subset: true });
  const qr = await embedQrPng(pdfDoc, verifyUrl);

  const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

  page.drawRectangle({
    x: 0,
    y: 0,
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
    color: PAPER,
  });

  // Thin gold double border — print-safe inset
  page.drawRectangle({
    x: MARGIN - 6,
    y: MARGIN - 6,
    width: PAGE_WIDTH - (MARGIN - 6) * 2,
    height: PAGE_HEIGHT - (MARGIN - 6) * 2,
    borderColor: GOLD,
    borderWidth: 1.6,
    color: PAPER_INNER,
  });
  page.drawRectangle({
    x: MARGIN,
    y: MARGIN,
    width: PAGE_WIDTH - MARGIN * 2,
    height: PAGE_HEIGHT - MARGIN * 2,
    borderColor: GOLD_SOFT,
    borderWidth: 0.9,
  });

  // Small brand accent line (not a heavy purple frame stack)
  page.drawRectangle({
    x: PAGE_WIDTH / 2 - 48,
    y: PAGE_HEIGHT - MARGIN - 14,
    width: 96,
    height: 2.5,
    color: BRAND,
  });

  // Platform courses use the official Aipify logo. Company issuers use their asset when
  // provided; otherwise a text-only issuer header (never substitute Aipify logo).
  let headerBottom = PAGE_HEIGHT - MARGIN - 28;
  const logoName = meta.logoAssetName?.trim() || null;
  const allowAipifyLogo = meta.issuerKind !== "company";
  let drewLogo = false;
  if (logoName && (allowAipifyLogo || logoName !== "aipify-logo-dark.png")) {
    try {
      const logo = await pdfDoc.embedPng(loadAsset(logoName));
      const logoWidth = 128;
      const logoHeight = (logo.height / logo.width) * logoWidth;
      page.drawImage(logo, {
        x: (PAGE_WIDTH - logoWidth) / 2,
        y: PAGE_HEIGHT - MARGIN - 28 - logoHeight,
        width: logoWidth,
        height: logoHeight,
      });
      headerBottom = PAGE_HEIGHT - MARGIN - 28 - logoHeight;
      drewLogo = true;
    } catch {
      drewLogo = false;
    }
  }
  if (!drewLogo && meta.issuerKind === "company") {
    const remote = await loadCompanyCertificateLogo(meta.logoUrl);
    if (remote) {
      try {
        const logo = remote.kind === "png" ? await pdfDoc.embedPng(remote.bytes) : await pdfDoc.embedJpg(remote.bytes);
        const logoWidth = 128;
        const logoHeight = Math.min(56, (logo.height / logo.width) * logoWidth);
        page.drawImage(logo, {
          x: (PAGE_WIDTH - logoWidth) / 2,
          y: PAGE_HEIGHT - MARGIN - 28 - logoHeight,
          width: logoWidth,
          height: logoHeight,
        });
        headerBottom = PAGE_HEIGHT - MARGIN - 28 - logoHeight;
        drewLogo = true;
      } catch {
        drewLogo = false;
      }
    }
  }
  if (!drewLogo) {
    headerBottom = drawCentered(page, meta.issuer, 14, bold, PAGE_HEIGHT - MARGIN - 40, INK);
  }

  drawGoldSeal(page, bold, copy.certifiedSeal, PAGE_WIDTH - MARGIN - 58, PAGE_HEIGHT - MARGIN - 70);

  let y = headerBottom - 28;
  y = drawCentered(page, copy.title, 28, bold, y, INK) - 2;
  y = drawCentered(page, copy.partnerTitle, 12, regular, y, MUTED) - 14;
  y = drawCentered(page, copy.certifiesThat, 12, regular, y, MUTED) - 6;

  const nameSize = fitSize(meta.fullName, bold, 28, 14, CONTENT_MAX);
  y = drawCentered(page, meta.fullName, nameSize, bold, y, INK) - 8;

  y = drawCentered(page, copy.completedAssessment, 12, regular, y, MUTED) - 2;
  y = drawCentered(page, copy.productName, 18, bold, y, BRAND) - 2;
  y = drawCentered(page, meta.productLabel, 10, regular, y, MUTED) - 14;

  const dateLine = `${copy.datePassed}: ${passedLabel}`;
  y = drawCentered(page, dateLine, 11, regular, y, INK) - 2;

  const issuerLine = `${copy.issuedBy} ${meta.issuer} · ${copy.orgNumberLabel} ${meta.orgNumber} · ${meta.country}`;
  const issuerSize = fitSize(issuerLine, regular, 10, 7, CONTENT_MAX);
  y = drawCentered(page, issuerLine, issuerSize, regular, y, MUTED) - 8;

  const refLine = `${copy.certificateId}: ${displayRef}`;
  y = drawCentered(page, refLine, 10, bold, y, INK) - 1;
  const fullIdSize = fitSize(meta.certificateId, regular, 8, 6, CONTENT_MAX - 80);
  y = drawCentered(page, meta.certificateId, fullIdSize, regular, y, MUTED) - 6;

  const qrSize = 72;
  const qrX = PAGE_WIDTH - MARGIN - 16 - qrSize;
  const qrY = MARGIN + 18;
  page.drawImage(qr, { x: qrX, y: qrY, width: qrSize, height: qrSize });

  const verifyMax = PAGE_WIDTH - MARGIN - 28 - qrSize - 16;
  const verifyLabelSize = 9;
  page.drawText(copy.verify, {
    x: MARGIN + 16,
    y: qrY + qrSize - 12,
    size: verifyLabelSize,
    font: regular,
    color: MUTED,
  });
  const urlSize = fitSize(verifyUrl, regular, 7.5, 6, verifyMax);
  const urlLines = wrapText(verifyUrl, regular, urlSize, verifyMax);
  let urlY = qrY + qrSize - 26;
  for (const line of urlLines) {
    page.drawText(line, {
      x: MARGIN + 16,
      y: urlY,
      size: urlSize,
      font: regular,
      color: MUTED,
    });
    urlY -= urlSize + 3;
  }

  const saved = await pdfDoc.save();
  return saved instanceof Uint8Array ? saved : new Uint8Array(saved);
}
