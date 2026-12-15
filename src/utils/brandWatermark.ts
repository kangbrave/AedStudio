import type { PDFDocument } from 'pdf-lib';

export const BRAND_WATERMARK_TEXT = 'AED STUDIO | AEDKACRUT';

export const BRAND_TEXT_FOOTER = `\n\n--------------------------------------------------\nDibuat dengan ${BRAND_WATERMARK_TEXT}\n`;

export interface CanvasWatermarkOptions {
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  offsetBottom?: number;
  highContrastBox?: boolean;
  transparentBgOnly?: boolean;
}

/**
 * Stamps a crisp, lightweight "AED STUDIO | AEDKACRUT" watermark
 * onto any 2D Canvas (Images, Videos, GIFs, MP3-to-MP4, Visualizers).
 */
export function stampCanvasWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: CanvasWatermarkOptions = {}
): void {
  if (width < 48 || height < 32) return;

  const minDim = Math.min(width, height);
  const fontSize = Math.max(10, Math.min(22, Math.round(minDim * 0.022)));
  const padX = Math.max(6, Math.round(fontSize * 0.55));
  const padY = Math.max(3, Math.round(fontSize * 0.32));
  const margin = Math.max(8, Math.round(minDim * 0.02));
  const extraBottom = options.offsetBottom ?? 0;

  ctx.save();
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'source-over';
  ctx.font = `600 ${fontSize}px 'Plus Jakarta Sans', Inter, system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const textWidth = ctx.measureText(BRAND_WATERMARK_TEXT).width;
  const boxW = textWidth + padX * 2;
  const boxH = fontSize + padY * 2;

  const pos = options.position ?? 'bottom-right';
  let boxX = width - boxW - margin;
  let boxY = height - boxH - margin - extraBottom;

  if (pos === 'bottom-left') {
    boxX = margin;
    boxY = height - boxH - margin - extraBottom;
  } else if (pos === 'top-right') {
    boxX = width - boxW - margin;
    boxY = margin;
  } else if (pos === 'top-left') {
    boxX = margin;
    boxY = margin;
  }

  boxX = Math.max(4, Math.min(width - boxW - 4, boxX));
  boxY = Math.max(4, Math.min(height - boxH - 4, boxY));

  if (!options.transparentBgOnly) {
    ctx.globalAlpha = options.highContrastBox ? 0.82 : 0.52;
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(boxX, boxY, boxW, boxH, Math.max(4, Math.round(fontSize * 0.35)));
    } else {
      ctx.rect(boxX, boxY, boxW, boxH);
    }
    ctx.fill();

    ctx.globalAlpha = options.highContrastBox ? 0.45 : 0.24;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.globalAlpha = options.transparentBgOnly ? 0.72 : 0.92;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = options.highContrastBox ? 0 : 3;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(BRAND_WATERMARK_TEXT, boxX + padX, boxY + boxH / 2 + 0.5);

  ctx.restore();
}

/**
 * Stamps "AED STUDIO | AEDKACRUT" metadata and subtle page footer watermark
 * onto every page of a PDFDocument before saving.
 */
export async function stampPdfBrandWatermark(pdfDoc: PDFDocument): Promise<void> {
  const { StandardFonts, rgb } = await import('pdf-lib');
  pdfDoc.setCreator(BRAND_WATERMARK_TEXT);
  pdfDoc.setProducer(BRAND_WATERMARK_TEXT);

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();

  for (const page of pages) {
    const { width } = page.getSize();
    const fontSize = Math.max(7, Math.min(9, width * 0.014));
    const textWidth = font.widthOfTextAtSize(BRAND_WATERMARK_TEXT, fontSize);
    const x = Math.max(14, width - textWidth - 18);
    const y = 10;

    page.drawText(BRAND_WATERMARK_TEXT, {
      x,
      y,
      size: fontSize,
      font,
      color: rgb(0.32, 0.42, 0.55),
      opacity: 0.62
    });
  }
}

/**
 * Creates a standards-compliant ~110-byte ID3v2.3 header embedding
 * "AED STUDIO | AEDKACRUT" into generated MP3 files with near-zero RAM.
 */
export function createId3v2BrandTag(): Uint8Array {
  const encodeAscii = (str: string): number[] => {
    const out: number[] = [];
    for (let i = 0; i < str.length; i++) {
      out.push(str.charCodeAt(i) & 0x7f);
    }
    return out;
  };

  const makeTextFrame = (frameId: string, text: string): number[] => {
    const payload = [0x00, ...encodeAscii(text)]; // 0x00 = ISO-8859-1 encoding
    const len = payload.length;
    return [
      ...encodeAscii(frameId),
      (len >> 24) & 0xff,
      (len >> 16) & 0xff,
      (len >> 8) & 0xff,
      len & 0xff,
      0x00,
      0x00,
      ...payload
    ];
  };

  const frames = [
    ...makeTextFrame('TENC', BRAND_WATERMARK_TEXT),
    ...makeTextFrame('TIT3', BRAND_WATERMARK_TEXT)
  ];

  const size = frames.length;
  // ID3v2 synchsafe 28-bit integer
  const synchSafe = [
    (size >> 21) & 0x7f,
    (size >> 14) & 0x7f,
    (size >> 7) & 0x7f,
    size & 0x7f
  ];

  return new Uint8Array([
    0x49, 0x44, 0x33, // "ID3"
    0x03, 0x00,       // v2.3.0
    0x00,             // flags
    ...synchSafe,
    ...frames
  ]);
}
