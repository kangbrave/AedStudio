// Low-RAM PDF & Document Scanner Engine with on-demand dynamic loading of pdf-lib
import {
  BRAND_WATERMARK_TEXT,
  BRAND_TEXT_FOOTER,
  stampPdfBrandWatermark
} from './brandWatermark';

async function loadPdfLib() {
  return import('pdf-lib');
}

function pdfBytesToBlob(pdfBytes: Uint8Array): Blob {
  return new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
}

function sanitizePdfWinAnsi(raw: string): string {
  return raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, ' ');
}

export async function mergePdfs(files: File[]): Promise<{ blob: Blob; url: string; size: number }> {
  if (files.length === 0) throw new Error('Pilih minimal satu file PDF');
  const { PDFDocument } = await loadPdfLib();

  const mergedDoc = await PDFDocument.create();

  for (const file of files) {
    const fileBytes = await file.arrayBuffer();
    const doc = await PDFDocument.load(fileBytes, { updateMetadata: false, ignoreEncryption: true });
    const copiedPages = await mergedDoc.copyPages(doc, doc.getPageIndices());
    for (const page of copiedPages) {
      mergedDoc.addPage(page);
    }
  }

  await stampPdfBrandWatermark(mergedDoc);
  const mergedBytes = await mergedDoc.save();
  const blob = pdfBytesToBlob(mergedBytes);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size
  };
}

function parsePageRanges(rangesStr: string, totalPages: number): number[] {
  const indices = new Set<number>();
  const parts = rangesStr.split(',').map((p) => p.trim());

  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (!isNaN(start) && !isNaN(end)) {
        for (let i = Math.max(1, start); i <= Math.min(totalPages, end); i++) {
          indices.add(i - 1);
        }
      }
    } else {
      const page = parseInt(part, 10);
      if (!isNaN(page) && page >= 1 && page <= totalPages) {
        indices.add(page - 1);
      }
    }
  }

  return Array.from(indices).sort((a, b) => a - b);
}

export async function splitPdf(file: File, pageRange: string): Promise<{ blob: Blob; url: string; size: number; pageCount: number }> {
  const { PDFDocument } = await loadPdfLib();
  const fileBytes = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(fileBytes, { updateMetadata: false, ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();

  const selectedIndices = pageRange.trim() ? parsePageRanges(pageRange, totalPages) : [0];
  if (selectedIndices.length === 0) throw new Error('Tidak ada halaman valid yang dipilih');

  const newDoc = await PDFDocument.create();
  const copiedPages = await newDoc.copyPages(srcDoc, selectedIndices);
  copiedPages.forEach((page) => newDoc.addPage(page));

  await stampPdfBrandWatermark(newDoc);
  const pdfBytes = await newDoc.save();
  const blob = pdfBytesToBlob(pdfBytes);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size,
    pageCount: selectedIndices.length
  };
}

export async function imagesToPdf(imageFiles: File[]): Promise<{ blob: Blob; url: string; size: number }> {
  if (imageFiles.length === 0) throw new Error('Pilih minimal satu file gambar');
  const { PDFDocument } = await loadPdfLib();

  const pdfDoc = await PDFDocument.create();

  for (const file of imageFiles) {
    const bytes = await file.arrayBuffer();
    let image;
    if (file.type === 'image/png') {
      image = await pdfDoc.embedPng(bytes);
    } else if (file.type === 'image/jpeg' || file.type === 'image/jpg') {
      image = await pdfDoc.embedJpg(bytes);
    } else {
      const { fileToImage, canvasToBlob } = await import('./imageProcessor');
      const img = await fileToImage(file);
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0);
      }
      const jpgBlob = await canvasToBlob(c, 'image/jpeg', 0.9, { skip: true });
      c.width = 0;
      c.height = 0;
      image = await pdfDoc.embedJpg(await jpgBlob.arrayBuffer());
    }

    const page = pdfDoc.addPage([image.width, image.height]);
    page.drawImage(image, {
      x: 0,
      y: 0,
      width: image.width,
      height: image.height
    });
  }

  await stampPdfBrandWatermark(pdfDoc);
  const pdfBytes = await pdfDoc.save();
  const blob = pdfBytesToBlob(pdfBytes);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size
  };
}

export interface ScanPdfOptions {
  mode: 'bw-crisp' | 'magic-color' | 'grayscale' | 'original';
  paperSize: 'a4' | 'f4' | 'auto';
  contrastBoost: number; // 0..100
  addMargin: boolean;
}

/**
 * Scan Dokumen ke PDF (CamScanner-style Document Enhancement & Multi-Page Low-RAM PDF Builder)
 * Processes 1 photo at a time sequentially and frees canvas RAM immediately after each page!
 */
