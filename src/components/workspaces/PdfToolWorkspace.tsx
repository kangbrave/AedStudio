import React, { useState, useEffect, useRef } from 'react';
import { 
  FileText, Combine, Split, RotateCw, Stamp, 
  Download, RefreshCw, Sparkles, Plus, Trash2, Check, ScanLine 
} from 'lucide-react';
import { ToolItem, ProcessingState } from '../../types';
import { 
  mergePdfs, splitPdf, imagesToPdf, rotatePdf, 
  watermarkPdf, getPdfInfo, addPageNumbersToPdf, deletePdfPages, extractPdfReport,
  scanImagesToPdf, reorderAndDuplicatePdfPages, updatePdfMetadataProperties
} from '../../utils/pdfProcessor';

interface PdfWorkspaceProps {
  tool: ToolItem;
  file: File;
  onResetFile: () => void;
}

export const PdfToolWorkspace: React.FC<PdfWorkspaceProps> = ({ tool, file, onResetFile }) => {
  const engineId = tool.engineId || tool.id;
  const presets = tool.presetParams || {};

  const [pageCount, setPageCount] = useState<number>(1);
  const [multiFiles, setMultiFiles] = useState<File[]>([file]);

  // Settings
  const [pageRange, setPageRange] = useState<string>('1');
  const [watermarkText, setWatermarkText] = useState<string>((presets.watermarkText as string) || 'CONFIDENTIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(
    presets.watermarkOpacity !== undefined ? Number(presets.watermarkOpacity) : 0.2
  );
  const [rotationAngle, setRotationAngle] = useState<number>(
    presets.rotationAngle !== undefined ? Number(presets.rotationAngle) : 90
  );

  // New PDF Settings
  const [pageNumberPos, setPageNumberPos] = useState<'bottom-center' | 'bottom-right'>(
    (presets.pageNumberPos as 'bottom-center' | 'bottom-right') || 'bottom-center'
  );
  const [pageNumberFormat, setPageNumberFormat] = useState<'Halaman X dari Y' | 'Page X of Y' | 'X / Y'>(
    (presets.pageNumberFormat as 'Halaman X dari Y' | 'Page X of Y' | 'X / Y') || 'Halaman X dari Y'
  );
  const [deletePagesStr, setDeletePagesStr] = useState<string>('1');
  const [extractedPdfText, setExtractedPdfText] = useState<string | null>(null);

  // Scan PDF Settings
  const [scanMode, setScanMode] = useState<'bw-crisp' | 'magic-color' | 'grayscale' | 'original'>(
    (presets.scanMode as 'bw-crisp' | 'magic-color' | 'grayscale' | 'original') || 'bw-crisp'
  );
  const [scanPaperSize, setScanPaperSize] = useState<'a4' | 'f4' | 'auto'>(
    (presets.scanPaperSize as 'a4' | 'f4' | 'auto') || 'a4'
  );
  const [scanContrast, setScanContrast] = useState<number>(
    presets.scanContrast !== undefined ? Number(presets.scanContrast) : 62
  );
  const [scanMargin, setScanMargin] = useState<boolean>(true);

  // Reorder & Duplicate + Metadata Editor Settings
  const [reorderStr, setReorderStr] = useState<string>('1');
  const [reverseAllPages, setReverseAllPages] = useState<boolean>(Boolean(presets.reverseAllPages));
  const [metaTitle, setMetaTitle] = useState<string>((presets.metaTitle as string) || 'Dokumen Resmi AED Studio');
  const [metaAuthor, setMetaAuthor] = useState<string>('AED STUDIO CREATIVE');
  const [metaSubject, setMetaSubject] = useState<string>((presets.metaSubject as string) || 'Arsip Dokumen Digital');
  const [metaKeywords, setMetaKeywords] = useState<string>('dokumen, resmi, pdf, aed studio creative');

  // Processing state
  const [procState, setProcState] = useState<ProcessingState>({
    isProcessing: false,
    progress: 0,
    statusText: '',
    error: null,
    resultUrl: null,
    resultFilename: null,
    resultSize: null,
    originalSize: file.size
  });

  const resultUrlRef = useRef<string>('');

  useEffect(() => {
    setMultiFiles([file]);
    if (file.type.includes('pdf') || file.name.toLowerCase().endsWith('.pdf')) {
      getPdfInfo(file)
        .then(info => {
          setPageCount(info.pageCount);
          setPageRange(`1-${info.pageCount}`);
          setReorderStr(Array.from({ length: info.pageCount }, (_, idx) => idx + 1).join(', '));
          if (info.title && !presets.metaTitle) setMetaTitle(info.title);
        })
        .catch(() => {});
    }
  }, [file, presets.metaTitle]);

  useEffect(() => {
    return () => {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = '';
      }
    };
  }, []);

  const handleProcess = async () => {
    try {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = '';
      }
      setProcState(prev => ({ ...prev, isProcessing: true, error: null, resultUrl: null, statusText: 'Memproses berkas PDF...' }));

      let resUrl = '';
      let resSize = 0;
      let filename = `aed_${file.name}`;

      if (engineId === 'pdf-scanner') {
        const res = await scanImagesToPdf(multiFiles, {
          mode: scanMode,
          paperSize: scanPaperSize,
          contrastBoost: scanContrast,
          addMargin: scanMargin
        });
        resUrl = res.url;
        resSize = res.size;
        filename = `scan_dokumen_${res.pageCount}hal_${scanMode}.pdf`;
      } else if (engineId === 'pdf-merge') {
        const res = await mergePdfs(multiFiles);
        resUrl = res.url;
        resSize = res.size;
        filename = `merged_${multiFiles.length}_dokumen.pdf`;
      } else if (engineId === 'pdf-split') {
        const res = await splitPdf(file, pageRange);
        resUrl = res.url;
        resSize = res.size;
        filename = `extracted_p${pageRange.replace(/[^0-9-]/g, '')}_${file.name}`;
      } else if (engineId === 'pdf-image-to-pdf') {
        const res = await imagesToPdf(multiFiles);
        resUrl = res.url;
        resSize = res.size;
        filename = `converted_images.pdf`;
      } else if (engineId === 'pdf-watermark') {
        const res = await watermarkPdf(file, watermarkText, watermarkOpacity);
        resUrl = res.url;
        resSize = res.size;
        filename = `watermarked_${file.name}`;
      } else if (engineId === 'pdf-rotate') {
        const res = await rotatePdf(file, rotationAngle);
        resUrl = res.url;
        resSize = res.size;
        filename = `rotated_${rotationAngle}deg_${file.name}`;
      } else if (engineId === 'pdf-page-number') {
        const res = await addPageNumbersToPdf(file, pageNumberPos, 1, pageNumberFormat);
        resUrl = res.url;
        resSize = res.size;
        filename = `numbered_${file.name}`;
      } else if (engineId === 'pdf-delete-pages') {
        const res = await deletePdfPages(file, deletePagesStr);
        resUrl = res.url;
        resSize = res.size;
        filename = `reduced_${res.remainingPages}pages_${file.name}`;
      } else if (engineId === 'pdf-extract-text') {
        const res = await extractPdfReport(file);
        setExtractedPdfText(res.text);
        resUrl = res.url;
        resSize = res.size;
        filename = `laporan_struktur_${file.name.replace(/\.[^/.]+$/, '')}.txt`;
      } else if (engineId === 'pdf-reorder-duplicate') {
        const res = await reorderAndDuplicatePdfPages(file, reorderStr, reverseAllPages);
        resUrl = res.url;
        resSize = res.size;
        filename = `reordered_${res.outputPages}hal_${file.name}`;
      } else if (engineId === 'pdf-metadata-editor') {
        const res = await updatePdfMetadataProperties(file, {
          title: metaTitle,
          author: metaAuthor,
          subject: metaSubject,
          keywords: metaKeywords
        });
        resUrl = res.url;
        resSize = res.size;
        filename = `metadata_${file.name}`;
      }

      resultUrlRef.current = resUrl;
      setProcState({
        isProcessing: false,
        progress: 100,
        statusText: 'Dokumen PDF siap diunduh!',
        error: null,
        resultUrl: resUrl,
        resultFilename: filename,
        resultSize: resSize,
        originalSize: file.size
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Gagal memproses dokumen PDF';
      setProcState(prev => ({
        ...prev,
        isProcessing: false,
        error: errMsg
      }));
    }
  };

  const formatKB = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* Summary bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-[#0f172a] border border-white/10 rounded-xl text-xs text-slate-300">
        <div className="flex items-center gap-2 truncate max-w-md">
          <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
          <span className="font-semibold text-white truncate">{file.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatKB(file.size)}</span>
          {file.type.includes('pdf') && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{pageCount} Halaman</span>
            </>
          )}
        </div>
        <button
          onClick={onResetFile}
          className="text-xs text-slate-400 hover:text-white underline underline-offset-2 transition-colors whitespace-nowrap"
        >
          Ganti File
        </button>
      </div>

      <div className="bg-[#0f172a] border border-white/10 rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-white/10">
          {engineId === 'pdf-scanner' ? (
            <ScanLine className="w-4 h-4 text-sky-400" />
          ) : (
            <FileText className="w-4 h-4 text-indigo-400" />
          )}
          <h4 className="text-sm font-semibold text-white">Konfigurasi {tool.title}</h4>
        </div>

        {/* Scan Dokumen ke PDF (CamScanner) */}
        {engineId === 'pdf-scanner' && (
          <div className="space-y-4 text-xs">
            <div>
              <label className="text-slate-300 block mb-1.5 font-medium">Mode Pemindaian Dokumen</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'bw-crisp', label: 'B&W Dokumen Tajam' },
                  { id: 'magic-color', label: 'Magic Color Cerah' },
                  { id: 'grayscale', label: 'Abu-abu Resmi' },
                  { id: 'original', label: 'Warna Asli' }
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setScanMode(m.id as typeof scanMode)}
                    className={`py-2.5 px-2.5 rounded-xl border font-semibold transition-colors cursor-pointer ${
                      scanMode === m.id
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-[#111827] text-slate-300 border-white/10 hover:border-white/20'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-slate-300 block mb-1 font-medium">Ukuran Kertas Cetak</label>
                <select
                  value={scanPaperSize}
                  onChange={(e) => setScanPaperSize(e.target.value as typeof scanPaperSize)}
                  className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-xs text-white"
                >
                  <option value="a4">A4 Standar (210 × 297 mm)</option>
                  <option value="f4">F4 / Folio Indonesia</option>
                  <option value="auto">Otomatis Mengikuti Rasio Foto</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Ketajaman Tinta &amp; Pemutih Kertas</span>
                  <span className="font-mono tabular-nums text-sky-400">{scanContrast}%</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="95"
                  value={scanContrast}
                  onChange={(e) => setScanContrast(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={scanMargin}
                onChange={(e) => setScanMargin(e.target.checked)}
                className="rounded accent-indigo-500"
              />
              <span>Tambahkan margin putih rapi di sekeliling halaman scan</span>
            </label>

            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-slate-300 font-medium">
                  Halaman Foto yang Akan Di-Scan ({multiFiles.length} halaman)
                </span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg cursor-pointer transition-colors">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Halaman Foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) {
                        setMultiFiles((prev) => [...prev, ...Array.from(e.target.files || [])]);
                      }
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                {multiFiles.map((f, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2 bg-[#111827] border border-white/10 rounded-lg"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-5 h-5 rounded bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-mono text-[10px]">
                        {idx + 1}
                      </span>
                      <span className="truncate text-white font-medium">{f.name}</span>
                    </div>
                    {multiFiles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setMultiFiles(multiFiles.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-rose-400 ml-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Merge PDF */}
        {engineId === 'pdf-merge' && (
          <div className="space-y-4">
            <label className="text-xs text-slate-300 block">Daftar Berkas PDF untuk Digabung ({multiFiles.length} file)</label>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {multiFiles.map((f, i) => (
                <div key={i} className="flex items-center justify-between p-2.5 bg-[#111827] border border-white/5 rounded-xl text-xs">
                  <div className="flex items-center gap-2 truncate">
                    <span className="w-5 h-5 rounded-md bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-mono text-[10px]">
                      {i + 1}
                    </span>
                    <span className="truncate text-white font-medium">{f.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">({formatKB(f.size)})</span>
                  </div>
                  {multiFiles.length > 1 && (
                    <button
                      onClick={() => setMultiFiles(multiFiles.filter((_, idx) => idx !== i))}
                      className="text-slate-400 hover:text-rose-400 ml-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 px-3 py-2 text-xs bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 rounded-lg hover:bg-indigo-600/30 cursor-pointer transition-colors">
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah PDF Tambahan</span>
              <input
                type="file"
                accept="application/pdf"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) {
                    setMultiFiles(prev => [...prev, ...Array.from(e.target.files || [])]);
                  }
                }}
              />
            </label>
          </div>
        )}

        {/* Split PDF */}
        {engineId === 'pdf-split' && (
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-300 block mb-1">
                Tentukan Nomor Halaman yang Ingin Diekstrak
              </label>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder="Contoh: 1, 3-5, 8"
                className="w-full px-3.5 py-2.5 bg-[#111827] border border-white/10 rounded-xl text-sm text-white font-mono"
              />
              <p className="text-[11px] text-slate-400 mt-1.5">
                Total halaman dokumen ini: <strong className="text-indigo-300 font-mono">{pageCount}</strong> halaman. Anda dapat memisahkan dengan koma atau tanda hubung (-).
              </p>
            </div>
          </div>
        )}

        {/* Image to PDF */}
        {engineId === 'pdf-image-to-pdf' && (
          <div className="space-y-4">
            <label className="text-xs text-slate-300 block">Gambar yang Akan Dikompilasi Menjadi PDF ({multiFiles.length} gambar)</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {multiFiles.map((f, i) => (
                <div key={i} className="p-2 bg-[#111827] border border-white/5 rounded-lg text-xs flex flex-col justify-between">
                  <span className="truncate text-white text-[11px] font-medium">{f.name}</span>
                  <span className="text-[10px] text-slate-400 mt-1 font-mono">{formatKB(f.size)}</span>
                </div>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 px-3 py-2 text-xs bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 rounded-lg hover:bg-indigo-600/30 cursor-pointer transition-colors">
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Gambar Lain</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) {
                    setMultiFiles(prev => [...prev, ...Array.from(e.target.files || [])]);
                  }
                }}
              />
            </label>
          </div>
        )}

        {/* Watermark PDF */}
        {engineId === 'pdf-watermark' && (
          <div className="space-y-4">
            <div>
              <label className="text-xs text-slate-300 block mb-1">Teks Cap Air (Watermark)</label>
              <input
                type="text"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#111827] border border-white/10 rounded-xl text-sm text-white font-mono"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-300 mb-1">
                <span>Transparansi Teks</span>
                <span className="font-mono tabular-nums">{Math.round(watermarkOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.8"
                step="0.05"
                value={watermarkOpacity}
                onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>
          </div>
        )}

        {/* Rotate PDF */}
        {engineId === 'pdf-rotate' && (
          <div className="space-y-3">
            <label className="text-xs text-slate-300 block">Putar Semua Halaman</label>
            <div className="grid grid-cols-3 gap-3">
              {[90, 180, 270].map((deg) => (
                <button
                  key={deg}
                  onClick={() => setRotationAngle(deg)}
                  className={`py-3 px-4 text-xs font-semibold rounded-xl border transition-all text-center ${
                    rotationAngle === deg
                      ? 'bg-indigo-600 text-white border-indigo-500'
                      : 'bg-[#111827] text-slate-300 border-white/10 hover:border-white/20'
                  }`}
                >
                  {deg}° Searah Jarum Jam
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Page Numbering Controls */}
        {engineId === 'pdf-page-number' && (
          <div className="space-y-4 text-xs">
            <div>
              <label className="text-slate-300 block mb-1.5 font-medium">Format Penomoran</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  'Halaman X dari Y',
                  'Page X of Y',
                  'X / Y'
                ].map((fmt) => (
                  <button
                    key={fmt}
                    onClick={() => setPageNumberFormat(fmt as any)}
                    className={`py-2 text-[11px] font-medium rounded-lg border transition-all ${
                      pageNumberFormat === fmt
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-[#111827] text-slate-300 border-white/10'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-slate-300 block mb-1.5 font-medium">Posisi Nomor Halaman</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setPageNumberPos('bottom-center')}
                  className={`py-2 text-xs font-semibold rounded-lg border transition-all ${
                    pageNumberPos === 'bottom-center'
                      ? 'bg-indigo-600 text-white border-indigo-500'
                      : 'bg-[#111827] text-slate-300 border-white/10'
                  }`}
                >
                  Bawah Tengah
                </button>
                <button
                  onClick={() => setPageNumberPos('bottom-right')}
                  className={`py-2 text-xs font-semibold rounded-lg border transition-all ${
                    pageNumberPos === 'bottom-right'
                      ? 'bg-indigo-600 text-white border-indigo-500'
                      : 'bg-[#111827] text-slate-300 border-white/10'
                  }`}
                >
                  Bawah Kanan
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Pages Controls */}
        {engineId === 'pdf-delete-pages' && (
          <div className="space-y-3 text-xs">
            <label className="text-slate-300 block mb-1 font-medium">
              Nomor Halaman yang Ingin Dihapus
            </label>
            <input
              type="text"
              value={deletePagesStr}
              onChange={(e) => setDeletePagesStr(e.target.value)}
              className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-sm text-white font-mono"
              placeholder="Contoh: 1, 3, 5-7"
            />
            <p className="text-[11px] text-slate-400">
              Dokumen ini memiliki total <span className="text-indigo-400 font-mono font-semibold">{pageCount}</span> halaman. Masukkan halaman yang ingin dibuang.
            </p>
          </div>
        )}

        {/* Extract Text & Report */}
        {engineId === 'pdf-extract-text' && (
          <div className="space-y-3 text-xs">
            <div className="p-3 bg-indigo-950/30 border border-indigo-500/20 rounded-xl text-indigo-200">
              Ekstraksi informasi metadata, jumlah halaman, dan struktur dokumen PDF menjadi laporan teks rapi (.txt) yang dapat disalin atau diunduh.
            </div>
            {extractedPdfText && (
              <div className="mt-2 p-3 bg-black/40 border border-white/10 rounded-lg max-h-48 overflow-y-auto font-mono text-[11px] text-slate-300 whitespace-pre-wrap">
                {extractedPdfText}
              </div>
            )}
          </div>
        )}

        {/* Reorder & Duplicate PDF Pages */}
        {engineId === 'pdf-reorder-duplicate' && (
          <div className="space-y-3.5 text-xs">
            <div>
              <label className="text-slate-300 block mb-1 font-medium">
                Urutan Halaman Baru (Bisa Acak atau Duplikat Nomor yang Sama)
              </label>
              <input
                type="text"
                disabled={reverseAllPages}
                value={reorderStr}
                onChange={(e) => setReorderStr(e.target.value)}
                placeholder="Contoh: 2, 1, 1, 3-5"
                className="w-full px-3.5 py-2.5 bg-[#111827] disabled:opacity-50 border border-white/10 rounded-xl text-sm text-white font-mono"
              />
              <p className="text-[11px] text-slate-400 mt-1.5">
                Total halaman asli: <strong className="text-indigo-300 font-mono">{pageCount}</strong>. Ketik misal <code className="text-sky-300">1, 1, 2</code> untuk menggandakan halaman 1.
              </p>
            </div>

            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={reverseAllPages}
                onChange={(e) => setReverseAllPages(e.target.checked)}
                className="rounded accent-indigo-500"
              />
              <span>Balikkan seluruh urutan halaman otomatis (dari akhir ke awal)</span>
            </label>
          </div>
        )}

        {/* Edit Metadata & Info PDF */}
        {engineId === 'pdf-metadata-editor' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div>
              <label className="text-slate-300 block mb-1 font-medium">Judul Dokumen (Title)</label>
              <input
                type="text"
                value={metaTitle}
                onChange={(e) => setMetaTitle(e.target.value)}
                className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="text-slate-300 block mb-1 font-medium">Penulis / Instansi (Author)</label>
              <input
                type="text"
                value={metaAuthor}
                onChange={(e) => setMetaAuthor(e.target.value)}
                className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="text-slate-300 block mb-1 font-medium">Subjek / Perihal</label>
              <input
                type="text"
                value={metaSubject}
                onChange={(e) => setMetaSubject(e.target.value)}
                className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="text-slate-300 block mb-1 font-medium">Kata Kunci (Pisahkan Koma)</label>
              <input
                type="text"
                value={metaKeywords}
                onChange={(e) => setMetaKeywords(e.target.value)}
                className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white font-mono"
              />
            </div>
          </div>
        )}

        {/* Action Button */}
        <div className="pt-2">
          {!procState.resultUrl ? (
            <button
              onClick={handleProcess}
              disabled={procState.isProcessing}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-semibold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              {procState.isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-white" />
                  <span>Memproses PDF...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-indigo-200" />
                  <span>Proses Dokumen Sekarang</span>
                </>
              )}
            </button>
          ) : (
            <div className="space-y-2">
              <a
                href={procState.resultUrl}
                download={procState.resultFilename || 'aed_dokumen_output.pdf'}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  {engineId === 'pdf-extract-text' ? 'Unduh Laporan TXT' : 'Unduh PDF'} ({formatKB(procState.resultSize || 0)})
                </span>
              </a>
              <button
                onClick={() => setProcState(prev => ({ ...prev, resultUrl: null }))}
                className="w-full py-2 text-xs text-slate-400 hover:text-white transition-colors"
              >
                Sesuaikan Ulang
              </button>
            </div>
          )}

          {procState.error && (
            <p className="mt-3 text-xs text-rose-400 bg-rose-950/40 border border-rose-800/30 p-2.5 rounded-lg">
              {procState.error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
