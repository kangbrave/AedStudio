// Lightweight, Zero-Bloat WPS Office & Adobe Suite Client-Side Engine
// Uses native browser DecompressionStream for .docx/PDF stream parsing + pdf-lib on-demand

import {
  BRAND_WATERMARK_TEXT,
  BRAND_TEXT_FOOTER,
  stampCanvasWatermark,
  stampPdfBrandWatermark
} from './brandWatermark';
import { fileToImage, canvasToBlob } from './imageProcessor';

async function loadPdfLib() {
  return import('pdf-lib');
}

function releaseCanvas(c: HTMLCanvasElement) {
  c.width = 0;
  c.height = 0;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizePdfText(raw: string): string {
  // Replace non-WinAnsi characters safely so StandardFonts never throws
  return raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, ' ');
}

/**
 * Extracts plain text paragraphs from a real .docx ZIP file using native browser DecompressionStream
 * (0 KB external dependency, minimal RAM!)
 */
export async function extractTextFromDocxOrTextFile(file: File): Promise<string> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (ext === 'docx') {
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const view = new DataView(buf);
      let offset = 0;

      while (offset + 30 < bytes.length) {
        const sig = view.getUint32(offset, true);
        if (sig !== 0x04034b50) break; // Local file header signature

        const compression = view.getUint16(offset + 8, true);
        const compSize = view.getUint32(offset + 18, true);
        const nameLen = view.getUint16(offset + 26, true);
        const extraLen = view.getUint16(offset + 28, true);
        const nameBytes = bytes.subarray(offset + 30, offset + 30 + nameLen);
        const entryName = new TextDecoder().decode(nameBytes);
        const dataStart = offset + 30 + nameLen + extraLen;
        const dataEnd = Math.min(bytes.length, dataStart + compSize);

        if (entryName === 'word/document.xml' && compSize > 0) {
          const slice = bytes.subarray(dataStart, dataEnd);
          let xmlText = '';
          if (compression === 0) {
            xmlText = new TextDecoder('utf-8').decode(slice);
          } else if (compression === 8 && typeof DecompressionStream !== 'undefined') {
            const ds = new DecompressionStream('deflate-raw');
            const writer = ds.writable.getWriter();
            writer.write(slice);
            writer.close();
            const decompressed = await new Response(ds.readable).arrayBuffer();
            xmlText = new TextDecoder('utf-8').decode(decompressed);
          }

          if (xmlText) {
            const cleaned = xmlText
              .replace(/<\/w:p>/g, '\n')
              .replace(/<w:br[^>]*\/>/g, '\n')
              .replace(/<w:tab[^>]*\/>/g, '    ')
              .replace(/<[^>]+>/g, '')
              .replace(/&amp;/g, '&')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&quot;/g, '"')
              .replace(/&apos;/g, "'");
            if (cleaned.trim()) return cleaned.trim();
          }
        }

        if (compSize === 0) break;
        offset = dataEnd;
      }
    } catch {
      // Fallback to plain text decoder below
    }
  }

  const rawText = await file.text();
  if (ext === 'html' || ext === 'htm' || ext === 'doc') {
    return rawText
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<\/(p|div|h1|h2|h3|h4|li|tr|br)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  return rawText.trim();
}

/**
 * 1. WPS Word / Dokumen Teks -> PDF A4 Resmi
 */
export async function convertWordOrTextToPdf(options: {
  title: string;
  bodyText: string;
  pageSize?: 'a4' | 'f4';
  fontSize?: number;
}): Promise<{ blob: Blob; url: string; size: number; pageCount: number }> {
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageW = 595.28;
  const pageH = options.pageSize === 'f4' ? 935.43 : 841.89;
  const marginX = 50;
  const marginTop = 56;
  const marginBottom = 46;
  const contentW = pageW - marginX * 2;
  const bodySize = options.fontSize ?? 11;
  const lineHeight = bodySize * 1.52;

  let page = pdfDoc.addPage([pageW, pageH]);
  let cursorY = pageH - marginTop;

  const cleanTitle = sanitizePdfText(options.title || 'Dokumen Aed Studio').trim();
  if (cleanTitle) {
    page.drawText(cleanTitle.slice(0, 85), {
      x: marginX,
      y: cursorY,
      size: 16,
      font: fontBold,
      color: rgb(0.06, 0.09, 0.16)
    });
    cursorY -= 10;
    page.drawLine({
      start: { x: marginX, y: cursorY },
      end: { x: pageW - marginX, y: cursorY },
      thickness: 0.8,
      color: rgb(0.8, 0.84, 0.9)
    });
    cursorY -= 22;
  }

  const paragraphs = sanitizePdfText(options.bodyText || '').split(/\r?\n/);

  for (const para of paragraphs) {
    const trimmed = para.trimEnd();
    if (!trimmed) {
      cursorY -= lineHeight * 0.65;
      if (cursorY < marginBottom) {
        page = pdfDoc.addPage([pageW, pageH]);
        cursorY = pageH - marginTop;
      }
      continue;
    }

    const isHeading = /^(\d+\.|[A-Z][A-Z\s/&-]{4,}:?$|#+\s)/.test(trimmed);
    const activeFont = isHeading ? fontBold : fontRegular;
    const activeSize = isHeading ? bodySize + 1.5 : bodySize;
    const cleanLine = trimmed.replace(/^#+\s*/, '');

    const words = cleanLine.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (activeFont.widthOfTextAtSize(candidate, activeSize) <= contentW) {
        currentLine = candidate;
      } else {
        if (cursorY < marginBottom) {
          page = pdfDoc.addPage([pageW, pageH]);
          cursorY = pageH - marginTop;
        }
        if (currentLine) {
          page.drawText(currentLine, {
            x: marginX,
            y: cursorY,
            size: activeSize,
            font: activeFont,
            color: rgb(0.12, 0.16, 0.23)
          });
          cursorY -= lineHeight;
        }
        currentLine = word;
      }
    }

    if (currentLine) {
      if (cursorY < marginBottom) {
        page = pdfDoc.addPage([pageW, pageH]);
        cursorY = pageH - marginTop;
      }
      page.drawText(currentLine, {
        x: marginX,
        y: cursorY,
        size: activeSize,
        font: activeFont,
        color: rgb(0.12, 0.16, 0.23)
      });
      cursorY -= lineHeight * (isHeading ? 1.2 : 1.0);
    }
  }

  await stampPdfBrandWatermark(pdfDoc);
  const bytes = await pdfDoc.save();
  const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size,
    pageCount: pdfDoc.getPageCount()
  };
}

/**
 * Helper to build a clean WPS Office / MS Word compatible .doc file
 */