export async function scanImagesToPdf(
  imageFiles: File[],
  opts: ScanPdfOptions
): Promise<{ blob: Blob; url: string; size: number; pageCount: number }> {
  if (imageFiles.length === 0) throw new Error('Pilih minimal satu foto dokumen untuk di-scan');
  const { PDFDocument, rgb } = await loadPdfLib();
  const { fileToImage, canvasToBlob } = await import('./imageProcessor');

  const pdfDoc = await PDFDocument.create();
  const MAX_SCAN_EDGE = 2000; // Sharp 200+ DPI A4 print quality while keeping RGBA buffer < 12 MB per page

  for (const file of imageFiles) {
    const img = await fileToImage(file);
    const srcW = img.naturalWidth || img.width || 1200;
    const srcH = img.naturalHeight || img.height || 1600;
    const scale = Math.min(1, MAX_SCAN_EDGE / Math.max(srcW, srcH));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;

    let jpgBytes: ArrayBuffer;
    try {
      const ctx = canvas.getContext('2d', { willReadFrequently: opts.mode !== 'original' });
      if (!ctx) throw new Error('Kanvas scan tidak tersedia');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      if (opts.mode !== 'original') {
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        const boost = 1 + (opts.contrastBoost / 100) * 1.35;
        const threshold = 192 - Math.round((opts.contrastBoost - 50) * 0.45);

        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const lum = r * 0.299 + g * 0.587 + b * 0.114;

          if (opts.mode === 'bw-crisp') {
            // Whiten paper background & sharpen dark ink strokes
            let v: number;
            if (lum > threshold) {
              v = 255;
            } else if (lum < threshold * 0.52) {
              v = Math.max(0, (lum - 25) * 0.35);
            } else {
              const norm = (lum - threshold * 0.52) / Math.max(1, threshold * 0.48);
              v = Math.round(norm * norm * 255);
            }
            d[i] = d[i + 1] = d[i + 2] = v;
          } else if (opts.mode === 'grayscale') {
            let gVal = (lum - 128) * boost + 138;
            if (gVal > 236) gVal = 255;
            d[i] = d[i + 1] = d[i + 2] = gVal < 0 ? 0 : gVal > 255 ? 255 : gVal;
          } else if (opts.mode === 'magic-color') {
            // Whiten gray paper shadows while preserving stamp/signature saturation
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const chroma = maxC - minC;
            if (lum > threshold && chroma < 26) {
              d[i] = d[i + 1] = d[i + 2] = 255;
            } else {
              const nr = (r - 122) * boost + 134;
              const ng = (g - 122) * boost + 134;
              const nb = (b - 122) * boost + 134;
              d[i] = nr < 0 ? 0 : nr > 255 ? 255 : nr;
              d[i + 1] = ng < 0 ? 0 : ng > 255 ? 255 : ng;
              d[i + 2] = nb < 0 ? 0 : nb > 255 ? 255 : nb;
            }
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      const jpgBlob = await canvasToBlob(canvas, 'image/jpeg', 0.88, { skip: true });
      jpgBytes = await jpgBlob.arrayBuffer();
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }

    const embedded = await pdfDoc.embedJpg(jpgBytes);
    let pageW = embedded.width;
    let pageH = embedded.height;

    if (opts.paperSize === 'a4') {
      const isLandscape = w > h * 1.12;
      pageW = isLandscape ? 841.89 : 595.28;
      pageH = isLandscape ? 595.28 : 841.89;
    } else if (opts.paperSize === 'f4') {
      const isLandscape = w > h * 1.12;
      pageW = isLandscape ? 935.43 : 612;
      pageH = isLandscape ? 612 : 935.43;
    }

    const page = pdfDoc.addPage([pageW, pageH]);
    page.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: rgb(1, 1, 1) });

    const pad = opts.addMargin ? Math.round(Math.min(pageW, pageH) * 0.04) : 0;
    const availW = pageW - pad * 2;
    const availH = pageH - pad * 2 - 14;
    const fitScale = Math.min(availW / embedded.width, availH / embedded.height);
    const drawW = embedded.width * fitScale;
    const drawH = embedded.height * fitScale;

    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: 14 + (availH - drawH) / 2 + pad,
      width: drawW,
      height: drawH
    });
  }

  await stampPdfBrandWatermark(pdfDoc);
  const pdfBytes = await pdfDoc.save();
  const blob = pdfBytesToBlob(pdfBytes);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size,
    pageCount: pdfDoc.getPageCount()
  };
}

export async function rotatePdf(file: File, angleDegrees: number): Promise<{ blob: Blob; url: string; size: number }> {
  const { PDFDocument, degrees } = await loadPdfLib();
  const fileBytes = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(fileBytes, { updateMetadata: false, ignoreEncryption: true });
  const pages = pdfDoc.getPages();

  for (const page of pages) {
    const currentRotation = page.getRotation().angle;
    page.setRotation(degrees((currentRotation + angleDegrees) % 360));
  }

  await stampPdfBrandWatermark(pdfDoc);
  const pdfBytes = await pdfDoc.save();
  const blob = pdfBytesToBlob(pdfBytes);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size
  };
}

