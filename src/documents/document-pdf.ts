import { existsSync } from 'node:fs';
import PDFDocument from 'pdfkit';
import { cmykArray, rgbArray } from './document-color';
import type { DocumentType } from './document-template.util';

const MM_TO_PT = 72 / 25.4;

export type PdfDocumentData = {
  type: DocumentType;
  widthMm: number;
  heightMm: number;
  isA4: boolean;
  textColor: string;
  backgroundColor: string;
  reservePhoto: boolean;
  schoolName: string;
  schoolNameAr?: string | null;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  photoPath?: string | null;
  mode: 'cmyk' | 'rgb';
  today: string;
  /** Set false only in tests so the colour operators can be inspected. */
  compress?: boolean;
};

const ARABIC_FONT_CANDIDATES = [
  process.env.DOCUMENT_ARABIC_FONT,
  'C:/Windows/Fonts/tahoma.ttf',
  'C:/Windows/Fonts/arial.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
  '/usr/share/fonts/truetype/noto/NotoNaskhArabic-Regular.ttf',
  '/usr/share/fonts/truetype/freefont/FreeSans.ttf',
  '/Library/Fonts/Arial.ttf',
].filter((value): value is string => Boolean(value));

let cachedArabicFont: string | null | undefined;

export function findArabicFont(): string | null {
  if (cachedArabicFont !== undefined) return cachedArabicFont;
  cachedArabicFont =
    ARABIC_FONT_CANDIDATES.find((candidate) => {
      try {
        return existsSync(candidate);
      } catch {
        return false;
      }
    }) ?? null;
  return cachedArabicFont;
}

export function hasArabicFont(): boolean {
  return findArabicFont() !== null;
}

function color(doc: any, hex: string, mode: 'cmyk' | 'rgb', stroke = false) {
  const value = mode === 'cmyk' ? cmykArray(hex) : rgbArray(hex);
  if (stroke) doc.strokeColor(value);
  else doc.fillColor(value);
}

/**
 * Renders a one-page document. In CMYK mode every colour is written with
 * PDFKit's DeviceCMYK colour operators (arrays of 4 percentages), so the PDF
 * carries real ink values instead of an RGB simulation.
 */
export function renderDocumentPdf(data: PdfDocumentData): Promise<Buffer> {
  const width = data.widthMm * MM_TO_PT;
  const height = data.heightMm * MM_TO_PT;
  const doc = new PDFDocument({
    size: [width, height],
    margin: 0,
    autoFirstPage: true,
    compress: data.compress ?? true,
    info: { Title: data.titleEn, Author: data.schoolName },
  });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  color(doc, data.backgroundColor, data.mode);
  doc.rect(0, 0, width, height).fill();

  const margin = data.isA4 ? 48 : 14;
  const contentWidth = width - margin * 2;
  let cursorY = margin;

  // Title bar
  color(doc, data.textColor, data.mode);
  doc.font('Helvetica-Bold').fontSize(data.isA4 ? 20 : 13);
  doc.text(data.titleEn, margin, cursorY, {
    width: contentWidth,
    align: data.isA4 ? 'center' : 'left',
  });
  cursorY = doc.y + 2;

  const arabicFont = findArabicFont();
  if (arabicFont) {
    try {
      doc.registerFont('DocArabic', arabicFont);
      doc.font('DocArabic').fontSize(data.isA4 ? 16 : 11);
      doc.text(reverseForRtl(data.titleAr), margin, cursorY, {
        width: contentWidth,
        align: data.isA4 ? 'center' : 'right',
      });
      cursorY = doc.y + 6;
    } catch {
      // Keep the English title if the font cannot be embedded.
    }
  }

  doc
    .moveTo(margin, cursorY)
    .lineTo(width - margin, cursorY)
    .lineWidth(0.8);
  color(doc, data.textColor, data.mode, true);
  doc.stroke();
  cursorY += 12;

  // Photo placeholder (600x600 source, scaled to fit)
  if (data.reservePhoto) {
    const box = data.isA4 ? 120 : Math.min(contentWidth * 0.32, height * 0.42);
    const x = data.isA4 ? (width - box) / 2 : width - margin - box;
    const y = data.isA4 ? cursorY : margin + 6;
    let drewImage = false;
    if (data.photoPath && existsSync(data.photoPath)) {
      try {
        doc.image(data.photoPath, x, y, {
          fit: [box, box],
          align: 'center',
          valign: 'center',
        });
        drewImage = true;
      } catch {
        drewImage = false;
      }
    }
    if (!drewImage) {
      color(doc, data.textColor, data.mode, true);
      doc.lineWidth(0.8).rect(x, y, box, box).stroke();
    }
    if (data.isA4) cursorY = y + box + 14;
    else cursorY = y + box + 8;
  }

  // Body text: English then Arabic. The Arabic block is right-aligned and
  // laid out right-to-left when an Arabic-capable font is available.
  const bodyX = data.isA4 ? margin : margin;
  const bodyWidth = data.isA4
    ? contentWidth
    : contentWidth -
      (data.reservePhoto
        ? Math.min(contentWidth * 0.32, height * 0.42) + 8
        : 0);

  color(doc, data.textColor, data.mode);
  doc.font('Helvetica').fontSize(data.isA4 ? 12 : 8.5);
  doc.text(data.bodyEn, bodyX, cursorY, {
    width: bodyWidth,
    align: data.isA4 ? 'left' : 'left',
    lineGap: 3,
  });
  let afterEn = doc.y + (data.isA4 ? 10 : 5);

  if (arabicFont) {
    try {
      doc.font('DocArabic').fontSize(data.isA4 ? 12 : 8.5);
      doc.text(reverseForRtl(data.bodyAr), bodyX, afterEn, {
        width: data.isA4 ? contentWidth : contentWidth,
        align: data.isA4 ? 'right' : 'right',
        lineGap: 3,
      });
      afterEn = doc.y + 6;
    } catch {
      // Ignore Arabic block when font embedding fails.
    }
  }

  // Footer
  const footerY = height - margin - (data.isA4 ? 12 : 8);
  if (footerY > afterEn) {
    color(doc, data.textColor, data.mode);
    doc.font('Helvetica').fontSize(data.isA4 ? 9 : 6.5);
    doc.text(
      `${data.schoolName}${data.schoolNameAr ? ` · ${data.schoolNameAr}` : ''} · ${data.today}`,
      margin,
      footerY,
      {
        width: contentWidth,
        align: 'center',
      },
    );
  }

  doc.end();
  return done;
}

/**
 * PDFKit writes glyphs left-to-right from the first character. Reversing the
 * string gives visual right-to-left order for the simple standard fonts.
 */
function reverseForRtl(value: string): string {
  return Array.from(value).reverse().join('');
}