export function buildWordDocBlob(title: string, paragraphs: string[]): { blob: Blob; url: string; size: number } {
  const bodyHtml = paragraphs
    .map((p) => {
      const t = p.trim();
      if (!t) return '<p style="margin:6pt 0;">&nbsp;</p>';
      if (/^(\d+\.|[A-Z][A-Z\s/&-]{4,}:?$)/.test(t)) {
        return `<h3 style="font-family:Calibri,Arial,sans-serif;font-size:12.5pt;color:#0f172a;margin:12pt 0 4pt 0;">${escapeHtml(t)}</h3>`;
      }
      return `<p style="font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.5;color:#1e293b;margin:0 0 6pt 0;">${escapeHtml(t)}</p>`;
    })
    .join('\n');

  const docHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  @page { size: 21cm 29.7cm; margin: 2.2cm; }
  body { font-family: Calibri, Arial, sans-serif; color: #1e293b; }
  .brand-footer { margin-top: 28pt; padding-top: 8pt; border-top: 1px solid #cbd5e1; font-size: 9pt; color: #64748b; text-align: right; }
</style>
</head>
<body>
  <h1 style="font-family:Calibri,Arial,sans-serif;font-size:16pt;color:#0f172a;border-bottom:1.5pt solid #0284c7;padding-bottom:6pt;margin-bottom:14pt;">${escapeHtml(title)}</h1>
  ${bodyHtml}
  <div class="brand-footer">${escapeHtml(BRAND_WATERMARK_TEXT)}</div>
</body>
</html>`;

  const blob = new Blob(['\ufeff', docHtml], { type: 'application/msword;charset=utf-8' });
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size
  };
}

/**
 * 2. PDF -> WPS Word (.doc) Extractor using native FlateDecode stream scanning + pdf-lib structure
 */
export async function convertPdfToWpsWord(
  file: File
): Promise<{ blob: Blob; url: string; size: number; extractedText: string; pageCount: number }> {
  const { PDFDocument } = await loadPdfLib();
  const buf = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(buf, { updateMetadata: false, ignoreEncryption: true });
  const pageCount = pdfDoc.getPageCount();
  const docTitle = pdfDoc.getTitle() || file.name.replace(/\.[^/.]+$/, '');

  const extractedLines: string[] = [];
  const rawBytes = new Uint8Array(buf);
  const latin1 = new TextDecoder('latin1').decode(rawBytes);

  const decodePdfStringLiteral = (s: string) =>
    s
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '')
      .replace(/\\t/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\');

  const harvestTextOps = (content: string) => {
    const btBlocks = content.match(/BT[\s\S]*?ET/g) || [];
    for (const block of btBlocks) {
      const parts: string[] = [];
      const litRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj|\[([\s\S]*?)\]\s*TJ/g;
      let m: RegExpExecArray | null;
      while ((m = litRegex.exec(block)) !== null) {
        if (m[1] !== undefined) {
          parts.push(decodePdfStringLiteral(m[1]));
        } else if (m[2] !== undefined) {
          const subLits = m[2].match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g) || [];
          parts.push(subLits.map((lit) => decodePdfStringLiteral(lit.slice(1, -1))).join(''));
        }
      }
      const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
      if (joined && /[\w\d]/.test(joined)) {
        extractedLines.push(joined);
      }
    }
  };

  // Scan up to first 60 streams safely to keep RAM tiny
  let searchPos = 0;
  let streamCount = 0;
  while (streamCount < 60) {
    const sIdx = latin1.indexOf('stream', searchPos);
    if (sIdx === -1) break;
    const eIdx = latin1.indexOf('endstream', sIdx + 6);
    if (eIdx === -1) break;

    let dataStart = sIdx + 6;
    if (rawBytes[dataStart] === 0x0d && rawBytes[dataStart + 1] === 0x0a) dataStart += 2;
    else if (rawBytes[dataStart] === 0x0a) dataStart += 1;

    let dataEnd = eIdx;
    if (rawBytes[dataEnd - 1] === 0x0a) dataEnd--;
    if (rawBytes[dataEnd - 1] === 0x0d) dataEnd--;

    if (dataEnd > dataStart && dataEnd - dataStart < 1_500_000) {
      const headerWindow = latin1.slice(Math.max(0, sIdx - 220), sIdx);
      const slice = rawBytes.subarray(dataStart, dataEnd);

      if (headerWindow.includes('/FlateDecode') && typeof DecompressionStream !== 'undefined') {
        try {
          const ds = new DecompressionStream('deflate');
          const writer = ds.writable.getWriter();
          writer.write(slice);
          writer.close();
          const out = await new Response(ds.readable).arrayBuffer();
          harvestTextOps(new TextDecoder('latin1').decode(out));
        } catch {
          // Ignore non-text or custom predictor streams
        }
      } else if (!headerWindow.includes('/DCTDecode') && !headerWindow.includes('/Image')) {
        harvestTextOps(latin1.slice(dataStart, dataEnd));
      }
    }

    searchPos = eIdx + 9;
    streamCount++;
  }

  if (extractedLines.length === 0) {
    extractedLines.push(
      `Ringkasan Dokumen PDF: ${file.name}`,
      `Jumlah Halaman: ${pageCount} halaman`,
      ...pdfDoc.getPages().map((p, idx) => {
        const { width, height } = p.getSize();
        return `Halaman ${idx + 1} — Ukuran ${Math.round(width)} x ${Math.round(height)} pt (Dokumen berbasis gambar/scan, silakan tambahkan catatan edit di bawah).`;
      }),
      '',
      '[Ketik atau sunting isi dokumen Anda di sini menggunakan WPS Office / Microsoft Word]'
    );
  }

  const cleanFiltered = extractedLines.filter(
    (line) => line !== BRAND_WATERMARK_TEXT && line.trim().length > 0
  );
  const wordDoc = buildWordDocBlob(docTitle, cleanFiltered);

  return {
    ...wordDoc,
    extractedText: cleanFiltered.join('\n\n'),
    pageCount
  };
}

/**
 * 3. WPS Spreadsheet Converter (CSV / TSV / JSON -> Excel .xls XML, .csv, or A4 Landscape Table PDF)
 */
export function parseSpreadsheetRows(rawInput: string): string[][] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [['Kolom 1', 'Kolom 2'], ['Contoh Data', '100']];

  if (trimmed.startsWith('[')) {
    try {
      const arr = JSON.parse(trimmed);
      if (Array.isArray(arr) && arr.length > 0 && typeof arr[0] === 'object') {
        const headers = Object.keys(arr[0]);
        const rows = arr.slice(0, 500).map((item) =>
          headers.map((k) => String(item?.[k] ?? ''))
        );
        return [headers, ...rows];
      }
    } catch {
      // Fall through to delimiter parser
    }
  }

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0).slice(0, 600);
  const first = lines[0] || '';
  const delim = first.includes('\t') ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';

  return lines.map((line) =>
    line.split(delim).map((cell) => cell.trim().replace(/^"|"$/g, ''))
  );
}

export async function exportWpsSpreadsheet(
  rows: string[][],
  title: string,
  target: 'xls' | 'pdf' | 'csv'
): Promise<{ blob: Blob; url: string; size: number; ext: 'xls' | 'pdf' | 'csv' }> {
  if (target === 'csv') {
    const csvLines = rows.map((r) =>
      r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')
    );
    csvLines.push(`"${BRAND_WATERMARK_TEXT}"`);
    const blob = new Blob(['\ufeff' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    return { blob, url: URL.createObjectURL(blob), size: blob.size, ext: 'csv' };
  }

  if (target === 'xls') {
    const xmlRows = rows
      .map(
        (r, rIdx) =>
          `<Row>${r
            .map((c) => {
              const numVal = Number(c.replace(/,/g, ''));
              const isNum = rIdx > 0 && c !== '' && !Number.isNaN(numVal) && /^-?\d+(\.\d+)?$/.test(c);
              const styleId = rIdx === 0 ? ' s:StyleID="hdr"' : '';
              return `<Cell${styleId}><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeHtml(
                isNum ? String(numVal) : c
              )}</Data></Cell>`;
            })
            .join('')}</Row>`
      )
      .join('\n');

    const xlsXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:s="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="hdr">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#0284C7" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="${escapeHtml(title.slice(0, 28) || 'Data WPS')}">
  <Table>
   ${xmlRows}
   <Row><Cell><Data ss:Type="String">${escapeHtml(BRAND_WATERMARK_TEXT)}</Data></Cell></Row>
  </Table>
 </Worksheet>
</Workbook>`;

    const blob = new Blob([xlsXml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    return { blob, url: URL.createObjectURL(blob), size: blob.size, ext: 'xls' };
  }

  // Export clean Landscape A4 Table PDF
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageW = 841.89;
  const pageH = 595.28;
  const margin = 36;
  const usableW = pageW - margin * 2;
  const colCount = Math.max(1, Math.min(10, Math.max(...rows.map((r) => r.length))));
  const colW = usableW / colCount;
  const rowH = 22;

  let page = pdfDoc.addPage([pageW, pageH]);
  let y = pageH - margin - 16;

  page.drawText(sanitizePdfText(title || 'Tabel Spreadsheet WPS'), {
    x: margin,
    y,
    size: 14,
    font: fontBold,
    color: rgb(0.06, 0.09, 0.16)
  });
  y -= 26;

  rows.forEach((row, rIdx) => {
    if (y < margin + 24) {
      page = pdfDoc.addPage([pageW, pageH]);
      y = pageH - margin - 20;
    }

    const isHeader = rIdx === 0;
    page.drawRectangle({
      x: margin,
      y: y - 5,
      width: usableW,
      height: rowH,
      color: isHeader
        ? rgb(0.02, 0.45, 0.72)
        : rIdx % 2 === 1
        ? rgb(0.96, 0.98, 1.0)
        : rgb(1, 1, 1),
      borderColor: rgb(0.82, 0.86, 0.92),
      borderWidth: 0.5
    });

    for (let c = 0; c < colCount; c++) {
      const cellStr = sanitizePdfText(String(row[c] ?? '')).slice(0, 32);
      page.drawText(cellStr, {
        x: margin + c * colW + 6,
        y: y + 2,
        size: 9.5,
        font: isHeader ? fontBold : font,
        color: isHeader ? rgb(1, 1, 1) : rgb(0.12, 0.16, 0.24)
      });
    }

    y -= rowH;
  });

  await stampPdfBrandWatermark(pdfDoc);
  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
  return { blob, url: URL.createObjectURL(blob), size: blob.size, ext: 'pdf' };
}

/**
 * 4. WPS Document Templates (12 Indonesian Official & UMKM Templates)
 */
export const WPS_TEMPLATES: Record<
  string,
  { label: string; defaultTitle: string; content: string }
> = {
  'surat-resmi': {
    label: 'Surat Resmi / Undangan',
    defaultTitle: 'SURAT PEMBERITAHUAN & UNDANGAN RESMI',
    content: [
      'Nomor   : 014/ADM-AED/X/2026',
      'Lampiran: 1 (Satu) Berkas',
      'Perihal : Undangan Koordinasi & Evaluasi Kegiatan',
      '',
      'Kepada Yth.',
      'Bapak/Ibu Pimpinan Mitra & Rekan Kerja',
      'Di Tempat',
      '',
      'Dengan hormat,',
      'Sehubungan dengan pelaksanaan program kerja kuartal berjalan, kami mengundang Bapak/Ibu untuk hadir dalam rapat koordinasi yang akan diselenggarakan pada:',
      '',
      'Hari / Tanggal : Kamis, 29 Oktober 2026',
      'Waktu          : 09.30 WIB - Selesai',
      'Tempat         : Ruang Rapat Utama / Daring',
      '',
      'Demikian surat undangan ini kami sampaikan. Atas perhatian dan kehadiran Bapak/Ibu, kami ucapkan terima kasih.',
      '',
      'Hormat kami,',
      'Koordinator Pelaksana'
    ].join('\n')
  },
  invoice: {
    label: 'Invoice / Tagihan',
    defaultTitle: 'INVOICE TAGIHAN LAYANAN #INV-2026-108',
    content: [
      'Tanggal Terbit : 26 Oktober 2026',
      'Jatuh Tempo    : 02 November 2026',
      'Ditagihkan Ke  : PT Nusantara Kreatif Mandiri',
      '',
      'RINCIAN PEKERJAAN & LAYANAN:',
      '1. Produksi Konten Multimedia & Desain Visual — Rp 2.500.000',
      '2. Pengelolaan Dokumen Digital & Publikasi — Rp 1.250.000',
      '3. Optimasi Sistem & Dukungan Teknis — Rp 750.000',
      '',
      'TOTAL TAGIHAN  : Rp 4.500.000 (Empat Juta Lima Ratus Ribu Rupiah)',
      '',
      'Catatan Pembayaran:',
      'Mohon sertakan nomor invoice pada berita transfer pembayaran. Terima kasih atas kepercayaan dan kerja sama Anda.'
    ].join('\n')
  },
  'berita-acara': {
    label: 'Berita Acara Serah Terima',
    defaultTitle: 'BERITA ACARA SERAH TERIMA PEKERJAAN',
    content: [
      'Pada hari ini, Senin tanggal 26 Oktober 2026, bertempat di Jakarta, yang bertanda tangan di bawah ini:',
      '',
      '1. PIHAK PERTAMA : Penanggung Jawab Pelaksana Proyek',
      '2. PIHAK KEDUA   : Perwakilan Penerima Hasil Pekerjaan',
      '',
      'Kedua belah pihak menyatakan bahwa pekerjaan telah diselesaikan dengan baik sesuai spesifikasi dan diserahkan dari PIHAK PERTAMA kepada PIHAK KEDUA dalam keadaan lengkap.',
      '',
      'Demikian Berita Acara ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.'
    ].join('\n')
  },
  'cv-ringkas': {
    label: 'CV / Profil ATS',
    defaultTitle: 'PROFIL PROFESIONAL & DAFTAR RIWAYAT HIDUP',
    content: [
      'RINGKASAN PROFIL:',
      'Spesialis kreatif & administrasi digital berpengalaman dalam pengolahan media, manajemen dokumen perkantoran WPS/Adobe, serta komunikasi tim yang efektif.',
      '',
      'PENGALAMAN KERJA:',
      '1. Digital Media & Document Specialist (2023 - Sekarang)',
      'Mengelola produksi aset visual, pengarsipan dokumen PDF terstandar, dan pelaporan operasional harian.',
      '',
      '2. Staf Administrasi & Desain Komunikasi (2021 - 2023)',
      'Menyusun surat resmi, rekapitulasi spreadsheet bulanan, dan materi presentasi klien.',
      '',
      'KEAHLIAN UTAMA:',
      'WPS Office Suite, Adobe Acrobat PDF Workflow, Desain Grafis, Dokumentasi Proyek.'
    ].join('\n')
  },
  'lamaran-kerja': {
    label: 'Surat Lamaran Kerja',
    defaultTitle: 'SURAT LAMARAN PEKERJAAN',
    content: [
      'Kepada Yth.',
      'HRD / Pimpinan Rekruitmen Perusahaan',
      'Di Tempat',
      '',
      'Dengan hormat,',
      'Berdasarkan informasi lowongan kerja yang dibuka oleh perusahaan Bapak/Ibu, saya yang bertanda tangan di bawah ini bermaksud mengajukan lamaran pekerjaan untuk posisi Staf Operasional & Kreatif Digital.',
      '',
      'Nama Lengkap      : [Isi Nama Lengkap Anda]',
      'Tempat/Tgl Lahir  : Bandung, 12 Mei 1998',
      'Pendidikan        : S1 Manajemen / Sistem Informasi',
      'No. HP / WhatsApp : 0812-0000-0000',
      'Email             : aedstudiocreative@gmail.com',
      '',
      'Saya memiliki kemampuan mengoperasikan perangkat administrasi perkantoran, pengolahan dokumen PDF, desain visual, serta terbiasa bekerja secara teliti baik mandiri maupun dalam tim.',
      '',
      'Demikian surat lamaran kerja ini saya sampaikan. Besar harapan saya untuk diberikan kesempatan mengikuti tahap wawancara.',
      '',
      'Hormat saya,',
      '[Nama Lengkap Anda]'
    ].join('\n')
  },
  'surat-kuasa': {
    label: 'Surat Kuasa Pengurusan',
    defaultTitle: 'SURAT KUASA RESMI',
    content: [
      'Saya yang bertanda tangan di bawah ini (PEMBERI KUASA):',
      'Nama   : [Nama Pemberi Kuasa]',
      'NIK    : [Nomor Induk Kependudukan]',
      'Alamat : [Alamat Lengkap Sesuai KTP]',
      '',
      'Dengan ini memberikan kuasa penuh kepada (PENERIMA KUASA):',
      'Nama   : [Nama Penerima Kuasa]',
      'NIK    : [Nomor Induk Kependudukan Penerima]',
      'Alamat : [Alamat Lengkap Penerima Kuasa]',
      '',
      'KHUSUS:',
      'Untuk mewakili Pemberi Kuasa mengurus pengambilan berkas / administrasi resmi sesuai ketentuan yang berlaku.',
      '',
      'Demikian Surat Kuasa ini dibuat dengan kesadaran penuh untuk dapat dipergunakan sebagaimana mestinya.'
    ].join('\n')
  },
  'surat-izin': {
    label: 'Surat Izin Tidak Masuk',
    defaultTitle: 'SURAT PERMOHONAN IZIN',
    content: [
      'Kepada Yth.',
      'Pimpinan / Wali Kelas / HRD',
      'Di Tempat',
      '',
      'Dengan hormat,',
      'Saya yang bertanda tangan di bawah ini:',
      'Nama      : [Nama Pemohon]',
      'Jabatan   : [Jabatan / Kelas]',
      '',
      'Bermaksud memohon izin tidak dapat hadir mengikuti kegiatan pada hari ini dikarenakan keperluan keluarga / kondisi kesehatan yang memerlukan istirahat.',
      '',
      'Demikian surat permohonan izin ini saya sampaikan. Atas pengertian dan izin yang diberikan, saya ucapkan terima kasih.'
    ].join('\n')
  },
  'notulen-rapat': {
    label: 'Notulen Rapat (MoM)',
    defaultTitle: 'NOTULEN RAPAT KOORDINASI (MINUTES OF MEETING)',
    content: [
      'Agenda Rapat   : Evaluasi Target Bulanan & Rencana Produksi Konten',
      'Tanggal / Jam  : Senin, 09.00 - 11.00 WIB',
      'Pimpinan Rapat : Koordinator Divisi',
      'Peserta Hadir  : Tim Produksi, Tim Admin, Tim Kreatif',
      '',
      'POIN PEMBAHASAN & KEPUTUSAN:',
      '1. Standardisasi format laporan foto proyek menggunakan Image Timemark GPS lengkap.',
      '2. Pengarsipan kontrak & dokumen keuangan wajib menggunakan PDF bertanda tangan digital.',
      '3. Jadwal evaluasi lanjutan ditetapkan pada hari Jumat minggu depan.',
      '',
      'TINDAK LANJUT (ACTION ITEMS):',
      '- Tim Operasional: Menyiapkan rekap Excel mingguan.',
      '- Tim Kreatif: Menyelesaikan materi publikasi sebelum tenggat waktu.'
    ].join('\n')
  },
  'surat-jual-beli': {
    label: 'Perjanjian Jual Beli',
    defaultTitle: 'SURAT PERJANJIAN JUAL BELI',
    content: [
      'Pada hari ini, kami yang bertanda tangan di bawah ini:',
      '1. PIHAK PENJUAL  : [Nama Lengkap / NIK / Alamat]',
      '2. PIHAK PEMBELI  : [Nama Lengkap / NIK / Alamat]',
      '',
      'Kedua belah pihak sepakat mengadakan transaksi jual beli barang/aset dengan spesifikasi berikut:',
      '- Jenis Barang / Unit : [Isi Jenis & Merek Barang]',
      '- Nilai Kesepakatan   : Rp [Isi Nominal Kesepakatan]',
      '- Metode Pembayaran   : Lunas / Transfer Terverifikasi',
      '',
      'PIHAK PENJUAL menjamin barang adalah milik sah dan bebas sengketa, sedangkan PIHAK PEMBELI telah memeriksa kondisi fisik barang pada saat serah terima.',
      '',
      'Surat perjanjian ini dibuat rangkap dua bermaterai cukup dan memiliki kekuatan hukum yang sama.'
    ].join('\n')
  },
  'proposal-penawaran': {
    label: 'Proposal Penawaran Jasa',
    defaultTitle: 'PROPOSAL PENAWARAN KERJA SAMA & LAYANAN',
    content: [
      'Kepada Yth.',
      'Manajemen / Pimpinan Perusahaan Mitra',
      'Di Tempat',
      '',
      'Dengan hormat,',
      'Bersama surat ini kami mengajukan penawaran kerja sama layanan produksi kreatif digital, pengelolaan dokumen terpadu, dan optimasi materi promosi usaha Anda.',
      '',
      'PAKET LAYANAN YANG DITAWARKAN:',
      '1. Paket Starter UMKM — Konten visual bulanan & katalog produk PDF.',
      '2. Paket Bisnis Pro — Produksi video promosi MP4 HD, audio jernih, dan laporan berkala.',
      '',
      'Kami siap mendiskusikan penyesuaian kebutuhan anggaran serta jadwal pelaksanaan dengan tim Bapak/Ibu.',
      'Kontak Resmi: aedstudiocreative@gmail.com'
    ].join('\n')
  },
  'surat-pernyataan': {
    label: 'Surat Pernyataan Bermaterai',
    defaultTitle: 'SURAT PERNYATAAN KESANGGUPAN',
    content: [
      'Saya yang bertanda tangan di bawah ini:',
      'Nama Lengkap   : [Isi Nama Lengkap]',
      'NIK            : [Isi NIK]',
      'Alamat         : [Isi Alamat Lengkap]',
      '',
      'Dengan ini menyatakan dengan sebenar-benarnya dan tanpa paksaan dari pihak manapun bahwa seluruh data dan dokumen yang saya lampirkan adalah benar, sah, dan dapat dipertanggungjawabkan.',
      '',
      'Apabila di kemudian hari ditemukan ketidaksesuaian, saya bersedia menerima sanksi sesuai peraturan yang berlaku.'
    ].join('\n')
  },
  'surat-peringatan': {
    label: 'Teguran / Peringatan Resmi',
    defaultTitle: 'SURAT PERINGATAN ADMINISTRASI (SP-1)',
    content: [
      'Nomor   : 008/HRD-SP/2026',
      'Perihal : Surat Peringatan Pertama (SP-1)',
      '',
      'Ditujukan Kepada:',
      'Nama    : [Nama Karyawan / Mitra]',
      'Divisi  : [Nama Bagian / Tim]',
      '',
      'Berdasarkan evaluasi kedisiplinan dan kepatuhan terhadap tata tertib kerja, dengan ini perusahaan menerbitkan Surat Peringatan Pertama sebagai bahan pembinaan agar kejadian serupa tidak terulang kembali di masa mendatang.',
      '',
      'Demikian surat peringatan ini disampaikan untuk menjadi perhatian serius dan perbaikan kinerja segera.'
    ].join('\n')
  }
};

/**
 * 5. Adobe Acrobat: Digital Signature (e-Sign) on PDF
 */
export async function signPdfDocument(
  pdfFile: File,
  signaturePngDataUrl: string,
  options: {
    signerName: string;
    signDate: string;
    pageTarget: 'last' | 'first' | 'all';
    position: 'bottom-right' | 'bottom-left';
  }
): Promise<{ blob: Blob; url: string; size: number }> {
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const fileBytes = await pdfFile.arrayBuffer();
  const pdfDoc = await PDFDocument.load(fileBytes, { updateMetadata: false, ignoreEncryption: true });
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const sigRes = await fetch(signaturePngDataUrl);
  const sigBytes = await sigRes.arrayBuffer();
  const sigImg = await pdfDoc.embedPng(sigBytes);

  const pages = pdfDoc.getPages();
  const indices =
    options.pageTarget === 'all'
      ? pages.map((_, i) => i)
      : options.pageTarget === 'first'
      ? [0]
      : [Math.max(0, pages.length - 1)];

  for (const idx of indices) {
    const page = pages[idx];
    if (!page) continue;
    const { width } = page.getSize();
    const sigW = Math.min(150, width * 0.28);
    const sigH = sigW * (sigImg.height / Math.max(1, sigImg.width));
    const x = options.position === 'bottom-left' ? 42 : Math.max(42, width - sigW - 46);
    const y = 52;

    page.drawImage(sigImg, { x, y, width: sigW, height: sigH });

    const cleanSigner = sanitizePdfText(options.signerName || 'Ditandatangani Secara Digital');
    const cleanDate = sanitizePdfText(options.signDate || '');
    page.drawText(cleanSigner, {
      x,
      y: y - 11,
      size: 9.5,
      font: fontBold,
      color: rgb(0.08, 0.12, 0.22)
    });
    if (cleanDate) {
      page.drawText(`Tanggal: ${cleanDate}`, {
        x,
        y: y - 22,
        size: 8,
        font,
        color: rgb(0.35, 0.42, 0.52)
      });
    }
  }

  await stampPdfBrandWatermark(pdfDoc);
  const outBytes = await pdfDoc.save();
  const blob = new Blob([outBytes as unknown as BlobPart], { type: 'application/pdf' });
  return { blob, url: URL.createObjectURL(blob), size: blob.size };
}

/**
 * 6. Adobe Acrobat: Flatten Form & Official Document Seal
 */
export async function flattenAndSealPdfDocument(
  pdfFile: File,
  sealLabel: string,
  docId: string
): Promise<{ blob: Blob; url: string; size: number; pageCount: number }> {
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const fileBytes = await pdfFile.arrayBuffer();
  const pdfDoc = await PDFDocument.load(fileBytes, { updateMetadata: false, ignoreEncryption: true });

  try {
    const form = pdfDoc.getForm();
    form.flatten();
  } catch {
    // Safe if PDF has no AcroForm fields
  }

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();

  const headerSeal = sanitizePdfText(`${sealLabel || 'DOKUMEN TERVERIFIKASI'} · ID: ${docId || 'AED-DOC-2026'}`);

  for (const page of pages) {
    const { width, height } = page.getSize();
    page.drawRectangle({
      x: 18,
      y: height - 28,
      width: Math.min(width - 36, fontBold.widthOfTextAtSize(headerSeal, 8) + 16),
      height: 16,
      color: rgb(0.94, 0.97, 1.0),
      borderColor: rgb(0.02, 0.52, 0.78),
      borderWidth: 0.7
    });
    page.drawText(headerSeal, {
      x: 26,
      y: height - 23,
      size: 8,
      font: fontBold,
      color: rgb(0.03, 0.36, 0.58)
    });
    page.drawText('Status: Flattened & Read-Only Print Ready', {
      x: 18,
      y: 10,
      size: 7.5,
      font,
      color: rgb(0.42, 0.48, 0.56)
    });
  }

  await stampPdfBrandWatermark(pdfDoc);
  const outBytes = await pdfDoc.save();
  const blob = new Blob([outBytes as unknown as BlobPart], { type: 'application/pdf' });
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size,
    pageCount: pages.length
  };
}

/**
 * 7. Adobe Lightroom & Express Tone Curve / Dehaze Studio
 */
export async function applyAdobeLightroomStudio(
  file: File,
  params: {
    preset: 'portrait-warm' | 'editorial-matte' | 'vivid-commercial' | 'bw-fineart';
    exposure: number; // -40..40
    shadows: number;  // -40..40
    dehaze: number;   // 0..50
    vibrance: number; // -40..60
  }
): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const scale = Math.min(1, 3200 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;

  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Kanvas tidak tersedia');
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    const expMul = Math.pow(2, params.exposure / 45);
    const shadowLift = params.shadows * 0.85;
    const blackPoint = params.dehaze * 0.48;
    const dehazeGain = 1 / Math.max(0.55, 1 - blackPoint / 255);
    const vib = params.vibrance / 100;

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i] * expMul;
      let g = d[i + 1] * expMul;
      let b = d[i + 2] * expMul;

      // Dehaze black-point stretch
      r = (r - blackPoint) * dehazeGain;
      g = (g - blackPoint) * dehazeGain;
      b = (b - blackPoint) * dehazeGain;

      // Shadow recovery
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      const shadowWeight = Math.max(0, 1 - lum * 1.6);
      r += shadowLift * shadowWeight;
      g += shadowLift * shadowWeight;
      b += shadowLift * shadowWeight;

      // Preset character
      if (params.preset === 'portrait-warm') {
        r = r * 1.06 + 6;
        g = g * 1.02 + 2;
        b = b * 0.95;
      } else if (params.preset === 'editorial-matte') {
        r = 18 + r * 0.88;
        g = 18 + g * 0.89;
        b = 22 + b * 0.9;
      } else if (params.preset === 'vivid-commercial') {
        const avg = (r + g + b) / 3;
        r = avg + (r - avg) * 1.22;
        g = avg + (g - avg) * 1.22;
        b = avg + (b - avg) * 1.22;
      } else if (params.preset === 'bw-fineart') {
        const bw = r * 0.31 + g * 0.58 + b * 0.11;
        const contrastBw = bw < 128 ? (bw * bw) / 128 : 255 - ((255 - bw) * (255 - bw)) / 128;
        r = g = b = contrastBw;
      }

      // Vibrance (boost muted colors more than already saturated ones)
      if (params.preset !== 'bw-fineart' && vib !== 0) {
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
        const boost = 1 + vib * (1 - sat * 0.7);
        const mid = (r + g + b) / 3;
        r = mid + (r - mid) * boost;
        g = mid + (g - mid) * boost;
        b = mid + (b - mid) * boost;
      }

      d[i] = r < 0 ? 0 : r > 255 ? 255 : r;
      d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }

    ctx.putImageData(imgData, 0, 0);
    // canvasToBlob automatically stamps the universal brand watermark
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.93);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

