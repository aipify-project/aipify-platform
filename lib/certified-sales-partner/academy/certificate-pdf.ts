/**
 * Server-only Unicode PDF builder for CSP academy certificates.
 * Do not import from client components — uses node:fs, pdf-lib, and qrcode.
 *
 * A4 landscape 297×210 mm (842×595 pt). Approved Aipify Academy presentation:
 * purple/blue frame, diagonal corners, Certificate of Achievement, gold/purple seal.
 * QR resolves the canonical public verification URL. Same certificate id on reprint.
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
const MARGIN = 36;
const CONTENT_MAX = 560;

const INK = rgb(0.118, 0.137, 0.216);
const MUTED = rgb(0.38, 0.44, 0.54);
const BRAND = rgb(0.486, 0.227, 0.929);
const BRAND_DEEP = rgb(0.31, 0.18, 0.66);
const BLUE = rgb(0.39, 0.4, 0.95);
const GOLD = rgb(0.76, 0.6, 0.18);
const GOLD_SOFT = rgb(0.93, 0.82, 0.45);
const PAPER = rgb(0.995, 0.992, 0.985);
const WHITE = rgb(1, 1, 1);
const RIBBON = rgb(0.42, 0.22, 0.78);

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

/** pdf-lib SVG paths flip Y; keep drawing in PDF coordinates. */
function drawPdfPolygon(
  page: PDFPage,
  points: Array<[number, number]>,
  color: ReturnType<typeof rgb>,
): void {
  if (points.length < 3) return;
  const path = points
    .map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x} ${PAGE_HEIGHT - y}`)
    .join(" ");
  page.drawSvgPath(`${path} Z`, {
    x: 0,
    y: PAGE_HEIGHT,
    color,
    borderWidth: 0,
  });
}

function drawAcademyFrame(page: PDFPage): void {
  page.drawRectangle({ x: 0, y: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT, color: PAPER });
  page.drawRectangle({
    x: 18,
    y: 18,
    width: PAGE_WIDTH - 36,
    height: PAGE_HEIGHT - 36,
    borderColor: BRAND,
    borderWidth: 8,
    color: WHITE,
  });
  page.drawRectangle({
    x: 30,
    y: 30,
    width: PAGE_WIDTH - 60,
    height: PAGE_HEIGHT - 60,
    borderColor: BLUE,
    borderWidth: 1.4,
  });
  page.drawRectangle({
    x: 36,
    y: 36,
    width: PAGE_WIDTH - 72,
    height: PAGE_HEIGHT - 72,
    borderColor: BRAND_DEEP,
    borderWidth: 0.7,
  });

  const corners: Array<[number, number, number, number, number, number]> = [
    [18, PAGE_HEIGHT - 18, 78, PAGE_HEIGHT - 18, 18, PAGE_HEIGHT - 78],
    [PAGE_WIDTH - 18, PAGE_HEIGHT - 18, PAGE_WIDTH - 78, PAGE_HEIGHT - 18, PAGE_WIDTH - 18, PAGE_HEIGHT - 78],
    [18, 18, 78, 18, 18, 78],
    [PAGE_WIDTH - 18, 18, PAGE_WIDTH - 78, 18, PAGE_WIDTH - 18, 78],
  ];
  for (const [x1, y1, x2, y2, x3, y3] of corners) {
    drawPdfPolygon(page, [
      [x1, y1],
      [x2, y2],
      [x3, y3],
    ], BRAND);
    drawPdfPolygon(page, [
      [x1, y1],
      [(x1 + x2) / 2, (y1 + y2) / 2],
      [(x1 + x3) / 2, (y1 + y3) / 2],
    ], GOLD);
  }
}

function drawLaurel(page: PDFPage, cx: number, cy: number, side: 1 | -1): void {
  for (let i = 0; i < 7; i += 1) {
    const t = i / 6;
    const x = cx + side * (18 + t * 16);
    const y = cy - 22 + t * 46;
    page.drawEllipse({
      x,
      y,
      xScale: 5.2,
      yScale: 2.4,
      color: GOLD_SOFT,
      borderColor: GOLD,
      borderWidth: 0.6,
      rotate: { type: "degrees", angle: side * (28 - i * 8) },
    });
  }
}

function drawAcademySeal(
  page: PDFPage,
  font: PDFFont,
  label: string,
  cx: number,
  cy: number,
): void {
  drawLaurel(page, cx - 34, cy, -1);
  drawLaurel(page, cx + 34, cy, 1);
  page.drawCircle({ x: cx, y: cy, size: 34, color: GOLD_SOFT, borderColor: GOLD, borderWidth: 2.2 });
  page.drawCircle({
    x: cx,
    y: cy,
    size: 27,
    color: BRAND,
    borderColor: GOLD,
    borderWidth: 1.2,
  });
  page.drawCircle({
    x: cx,
    y: cy,
    size: 22,
    color: WHITE,
    borderColor: GOLD_SOFT,
    borderWidth: 0.8,
  });
  const sealSize = fitSize(label, font, 7.2, 5.5, 38);
  const width = font.widthOfTextAtSize(label, sealSize);
  page.drawText(label, {
    x: cx - width / 2,
    y: cy - sealSize / 3,
    size: sealSize,
    font,
    color: BRAND_DEEP,
  });
  drawPdfPolygon(
    page,
    [
      [cx - 16, cy - 28],
      [cx - 8, cy - 62],
      [cx, cy - 34],
      [cx + 8, cy - 62],
      [cx + 16, cy - 28],
    ],
    RIBBON,
  );
}

async function embedQrPng(pdfDoc: PDFDocument, verifyUrl: string) {
  const png = await QRCode.toBuffer(verifyUrl, {
    type: "png",
    width: 180,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#1e2337", light: "#ffffff" },
  });
  return pdfDoc.embedPng(png);
}

async function drawIssuerHeader(
  pdfDoc: PDFDocument,
  page: PDFPage,
  meta: CspCertificateMeta,
  bold: PDFFont,
): Promise<number> {
  const logoName = meta.logoAssetName?.trim() || null;
  const allowAipifyLogo = meta.issuerKind !== "company";
  let drewLogo = false;
  if (logoName && (allowAipifyLogo || logoName !== "aipify-logo-dark.png")) {
    try {
      const logo = await pdfDoc.embedPng(loadAsset(logoName));
      const logoWidth = 118;
      const logoHeight = (logo.height / logo.width) * logoWidth;
      page.drawImage(logo, {
        x: (PAGE_WIDTH - logoWidth) / 2,
        y: PAGE_HEIGHT - 78 - logoHeight,
        width: logoWidth,
        height: logoHeight,
      });
      drewLogo = true;
      return PAGE_HEIGHT - 86 - logoHeight;
    } catch {
      drewLogo = false;
    }
  }
  if (!drewLogo && meta.issuerKind === "company") {
    const remote = await loadCompanyCertificateLogo(meta.logoUrl);
    if (remote) {
      try {
        const logo = remote.kind === "png" ? await pdfDoc.embedPng(remote.bytes) : await pdfDoc.embedJpg(remote.bytes);
        const logoWidth = 118;
        const logoHeight = Math.min(52, (logo.height / logo.width) * logoWidth);
        page.drawImage(logo, {
          x: (PAGE_WIDTH - logoWidth) / 2,
          y: PAGE_HEIGHT - 78 - logoHeight,
          width: logoWidth,
          height: logoHeight,
        });
        return PAGE_HEIGHT - 86 - logoHeight;
      } catch {
        drewLogo = false;
      }
    }
  }
  // Issuer name is already in the Academy brand line above.
  return PAGE_HEIGHT - 92;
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
  drawAcademyFrame(page);

  const academyBrand = meta.issuerKind === "company" ? meta.issuer : "Aipify Academy";
  drawCentered(page, academyBrand, 11, bold, PAGE_HEIGHT - 62, BRAND);

  const headerBottom = await drawIssuerHeader(pdfDoc, page, meta, bold);
  drawAcademySeal(page, bold, copy.certifiedSeal, PAGE_WIDTH - 92, PAGE_HEIGHT - 118);

  let y = headerBottom - 22;
  y = drawCentered(page, copy.title, 28, bold, y, INK) - 2;
  y = drawCentered(page, copy.partnerTitle, 12, regular, y, MUTED) - 12;
  y = drawCentered(page, copy.certifiesThat, 12, regular, y, MUTED) - 6;

  const nameSize = fitSize(meta.fullName, bold, 30, 14, CONTENT_MAX);
  y = drawCentered(page, meta.fullName, nameSize, bold, y, INK) - 8;

  y = drawCentered(page, copy.completedAssessment, 12, regular, y, MUTED) - 2;
  y = drawCentered(page, copy.productName, 18, bold, y, BRAND) - 2;
  y = drawCentered(page, meta.productLabel, 10, regular, y, MUTED) - 12;

  const dateLine = `${copy.datePassed}: ${passedLabel}`;
  y = drawCentered(page, dateLine, 11, regular, y, INK) - 2;

  const issuerLine = `${copy.issuedBy} ${meta.issuer} · ${copy.orgNumberLabel} ${meta.orgNumber} · ${meta.country}`;
  const issuerSize = fitSize(issuerLine, regular, 10, 7, CONTENT_MAX);
  y = drawCentered(page, issuerLine, issuerSize, regular, y, MUTED) - 8;

  const refLine = `${copy.certificateId}: ${displayRef}`;
  y = drawCentered(page, refLine, 10, bold, y, INK) - 1;
  const fullIdSize = fitSize(meta.certificateId, regular, 8, 6, CONTENT_MAX - 80);
  y = drawCentered(page, meta.certificateId, fullIdSize, regular, y, MUTED) - 6;

  const qrSize = 74;
  const qrX = PAGE_WIDTH - MARGIN - 28 - qrSize;
  const qrY = MARGIN + 16;
  page.drawRectangle({
    x: qrX - 6,
    y: qrY - 6,
    width: qrSize + 12,
    height: qrSize + 12,
    color: WHITE,
    borderColor: BRAND,
    borderWidth: 0.8,
  });
  page.drawImage(qr, { x: qrX, y: qrY, width: qrSize, height: qrSize });

  const verifyMax = PAGE_WIDTH - MARGIN - 40 - qrSize - 20;
  page.drawText(copy.verify, {
    x: MARGIN + 20,
    y: qrY + qrSize - 12,
    size: 9,
    font: regular,
    color: MUTED,
  });
  const urlSize = fitSize(verifyUrl, regular, 7.5, 6, verifyMax);
  const urlLines = wrapText(verifyUrl, regular, urlSize, verifyMax);
  let urlY = qrY + qrSize - 26;
  for (const line of urlLines) {
    page.drawText(line, {
      x: MARGIN + 20,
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