export async function watermarkPdf(file: File, watermarkText: string, opacity: number = 0.25): Promise<{ blob: Blob; url: string; size: number }> {
  const { PDFDocument, StandardFonts, rgb, degrees } = await loadPdfLib();
  const fileBytes = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(fileBytes, { updateMetadata: false, ignoreEncryption: true });
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages = pdfDoc.getPages();
  const safeWatermark = sanitizePdfWinAnsi(watermarkText || 'CONFIDENTIAL').trim() || 'CONFIDENTIAL';

  for (const page of pages) {
    const { width, height } = page.getSize();
    const textSize = Math.min(width, height) / 11;
    const textWidth = font.widthOfTextAtSize(safeWatermark, textSize);

    page.drawText(safeWatermark, {
      x: width / 2 - textWidth / 2,
      y: height / 2,
      size: textSize,
      font,
      color: rgb(0.3, 0.3, 0.4),
      opacity: Math.max(0.1, Math.min(0.9, opacity)),
      rotate: degrees(45)
    });
  }

  await stampPdfBrandWatermark(pdfDoc);
  const pdfBytes = await pdfDoc.save();
  const blob = pdfBytesToBlob(pdfBytes);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size
  };
}

export async function getPdfInfo(file: File): Promise<{ pageCount: number; title?: string }> {
  const { PDFDocument } = await loadPdfLib();
  const fileBytes = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(fileBytes, { updateMetadata: false, ignoreEncryption: true });
  return {
    pageCount: pdfDoc.getPageCount(),
    title: pdfDoc.getTitle()
  };
}

export async function addPageNumbersToPdf(
  file: File,
  position: 'bottom-center' | 'bottom-right' = 'bottom-center',
  startFrom: number = 1,
  formatStyle: 'Halaman X dari Y' | 'Page X of Y' | 'X / Y' = 'Halaman X dari Y'
): Promise<{ blob: Blob; url: string; size: number }> {
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const fileBytes = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(fileBytes, { updateMetadata: false, ignoreEncryption: true });
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();
  const total = pages.length;

  pages.forEach((page, idx) => {
    const { width } = page.getSize();
    const currNum = idx + startFrom;
    let label = `${currNum} / ${total}`;
    if (formatStyle === 'Halaman X dari Y') label = `Halaman ${currNum} dari ${total}`;
    else if (formatStyle === 'Page X of Y') label = `Page ${currNum} of ${total}`;

    const fontSize = 10;
    const textWidth = font.widthOfTextAtSize(label, fontSize);
    const xPos = position === 'bottom-center' ? (width - textWidth) / 2 : width - textWidth - 36;

    page.drawText(label, {
      x: xPos,
      y: 26,
      size: fontSize,
      font,
      color: rgb(0.35, 0.35, 0.4)
    });
  });

  await stampPdfBrandWatermark(pdfDoc);
  const pdfBytes = await pdfDoc.save();
  const blob = pdfBytesToBlob(pdfBytes);
  return { blob, url: URL.createObjectURL(blob), size: blob.size };
}

export async function deletePdfPages(
  file: File,
  pagesToDeleteStr: string
): Promise<{ blob: Blob; url: string; size: number; remainingPages: number }> {
  const { PDFDocument } = await loadPdfLib();
  const fileBytes = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(fileBytes, { updateMetadata: false, ignoreEncryption: true });
  const total = srcDoc.getPageCount();

  const toDelete = parsePageRanges(pagesToDeleteStr, total);
  const deleteSet = new Set(toDelete);

  const keepIndices: number[] = [];
  for (let i = 0; i < total; i++) {
    if (!deleteSet.has(i)) keepIndices.push(i);
  }

  if (keepIndices.length === 0) {
    throw new Error('Anda tidak dapat menghapus semua halaman. Sisakan minimal 1 halaman.');
  }

  const newDoc = await PDFDocument.create();
  const copiedPages = await newDoc.copyPages(srcDoc, keepIndices);
  copiedPages.forEach((p) => newDoc.addPage(p));

  await stampPdfBrandWatermark(newDoc);
  const pdfBytes = await newDoc.save();
  const blob = pdfBytesToBlob(pdfBytes);
  return { blob, url: URL.createObjectURL(blob), size: blob.size, remainingPages: keepIndices.length };
}