export interface AdobeSwatchItem {
  hex: string;
  rgb: [number, number, number];
  cmyk: [number, number, number, number];
}

function rgbToCmyk(r: number, g: number, b: number): [number, number, number, number] {
  const rf = r / 255;
  const gf = g / 255;
  const bf = b / 255;
  const k = 1 - Math.max(rf, gf, bf);
  if (k >= 0.999) return [0, 0, 0, 100];
  const c = Math.round(((1 - rf - k) / (1 - k)) * 100);
  const m = Math.round(((1 - gf - k) / (1 - k)) * 100);
  const y = Math.round(((1 - bf - k) / (1 - k)) * 100);
  return [c, m, y, Math.round(k * 100)];
}

/**
 * 8. Adobe Color: Swatch Extractor & Printable Swatch Sheet Generator (PNG)
 */
export async function generateAdobeColorSwatchSheet(
  file: File
): Promise<{ blob: Blob; url: string; size: number; swatches: AdobeSwatchItem[] }> {
  const img = await fileToImage(file);

  // Sample on a tiny 80x80 canvas (only 25 KB!) to extract dominant palette
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = 80;
  sampleCanvas.height = 80;
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();

  try {
    const sCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
    if (!sCtx) throw new Error('Kanvas tidak tersedia');
    sCtx.drawImage(img, 0, 0, 80, 80);
    const px = sCtx.getImageData(0, 0, 80, 80).data;

    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 128) continue;
      const key = ((px[i] >> 5) << 6) | ((px[i + 1] >> 5) << 3) | (px[i + 2] >> 5);
      const hit = buckets.get(key);
      if (hit) {
        hit.count++;
        hit.r += px[i];
        hit.g += px[i + 1];
        hit.b += px[i + 2];
      } else {
        buckets.set(key, { count: 1, r: px[i], g: px[i + 1], b: px[i + 2] });
      }
    }
  } finally {
    releaseCanvas(sampleCanvas);
  }

  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const picked: AdobeSwatchItem[] = [];

  for (const item of sorted) {
    if (picked.length >= 6) break;
    const r = Math.round(item.r / item.count);
    const g = Math.round(item.g / item.count);
    const b = Math.round(item.b / item.count);

    // Ensure distinct visual distance between swatches
    const tooClose = picked.some(
      (p) => Math.hypot(p.rgb[0] - r, p.rgb[1] - g, p.rgb[2] - b) < 42
    );
    if (!tooClose || sorted.length <= 6) {
      const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
      picked.push({ hex, rgb: [r, g, b], cmyk: rgbToCmyk(r, g, b) });
    }
  }

  while (picked.length < 6) {
    picked.push({ hex: '#0EA5E9', rgb: [14, 165, 233], cmyk: [94, 29, 0, 9] });
  }

  // Render clean 1200x800 Adobe Color Presentation Sheet
  const outCanvas = document.createElement('canvas');
  outCanvas.width = 1200;
  outCanvas.height = 800;

  try {
    const ctx = outCanvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1200, 800);

    // Draw source image preview at top
    const previewH = 440;
    const scale = Math.min(1104 / (img.naturalWidth || 1), previewH / (img.naturalHeight || 1));
    const dw = Math.round((img.naturalWidth || img.width) * scale);
    const dh = Math.round((img.naturalHeight || img.height) * scale);
    ctx.fillStyle = '#020617';
    ctx.fillRect(48, 40, 1104, previewH);
    ctx.drawImage(img, 48 + (1104 - dw) / 2, 40 + (previewH - dh) / 2, dw, dh);

    // Draw 6 Swatch Cards along bottom
    const cardW = 172;
    const gap = 14.4;
    picked.forEach((sw, idx) => {
      const x = 48 + idx * (cardW + gap);
      const y = 508;

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x, y, cardW, 224);

      ctx.fillStyle = sw.hex;
      ctx.fillRect(x + 10, y + 10, cardW - 20, 118);

      ctx.fillStyle = '#f8fafc';
      ctx.font = "700 17px 'JetBrains Mono', monospace";
      ctx.fillText(sw.hex, x + 12, y + 154);

      ctx.fillStyle = '#94a3b8';
      ctx.font = "500 12px 'JetBrains Mono', monospace";
      ctx.fillText(`RGB ${sw.rgb.join(',')}`, x + 12, y + 178);
      ctx.fillText(`CMYK ${sw.cmyk.join('/')}`, x + 12, y + 198);
    });

    // Stamp watermark on bottom-right via canvasToBlob
    stampCanvasWatermark(ctx, 1200, 800, { position: 'bottom-right' });
    const blob = await new Promise<Blob>((res, rej) =>
      outCanvas.toBlob((b) => (b ? res(b) : rej(new Error('Gagal membuat kartu palet'))), 'image/png')
    );

    return {
      blob,
      url: URL.createObjectURL(blob),
      size: blob.size,
      swatches: picked
    };
  } finally {
    releaseCanvas(outCanvas);
  }
}

function angkaKeKata(n: number): string {
  const satuan = [
    '',
    'Satu',
    'Dua',
    'Tiga',
    'Empat',
    'Lima',
    'Enam',
    'Tujuh',
    'Delapan',
    'Sembilan',
    'Sepuluh',
    'Sebelas'
  ];
  const val = Math.floor(Math.abs(n));
  if (val < 12) return satuan[val];
  if (val < 20) return `${angkaKeKata(val - 10)} Belas`;
  if (val < 100) return `${angkaKeKata(Math.floor(val / 10))} Puluh ${angkaKeKata(val % 10)}`.trim();
  if (val < 200) return `Seratus ${angkaKeKata(val - 100)}`.trim();
  if (val < 1000) return `${angkaKeKata(Math.floor(val / 100))} Ratus ${angkaKeKata(val % 100)}`.trim();
  if (val < 2000) return `Seribu ${angkaKeKata(val - 1000)}`.trim();
  if (val < 1_000_000) return `${angkaKeKata(Math.floor(val / 1000))} Ribu ${angkaKeKata(val % 1000)}`.trim();
  if (val < 1_000_000_000)
    return `${angkaKeKata(Math.floor(val / 1_000_000))} Juta ${angkaKeKata(val % 1_000_000)}`.trim();
  if (val < 1_000_000_000_000)
    return `${angkaKeKata(Math.floor(val / 1_000_000_000))} Miliar ${angkaKeKata(val % 1_000_000_000)}`.trim();
  return `${val.toLocaleString('id-ID')}`;
}