export async function extractPdfReport(
  file: File
): Promise<{ text: string; blob: Blob; url: string; size: number }> {
  const { PDFDocument } = await loadPdfLib();
  const fileBytes = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(fileBytes, { updateMetadata: false, ignoreEncryption: true });
  const pageCount = pdfDoc.getPageCount();
  const title = pdfDoc.getTitle() || file.name;
  const author = pdfDoc.getAuthor() || 'Tidak dispesifikasi';
  const subject = pdfDoc.getSubject() || '-';
  const creator = pdfDoc.getCreator() || BRAND_WATERMARK_TEXT;
  const producer = pdfDoc.getProducer() || BRAND_WATERMARK_TEXT;
  const creationDate = pdfDoc.getCreationDate()?.toLocaleString('id-ID') || 'N/A';

  const report = [
    `=== LAPORAN INFORMASI STRUKTUR PDF ===`,
    `Nama File      : ${file.name}`,
    `Ukuran File    : ${(file.size / 1024).toFixed(1)} KB (${file.size} bytes)`,
    `Judul Dokumen  : ${title}`,
    `Penulis/Author : ${author}`,
    `Subjek         : ${subject}`,
    `Pembuat/Creator: ${creator}`,
    `Produsen Engine: ${producer}`,
    `Tanggal Dibuat : ${creationDate}`,
    `Jumlah Halaman : ${pageCount} halaman`,
    `------------------------------------------------`,
    `Ringkasan Dimensi Tiap Halaman:`,
    ...pdfDoc.getPages().map((page, idx) => {
      const { width, height } = page.getSize();
      const rot = page.getRotation().angle;
      return `Halaman ${idx + 1}: Lebar ${Math.round(width)}pt x Tinggi ${Math.round(height)}pt (Rotasi: ${rot}°)`;
    }),
    BRAND_TEXT_FOOTER
  ].join('\n');

  const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
  return {
    text: report,
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size
  };
}

/**
 * Reorder and/or duplicate specific PDF pages (e.g., "1, 1, 3, 2" or reverse all) with low RAM
 */
export async function reorderAndDuplicatePdfPages(
  file: File,
  orderStr: string,
  reverseAll: boolean = false
): Promise<{ blob: Blob; url: string; size: number; outputPages: number }> {
  const { PDFDocument } = await loadPdfLib();
  const fileBytes = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(fileBytes, { updateMetadata: false, ignoreEncryption: true });
  const total = srcDoc.getPageCount();

  let targetIndices: number[] = [];
  if (reverseAll) {
    for (let i = total - 1; i >= 0; i--) {
      targetIndices.push(i);
    }
  } else {
    // Allow duplicates intentionally (unlike Set-based parsePageRanges)
    const tokens = orderStr.split(',').map((t) => t.trim()).filter(Boolean);
    for (const token of tokens) {
      if (token.includes('-')) {
        const [s, e] = token.split('-').map((n) => parseInt(n.trim(), 10));
        if (!isNaN(s) && !isNaN(e)) {
          const step = s <= e ? 1 : -1;
          for (let p = s; step > 0 ? p <= e : p >= e; p += step) {
            if (p >= 1 && p <= total) targetIndices.push(p - 1);
          }
        }
      } else {
        const p = parseInt(token, 10);
        if (!isNaN(p) && p >= 1 && p <= total) targetIndices.push(p - 1);
      }
    }
  }

  if (targetIndices.length === 0) {
    throw new Error(`Urutan halaman tidak valid. Dokumen ini memiliki ${total} halaman.`);
  }
  if (targetIndices.length > 300) {
    targetIndices = targetIndices.slice(0, 300);
  }

  const newDoc = await PDFDocument.create();
  const copiedPages = await newDoc.copyPages(srcDoc, targetIndices);
  copiedPages.forEach((p) => newDoc.addPage(p));

  await stampPdfBrandWatermark(newDoc);
  const pdfBytes = await newDoc.save();
  const blob = pdfBytesToBlob(pdfBytes);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size,
    outputPages: targetIndices.length
  };
}

/**
 * Edit PDF Metadata Properties (Title, Author, Subject, Keywords) & stamp AED STUDIO | AEDKACRUT
 */
export async function updatePdfMetadataProperties(
  file: File,
  meta: {
    title: string;
    author: string;
    subject: string;
    keywords: string;
  }
): Promise<{ blob: Blob; url: string; size: number }> {
  const { PDFDocument } = await loadPdfLib();
  const fileBytes = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(fileBytes, { updateMetadata: false, ignoreEncryption: true });

  if (meta.title.trim()) pdfDoc.setTitle(meta.title.trim());
  if (meta.author.trim()) pdfDoc.setAuthor(meta.author.trim());
  if (meta.subject.trim()) pdfDoc.setSubject(meta.subject.trim());
  if (meta.keywords.trim()) {
    const kwList = meta.keywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    pdfDoc.setKeywords(kwList);
  }
  pdfDoc.setModificationDate(new Date());

  await stampPdfBrandWatermark(pdfDoc);
  const pdfBytes = await pdfDoc.save();
  const blob = pdfBytesToBlob(pdfBytes);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size
  };
}