export function terbilangRupiah(nominal: number): string {
  if (!nominal || nominal <= 0) return 'Nol Rupiah';
  return `${angkaKeKata(nominal).replace(/\s+/g, ' ').trim()} Rupiah`;
}

/**
 * WPS Kwitansi & Nota Pembayaran Resmi (.pdf / .doc) dengan Terbilang Rupiah Otomatis
 */
export async function generateWpsKwitansiPayment(opts: {
  receiptNumber: string;
  receivedFrom: string;
  amountRp: number;
  paymentFor: string;
  cityAndDate: string;
  receiverName: string;
  companyName: string;
  exportFormat: 'pdf' | 'doc';
}): Promise<{ blob: Blob; url: string; size: number; ext: string; terbilang: string }> {
  const nominalClean = Math.max(0, Math.round(Number(opts.amountRp) || 0));
  const terbilang = terbilangRupiah(nominalClean);
  const formattedRp = `Rp ${nominalClean.toLocaleString('id-ID')},-`;

  if (opts.exportFormat === 'doc') {
    const htmlDoc = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>Kwitansi ${escapeHtml(opts.receiptNumber)}</title>
<style>
  body { font-family: Arial, sans-serif; color: #0f172a; padding: 24px; }
  .box { border: 2px solid #0f172a; padding: 20px; max-width: 720px; }
  .head { border-bottom: 2px double #0f172a; padding-bottom: 10px; margin-bottom: 16px; display: flex; justify-content: space-between; }
  .row { margin: 10px 0; font-size: 13px; }
  .lbl { display: inline-block; width: 160px; font-weight: bold; }
  .terbilang { background: #f1f5f9; padding: 8px 12px; font-style: italic; font-weight: bold; border-left: 4px solid #0284c7; }
  .nominal { font-size: 20px; font-weight: bold; background: #e0f2fe; padding: 10px 18px; display: inline-block; border: 1px solid #0284c7; margin-top: 16px; }
  .wm { margin-top: 24px; font-size: 10px; color: #64748b; text-align: right; font-family: monospace; }
</style></head>
<body>
  <div class="box">
    <div class="head">
      <div><strong style="font-size:18px;">${escapeHtml(opts.companyName || 'INSTANSI / USAHA RESMI')}</strong><br/><span style="font-size:12px;">BUKTI KWITANSI PEMBAYARAN SAH</span></div>
      <div style="text-align:right;font-size:12px;">No. Kwitansi: <strong>${escapeHtml(opts.receiptNumber)}</strong></div>
    </div>
    <div class="row"><span class="lbl">Telah Terima Dari</span>: ${escapeHtml(opts.receivedFrom)}</div>
    <div class="row"><span class="lbl">Uang Sejumlah</span>: <span class="terbilang"># ${escapeHtml(terbilang)} #</span></div>
    <div class="row"><span class="lbl">Untuk Pembayaran</span>: ${escapeHtml(opts.paymentFor)}</div>
    <table style="width:100%;margin-top:20px;">
      <tr>
        <td style="vertical-align:bottom;"><div class="nominal">${escapeHtml(formattedRp)}</div></td>
        <td style="text-align:center;width:240px;font-size:12px;">
          ${escapeHtml(opts.cityAndDate)}<br/><br/><br/><br/>
          <strong>( ${escapeHtml(opts.receiverName)} )</strong>
        </td>
      </tr>
    </table>
    <div class="wm">${escapeHtml(BRAND_WATERMARK_TEXT)}</div>
  </div>
</body></html>`;
    const blob = new Blob([htmlDoc], { type: 'application/msword;charset=utf-8' });
    return {
      blob,
      url: URL.createObjectURL(blob),
      size: blob.size,
      ext: 'doc',
      terbilang
    };
  }

  // Generate crisp Landscape Receipt PDF (A5-wide slip 595 x 320 pt)
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595, 320]);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  // Outer border
  page.drawRectangle({
    x: 24,
    y: 28,
    width: 547,
    height: 268,
    borderColor: rgb(0.08, 0.14, 0.24),
    borderWidth: 1.5,
    color: rgb(0.995, 0.997, 1)
  });

  // Top header band
  page.drawRectangle({
    x: 24,
    y: 248,
    width: 547,
    height: 48,
    color: rgb(0.06, 0.11, 0.22)
  });

  page.drawText(sanitizePdfText((opts.companyName || 'BUKTI PEMBAYARAN RESMI').toUpperCase()).slice(0, 44), {
    x: 38,
    y: 274,
    size: 13,
    font: fontBold,
    color: rgb(1, 1, 1)
  });
  page.drawText('KWITANSI / TANDA TERIMA PEMBAYARAN', {
    x: 38,
    y: 258,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.65, 0.82, 0.98)
  });

  const noText = sanitizePdfText(`NO: ${opts.receiptNumber || 'KWT-001'}`).slice(0, 28);
  const noWidth = fontBold.widthOfTextAtSize(noText, 10);
  page.drawText(noText, {
    x: 556 - noWidth,
    y: 268,
    size: 10,
    font: fontBold,
    color: rgb(0.98, 0.85, 0.35)
  });

  const drawRow = (label: string, value: string, yPos: number, italicBg = false) => {
    page.drawText(label, {
      x: 38,
      y: yPos,
      size: 10,
      font: fontBold,
      color: rgb(0.15, 0.2, 0.3)
    });
    page.drawText(':', {
      x: 158,
      y: yPos,
      size: 10,
      font: fontBold,
      color: rgb(0.15, 0.2, 0.3)
    });
    if (italicBg) {
      page.drawRectangle({
        x: 168,
        y: yPos - 5,
        width: 386,
        height: 20,
        color: rgb(0.92, 0.96, 1)
      });
      page.drawText(sanitizePdfText(`# ${value} #`).slice(0, 68), {
        x: 174,
        y: yPos,
        size: 9.5,
        font: fontItalic,
        color: rgb(0.04, 0.28, 0.52)
      });
    } else {
      page.drawText(sanitizePdfText(value).slice(0, 68), {
        x: 168,
        y: yPos,
        size: 10,
        font: fontRegular,
        color: rgb(0.1, 0.14, 0.2)
      });
    }
  };

  drawRow('Telah Terima Dari', opts.receivedFrom || '-', 218);
  drawRow('Uang Sejumlah', terbilang, 188, true);
  drawRow('Untuk Pembayaran', opts.paymentFor || '-', 158);

  // Nominal Box
  page.drawRectangle({
    x: 38,
    y: 66,
    width: 220,
    height: 38,
    color: rgb(0.9, 0.96, 1),
    borderColor: rgb(0.05, 0.45, 0.78),
    borderWidth: 1.2
  });
  page.drawText(sanitizePdfText(formattedRp), {
    x: 50,
    y: 79,
    size: 15,
    font: fontBold,
    color: rgb(0.04, 0.25, 0.48)
  });

  // Signature block
  const dateTxt = sanitizePdfText(opts.cityAndDate || 'Jakarta, Hari Ini').slice(0, 36);
  page.drawText(dateTxt, {
    x: 380,
    y: 118,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.2, 0.25, 0.32)
  });
  page.drawText('Penerima,', {
    x: 380,
    y: 104,
    size: 9,
    font: fontRegular,
    color: rgb(0.35, 0.4, 0.48)
  });
  page.drawText(sanitizePdfText(`( ${opts.receiverName || 'Admin Keuangan'} )`).slice(0, 34), {
    x: 380,
    y: 56,
    size: 10,
    font: fontBold,
    color: rgb(0.08, 0.12, 0.2)
  });

  await stampPdfBrandWatermark(pdfDoc);
  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size,
    ext: 'pdf',
    terbilang
  };
}

/**
 * Adobe Illustrator Style: Posterize Vector Art, Comic Halftone & CAD Blueprint
 * Single-canvas low-RAM pixel quantization (capped at 1400px)
 */
export async function applyAdobePosterizeHalftone(
  file: File,
  opts: {
    style: 'poster-vector' | 'comic-halftone' | 'blueprint-cad';
    levels: number;
  }
): Promise<{ blob: Blob; url: string; width: number; height: number; size: number }> {
  const img = await fileToImage(file);
  const maxDim = 1400;
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  if (w > maxDim || h > maxDim) {
    const sc = maxDim / Math.max(w, h);
    w = Math.round(w * sc);
    h = Math.round(h * sc);
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;

  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Kanvas gagal dibuat');
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const lv = Math.max(2, Math.min(12, Math.round(opts.levels || 4)));
    const step = 255 / (lv - 1);

    if (opts.style === 'poster-vector') {
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.round(Math.round(d[i] / step) * step);
        d[i + 1] = Math.round(Math.round(d[i + 1] / step) * step);
        d[i + 2] = Math.round(Math.round(d[i + 2] / step) * step);
      }
      ctx.putImageData(imgData, 0, 0);
    } else if (opts.style === 'blueprint-cad') {
      // Sobel-lite fast horizontal/vertical edge difference into crisp cyan-blue architectural blueprint
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          const rightIdx = (y * w + Math.min(w - 1, x + 1)) * 4;
          const downIdx = (Math.min(h - 1, y + 1) * w + x) * 4;
          const lum = d[idx] * 0.299 + d[idx + 1] * 0.587 + d[idx + 2] * 0.114;
          const lumR = d[rightIdx] * 0.299 + d[rightIdx + 1] * 0.587 + d[rightIdx + 2] * 0.114;
          const lumD = d[downIdx] * 0.299 + d[downIdx + 1] * 0.587 + d[downIdx + 2] * 0.114;
          const edge = Math.min(255, (Math.abs(lum - lumR) + Math.abs(lum - lumD)) * (lv * 0.85));
          const ratio = edge / 255;
          d[idx] = Math.round(10 + ratio * 235);
          d[idx + 1] = Math.round(42 + ratio * 208);
          d[idx + 2] = Math.round(108 + ratio * 147);
        }
      }
      ctx.putImageData(imgData, 0, 0);

      // Subtle CAD grid lines
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      const gridStep = Math.max(32, Math.round(w / 24));
      for (let gx = gridStep; gx < w; gx += gridStep) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = gridStep; gy < h; gy += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // 'comic-halftone' pop-art dots
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.min(255, Math.round(Math.round(d[i] / step) * step * 1.06));
        d[i + 1] = Math.min(255, Math.round(Math.round(d[i + 1] / step) * step * 1.04));
        d[i + 2] = Math.min(255, Math.round(Math.round(d[i + 2] / step) * step));
      }
      ctx.putImageData(imgData, 0, 0);

      const cell = Math.max(6, Math.round(14 - lv));
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      for (let y = 0; y < h; y += cell) {
        for (let x = 0; x < w; x += cell) {
          const idx = (y * w + x) * 4;
          const lum = (d[idx] * 0.299 + d[idx + 1] * 0.587 + d[idx + 2] * 0.114) / 255;
          const radius = (1 - lum) * (cell * 0.46);
          if (radius > 0.8) {
            ctx.beginPath();
            ctx.arc(x + cell * 0.5, y + cell * 0.5, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
    return {
      blob,
      url: URL.createObjectURL(blob),
      width: w,
      height: h,
      size: blob.size
    };
  } finally {
    releaseCanvas(canvas);
  }
}

export { BRAND_TEXT_FOOTER };

