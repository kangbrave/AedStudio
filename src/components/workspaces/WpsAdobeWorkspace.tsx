import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Download,
  RefreshCw,
  Sparkles,
  PenTool,
  ShieldCheck,
  Sliders,
  Palette,
  Copy,
  Check,
  Eraser,
  Briefcase,
  Table
} from 'lucide-react';
import { ToolItem, ProcessingState } from '../../types';
import {
  extractTextFromDocxOrTextFile,
  convertWordOrTextToPdf,
  buildWordDocBlob,
  convertPdfToWpsWord,
  parseSpreadsheetRows,
  exportWpsSpreadsheet,
  WPS_TEMPLATES,
  signPdfDocument,
  flattenAndSealPdfDocument,
  applyAdobeLightroomStudio,
  generateAdobeColorSwatchSheet,
  AdobeSwatchItem,
  generateWpsKwitansiPayment,
  terbilangRupiah,
  applyAdobePosterizeHalftone
} from '../../utils/wpsAdobeProcessor';

interface WpsAdobeWorkspaceProps {
  tool: ToolItem;
  file: File;
  onResetFile: () => void;
}

export const WpsAdobeWorkspace: React.FC<WpsAdobeWorkspaceProps> = ({
  tool,
  file,
  onResetFile
}) => {
  const engineId = tool.engineId || tool.id;
  const presets = tool.presetParams || {};

  // Shared preview & URL cleanup
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string>('');
  const resultUrlRef = useRef<string>('');

  // 1 & 4. WPS Word / Document / Template states
  const initialTemplateKey =
    presets.templateKey && WPS_TEMPLATES[presets.templateKey as string]
      ? (presets.templateKey as string)
      : 'surat-resmi';
  const [templateKey, setTemplateKey] = useState<keyof typeof WPS_TEMPLATES>(initialTemplateKey);
  const [docTitle, setDocTitle] = useState<string>(
    WPS_TEMPLATES[initialTemplateKey].defaultTitle
  );
  const [docBody, setDocBody] = useState<string>(WPS_TEMPLATES[initialTemplateKey].content);
  const [pageSize, setPageSize] = useState<'a4' | 'f4'>(
    (presets.pageSize as 'a4' | 'f4') || 'a4'
  );
  const [fontSize, setFontSize] = useState<number>(
    presets.fontSize !== undefined ? Number(presets.fontSize) : 11
  );
  const [templateExportFmt, setTemplateExportFmt] = useState<'pdf' | 'doc'>(
    (presets.templateExportFmt as 'pdf' | 'doc') || 'pdf'
  );

  // 2. PDF -> WPS Word preview
  const [extractedWordText, setExtractedWordText] = useState<string>('');
  const [extractedPageCount, setExtractedPageCount] = useState<number>(0);

  // 3. WPS Spreadsheet states
  const [rawSheetText, setRawSheetText] = useState<string>('');
  const [sheetRows, setSheetRows] = useState<string[][]>([]);
  const [sheetTitle, setSheetTitle] = useState<string>('Rekap Data WPS');
  const [sheetTargetFmt, setSheetTargetFmt] = useState<'xls' | 'pdf' | 'csv'>(
    (presets.sheetTargetFmt as 'xls' | 'pdf' | 'csv') || 'xls'
  );

  // 5. Adobe Sign PDF states
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const [hasSignatureStroke, setHasSignatureStroke] = useState<boolean>(false);
  const [inkColor, setInkColor] = useState<'#0f172a' | '#0284c7' | '#1e3a8a'>(
    (presets.inkColor as '#0f172a' | '#0284c7' | '#1e3a8a') || '#0f172a'
  );
  const [signerName, setSignerName] = useState<string>('Penanggung Jawab Dokumen');
  const [signDate, setSignDate] = useState<string>(() =>
    new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    })
  );
  const [signPageTarget, setSignPageTarget] = useState<'last' | 'first' | 'all'>(
    (presets.signPageTarget as 'last' | 'first' | 'all') || 'last'
  );
  const [signPosition, setSignPosition] = useState<'bottom-right' | 'bottom-left'>(
    (presets.signPosition as 'bottom-right' | 'bottom-left') || 'bottom-right'
  );

  // 6. Adobe Flatten & Seal states
  const [sealLabel, setSealLabel] = useState<string>(
    (presets.sealLabel as string) || 'DOKUMEN RESMI TERVERIFIKASI'
  );
  const [sealDocId, setSealDocId] = useState<string>(
    () => `AED-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`
  );

  // 7. Adobe Lightroom Studio states
  const [lrPreset, setLrPreset] = useState<
    'portrait-warm' | 'editorial-matte' | 'vivid-commercial' | 'bw-fineart'
  >((presets.lrPreset as 'portrait-warm' | 'editorial-matte' | 'vivid-commercial' | 'bw-fineart') || 'portrait-warm');
  const [lrExposure, setLrExposure] = useState<number>(
    presets.lrExposure !== undefined ? Number(presets.lrExposure) : 8
  );
  const [lrShadows, setLrShadows] = useState<number>(
    presets.lrShadows !== undefined ? Number(presets.lrShadows) : 18
  );
  const [lrDehaze, setLrDehaze] = useState<number>(
    presets.lrDehaze !== undefined ? Number(presets.lrDehaze) : 14
  );
  const [lrVibrance, setLrVibrance] = useState<number>(
    presets.lrVibrance !== undefined ? Number(presets.lrVibrance) : 20
  );

  // 8. Adobe Color Swatch states
  const [swatches, setSwatches] = useState<AdobeSwatchItem[]>([]);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  // 9. WPS Kwitansi & Nota Pembayaran states
  const [kwtCompany, setKwtCompany] = useState<string>('AED STUDIO CREATIVE');
  const [kwtNo, setKwtNo] = useState<string>(() => `KWT-${new Date().getFullYear()}-0108`);
  const [kwtFrom, setKwtFrom] = useState<string>('Bapak / Ibu Pelanggan');
  const [kwtAmount, setKwtAmount] = useState<number>(1500000);
  const [kwtFor, setKwtFor] = useState<string>(
    (presets.kwtFor as string) || 'Jasa Produksi Desain & Pengolahan Dokumen Digital'
  );
  const [kwtCityDate, setKwtCityDate] = useState<string>(() =>
    `Jakarta, ${new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}`
  );
  const [kwtReceiver, setKwtReceiver] = useState<string>('Bagian Administrasi & Keuangan');
  const [kwtFmt, setKwtFmt] = useState<'pdf' | 'doc'>(
    (presets.kwtFmt as 'pdf' | 'doc') || 'pdf'
  );

  // 10. Adobe Illustrator Posterize & Halftone states
  const [aiPosterStyle, setAiPosterStyle] = useState<'poster-vector' | 'comic-halftone' | 'blueprint-cad'>(
    (presets.aiPosterStyle as 'poster-vector' | 'comic-halftone' | 'blueprint-cad') || 'poster-vector'
  );
  const [aiPosterLevels, setAiPosterLevels] = useState<number>(
    presets.aiPosterLevels !== undefined ? Number(presets.aiPosterLevels) : 5
  );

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

  // Load initial file content according to active tool
  useEffect(() => {
    let localImgUrl = '';

    if (
      engineId === 'adobe-psd-lightroom' ||
      engineId === 'adobe-color-swatch' ||
      engineId === 'adobe-posterize-halftone'
    ) {
      localImgUrl = URL.createObjectURL(file);
      setImagePreviewUrl(localImgUrl);
    }

    if (engineId === 'wps-word-to-pdf') {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      setDocTitle(cleanName || 'Dokumen Resmi Aed Studio');
      extractTextFromDocxOrTextFile(file)
        .then((txt) => {
          if (txt) setDocBody(txt);
        })
        .catch(() => {});
    } else if (engineId === 'wps-doc-template') {
      const tpl = WPS_TEMPLATES[templateKey];
      setDocTitle(tpl.defaultTitle);
      setDocBody(tpl.content);
    } else if (engineId === 'wps-excel-converter') {
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      setSheetTitle(cleanName || 'Tabel Data WPS');
      file
        .text()
        .then((raw) => {
          setRawSheetText(raw);
          setSheetRows(parseSpreadsheetRows(raw));
        })
        .catch(() => {});
    }

    return () => {
      if (localImgUrl) URL.revokeObjectURL(localImgUrl);
    };
  }, [file, engineId]);

  // Clear signature canvas cleanly on mount of adobe-sign-pdf
  useEffect(() => {
    if (engineId !== 'adobe-sign-pdf') return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasSignatureStroke(false);
  }, [engineId]);

  // Cleanup Blob URL & signature canvas RAM on unmount
  useEffect(() => {
    return () => {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = '';
      }
      if (sigCanvasRef.current) {
        sigCanvasRef.current.width = 0;
        sigCanvasRef.current.height = 0;
      }
    };
  }, []);

  const handleSelectTemplate = (key: keyof typeof WPS_TEMPLATES) => {
    setTemplateKey(key);
    setDocTitle(WPS_TEMPLATES[key].defaultTitle);
    setDocBody(WPS_TEMPLATES[key].content);
    setProcState((prev) => ({ ...prev, resultUrl: null }));
  };

  // Pointer drawing handlers for Adobe e-Sign pad
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const handleSigPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    isDrawingRef.current = true;
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setHasSignatureStroke(true);
  };

  const handleSigPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !sigCanvasRef.current) return;
    const ctx = sigCanvasRef.current.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handleSigPointerUp = () => {
    isDrawingRef.current = false;
  };

  const clearSignaturePad = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignatureStroke(false);
  };

  const handleProcess = async () => {
    try {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = '';
      }
      setProcState((prev) => ({
        ...prev,
        isProcessing: true,
        error: null,
        resultUrl: null,
        statusText: 'Memproses dokumen & media...'
      }));

      const baseName = file.name.replace(/\.[^/.]+$/, '') || 'dokumen_aed';
      let resUrl = '';
      let resSize = 0;
      let filename = `${baseName}_aed.pdf`;

      if (engineId === 'wps-word-to-pdf') {
        const res = await convertWordOrTextToPdf({
          title: docTitle,
          bodyText: docBody,
          pageSize,
          fontSize
        });
        resUrl = res.url;
        resSize = res.size;
        filename = `${baseName}_${pageSize.toUpperCase()}.pdf`;
      } else if (engineId === 'wps-pdf-to-word') {
        if (!extractedWordText) {
          const res = await convertPdfToWpsWord(file);
          setExtractedWordText(res.extractedText);
          setExtractedPageCount(res.pageCount);
          resUrl = res.url;
          resSize = res.size;
        } else {
          const rebuilt = buildWordDocBlob(baseName, extractedWordText.split(/\r?\n/));
          resUrl = rebuilt.url;
          resSize = rebuilt.size;
        }
        filename = `${baseName}_wps_editable.doc`;
      } else if (engineId === 'wps-excel-converter') {
        const rows = parseSpreadsheetRows(rawSheetText);
        setSheetRows(rows);
        const res = await exportWpsSpreadsheet(rows, sheetTitle, sheetTargetFmt);
        resUrl = res.url;
        resSize = res.size;
        filename = `${(sheetTitle || baseName).replace(/\s+/g, '_').toLowerCase()}.${res.ext}`;
      } else if (engineId === 'wps-doc-template') {
        const slug = templateKey.replace(/-/g, '_');
        if (templateExportFmt === 'doc') {
          const wordRes = buildWordDocBlob(docTitle, docBody.split(/\r?\n/));
          resUrl = wordRes.url;
          resSize = wordRes.size;
          filename = `wps_${slug}_aed.doc`;
        } else {
          const pdfRes = await convertWordOrTextToPdf({
            title: docTitle,
            bodyText: docBody,
            pageSize,
            fontSize
          });
          resUrl = pdfRes.url;
          resSize = pdfRes.size;
          filename = `wps_${slug}_aed.pdf`;
        }
      } else if (engineId === 'adobe-sign-pdf') {
        const canvas = sigCanvasRef.current;
        if (!canvas || !hasSignatureStroke) {
          throw new Error('Silakan goreskan tanda tangan pada kotak kanvas terlebih dahulu.');
        }
        const sigDataUrl = canvas.toDataURL('image/png');
        const res = await signPdfDocument(file, sigDataUrl, {
          signerName,
          signDate,
          pageTarget: signPageTarget,
          position: signPosition
        });
        resUrl = res.url;
        resSize = res.size;
        filename = `signed_${baseName}.pdf`;
      } else if (engineId === 'adobe-protect-flatten') {
        const res = await flattenAndSealPdfDocument(file, sealLabel, sealDocId);
        resUrl = res.url;
        resSize = res.size;
        filename = `sealed_flattened_${baseName}.pdf`;
      } else if (engineId === 'adobe-psd-lightroom') {
        const res = await applyAdobeLightroomStudio(file, {
          preset: lrPreset,
          exposure: lrExposure,
          shadows: lrShadows,
          dehaze: lrDehaze,
          vibrance: lrVibrance
        });
        resUrl = res.url;
        resSize = res.size;
        filename = `lightroom_${lrPreset}_${baseName}.jpg`;
      } else if (engineId === 'adobe-color-swatch') {
        const res = await generateAdobeColorSwatchSheet(file);
        setSwatches(res.swatches);
        resUrl = res.url;
        resSize = res.size;
        filename = `adobe_palette_${baseName}.png`;
      } else if (engineId === 'wps-kwitansi-nota') {
        const res = await generateWpsKwitansiPayment({
          receiptNumber: kwtNo,
          receivedFrom: kwtFrom,
          amountRp: kwtAmount,
          paymentFor: kwtFor,
          cityAndDate: kwtCityDate,
          receiverName: kwtReceiver,
          companyName: kwtCompany,
          exportFormat: kwtFmt
        });
        resUrl = res.url;
        resSize = res.size;
        filename = `kwitansi_${kwtNo.replace(/[^a-zA-Z0-9_-]/g, '_')}.${res.ext}`;
      } else if (engineId === 'adobe-posterize-halftone') {
        const res = await applyAdobePosterizeHalftone(file, {
          style: aiPosterStyle,
          levels: aiPosterLevels
        });
        resUrl = res.url;
        resSize = res.size;
        filename = `illustrator_${aiPosterStyle}_${baseName}.jpg`;
      }

      resultUrlRef.current = resUrl;
      setProcState({
        isProcessing: false,
        progress: 100,
        statusText: 'Selesai diproses!',
        error: null,
        resultUrl: resUrl,
        resultFilename: filename,
        resultSize: resSize,
        originalSize: file.size
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses berkas WPS / Adobe';
      setProcState((prev) => ({
        ...prev,
        isProcessing: false,
        error: msg
      }));
    }
  };

  const formatKB = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleCopyHex = (hex: string) => {
    navigator.clipboard?.writeText(hex).catch(() => {});
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 1500);
  };

  const isVisualAdobeTool =
    engineId === 'adobe-psd-lightroom' ||
    engineId === 'adobe-color-swatch' ||
    engineId === 'adobe-posterize-halftone';

  return (
    <div className="space-y-5">
      {/* Clean unboxed metadata header */}
      {engineId !== 'wps-doc-template' && engineId !== 'wps-kwitansi-nota' && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-white/10 rounded-xl text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2 truncate max-w-md">
            <Briefcase className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span className="font-semibold text-slate-900 dark:text-white truncate">
              {file.name}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{formatKB(file.size)}</span>
          </div>
          <button
            onClick={onResetFile}
            className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            Ganti Berkas
          </button>
        </div>
      )}

      {/* VISUAL ADOBE TOOLS (Lightroom & Color Swatch) */}
      {isVisualAdobeTool ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Preview */}
          <div className="lg:col-span-7 bg-slate-100 dark:bg-[#0b1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4 flex flex-col items-center justify-center min-h-[320px] relative">
            <div className="self-start mb-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {procState.resultUrl ? 'Hasil Pratinjau (Watermark Aktif)' : 'Foto Sumber'}
            </div>
            <img
              src={procState.resultUrl || imagePreviewUrl}
              decoding="async"
              alt="Pratinjau Adobe Studio"
              className="max-h-[360px] max-w-full object-contain rounded-lg shadow-sm"
            />

            {/* Extracted Swatch Cards for Adobe Color */}
            {engineId === 'adobe-color-swatch' && swatches.length > 0 && (
              <div className="mt-4 w-full grid grid-cols-2 sm:grid-cols-3 gap-2 pt-3 border-t border-slate-200 dark:border-white/10">
                {swatches.map((sw, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleCopyHex(sw.hex)}
                    className="p-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 flex items-center gap-2.5 text-left hover:border-sky-400 transition-colors cursor-pointer"
                  >
                    <span
                      className="w-7 h-7 rounded-md shrink-0 border border-black/10"
                      style={{ backgroundColor: sw.hex }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-mono font-bold text-slate-900 dark:text-white flex items-center gap-1">
                        <span>{sw.hex}</span>
                        {copiedHex === sw.hex ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3 text-slate-400" />
                        )}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                        CMYK {sw.cmyk.join('/')}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Controls */}
          <div className="lg:col-span-5 bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-white/10">
              {engineId === 'adobe-psd-lightroom' ? (
                <Sliders className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              ) : (
                <Palette className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              )}
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                {tool.title}
              </h4>
            </div>

            {engineId === 'adobe-psd-lightroom' && (
              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1.5">
                    Preset Karakter Warna
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'portrait-warm', label: 'Portrait Warm' },
                      { id: 'editorial-matte', label: 'Editorial Matte' },
                      { id: 'vivid-commercial', label: 'Vivid Commercial' },
                      { id: 'bw-fineart', label: 'B&W Fine Art' }
                    ].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setLrPreset(p.id as typeof lrPreset)}
                        className={`py-2 px-2.5 rounded-lg border font-semibold transition-colors cursor-pointer ${
                          lrPreset === p.id
                            ? 'bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-500'
                            : 'bg-slate-50 dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-300 mb-1">
                    <span>Exposure (Cahaya)</span>
                    <span className="font-mono tabular-nums">{lrExposure > 0 ? `+${lrExposure}` : lrExposure}</span>
                  </div>
                  <input
                    type="range"
                    min="-40"
                    max="40"
                    value={lrExposure}
                    onChange={(e) => setLrExposure(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-300 mb-1">
                    <span>Shadows Recovery</span>
                    <span className="font-mono tabular-nums">{lrShadows > 0 ? `+${lrShadows}` : lrShadows}</span>
                  </div>
                  <input
                    type="range"
                    min="-40"
                    max="40"
                    value={lrShadows}
                    onChange={(e) => setLrShadows(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-300 mb-1">
                    <span>Dehaze (Penjernih Kabut)</span>
                    <span className="font-mono tabular-nums">{lrDehaze}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="50"
                    value={lrDehaze}
                    onChange={(e) => setLrDehaze(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-300 mb-1">
                    <span>Vibrance</span>
                    <span className="font-mono tabular-nums">{lrVibrance > 0 ? `+${lrVibrance}` : lrVibrance}</span>
                  </div>
                  <input
                    type="range"
                    min="-40"
                    max="60"
                    value={lrVibrance}
                    onChange={(e) => setLrVibrance(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
              </div>
            )}

            {engineId === 'adobe-color-swatch' && (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Mengekstrak 6 warna dominan dari foto/desain menggunakan sampling hemat memori (80×80 px), menghitung nilai cetak CMYK &amp; RGB, serta menyusun kartu presentasi palet PNG beresolusi 1200×800 px.
              </p>
            )}

            {engineId === 'adobe-posterize-halftone' && (
              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1.5">
                    Gaya Artistik Adobe Illustrator
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    {[
                      { id: 'poster-vector', label: 'Posterize Flat Vector Art' },
                      { id: 'comic-halftone', label: 'Pop-Art Comic Halftone Dots' },
                      { id: 'blueprint-cad', label: 'Garis Sketsa Blueprint CAD' }
                    ].map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setAiPosterStyle(st.id as typeof aiPosterStyle)}
                        className={`py-2 px-3 rounded-lg border font-semibold text-left transition-colors cursor-pointer ${
                          aiPosterStyle === st.id
                            ? 'bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-500'
                            : 'bg-slate-50 dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-300 mb-1">
                    <span>Tingkat Detail Lapisan (Levels)</span>
                    <span className="font-mono tabular-nums">{aiPosterLevels} Level</span>
                  </div>
                  <input
                    type="range"
                    min="2"
                    max="10"
                    value={aiPosterLevels}
                    onChange={(e) => setAiPosterLevels(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={handleProcess}
                disabled={procState.isProcessing}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {procState.isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {engineId === 'adobe-color-swatch'
                        ? 'Ekstrak Palet & Buat Swatch PNG'
                        : engineId === 'adobe-posterize-halftone'
                        ? 'Render Seni Poster & Halftone'
                        : 'Terapkan Preset Lightroom'}
                    </span>
                  </>
                )}
              </button>

              {procState.resultUrl && (
                <a
                  href={procState.resultUrl}
                  download={procState.resultFilename || 'adobe_studio.png'}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh Hasil ({formatKB(procState.resultSize || 0)})</span>
                </a>
              )}

              {procState.error && (
                <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/30 p-2.5 rounded-lg">
                  {procState.error}
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* DOCUMENT / SPREADSHEET / ACROBAT PDF TOOLS */
        <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
          {/* 1 & 4: WPS Word to PDF / WPS Template Builder */}
          {(engineId === 'wps-word-to-pdf' || engineId === 'wps-doc-template') && (
            <div className="space-y-4">
              {engineId === 'wps-doc-template' && (
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                    Pilih Template Dokumen Siap Pakai
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(Object.keys(WPS_TEMPLATES) as Array<keyof typeof WPS_TEMPLATES>).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => handleSelectTemplate(k)}
                        className={`py-2 px-3 rounded-lg border text-xs font-semibold text-left transition-colors cursor-pointer ${
                          templateKey === k
                            ? 'bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-500'
                            : 'bg-slate-50 dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        {WPS_TEMPLATES[k].label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                    Judul Kepala Dokumen
                  </label>
                  <input
                    type="text"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                      Kertas
                    </label>
                    <select
                      value={pageSize}
                      onChange={(e) => setPageSize(e.target.value as 'a4' | 'f4')}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="a4">A4 Resmi</option>
                      <option value="f4">F4 / Folio</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                      Ukuran Huruf
                    </label>
                    <select
                      value={fontSize}
                      onChange={(e) => setFontSize(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                    >
                      <option value={10}>10 pt</option>
                      <option value={11}>11 pt</option>
                      <option value={12}>12 pt</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  Isi Naskah Dokumen (Dapat Disunting Langsung)
                </label>
                <textarea
                  rows={10}
                  value={docBody}
                  onChange={(e) => setDocBody(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-slate-100 leading-relaxed font-sans"
                />
              </div>

              {engineId === 'wps-doc-template' && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Format Unduhan:
                  </span>
                  {(['pdf', 'doc'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setTemplateExportFmt(fmt)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold uppercase cursor-pointer ${
                        templateExportFmt === fmt
                          ? 'bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-500'
                          : 'bg-slate-50 dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      .{fmt === 'pdf' ? 'PDF Siap Cetak' : 'DOC (WPS / MS Word)'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 2: PDF -> WPS Word (.doc) */}
          {engineId === 'wps-pdf-to-word' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Ekstraktor Teks PDF ke WPS Office / MS Word (.doc)
                  </span>
                </div>
                {extractedPageCount > 0 && (
                  <span className="font-mono tabular-nums">{extractedPageCount} Halaman</span>
                )}
              </div>

              {extractedWordText ? (
                <div>
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                    Hasil Ekstraksi Naskah (Bisa Disunting Sebelum Unduh Ulang .DOC)
                  </label>
                  <textarea
                    rows={9}
                    value={extractedWordText}
                    onChange={(e) => {
                      setExtractedWordText(e.target.value);
                      setProcState((prev) => ({ ...prev, resultUrl: null }));
                    }}
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-slate-100 leading-relaxed"
                  />
                </div>
              ) : (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Klik tombol proses di bawah untuk memindai aliran teks dokumen PDF dan mengubahnya menjadi berkas Word (.doc) yang rapi dan dapat diedit di WPS Office maupun Microsoft Word.
                </p>
              )}
            </div>
          )}

          {/* 3: WPS Spreadsheet CSV / TSV / JSON -> Excel & PDF */}
          {engineId === 'wps-excel-converter' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                    Judul Lembar Kerja (Worksheet)
                  </label>
                  <input
                    type="text"
                    value={sheetTitle}
                    onChange={(e) => setSheetTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                    Format Ekspor Spreadsheet
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'xls', label: 'Excel (.xls)' },
                      { id: 'pdf', label: 'Tabel PDF' },
                      { id: 'csv', label: 'CSV Rapi' }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSheetTargetFmt(opt.id as 'xls' | 'pdf' | 'csv')}
                        className={`py-2 px-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                          sheetTargetFmt === opt.id
                            ? 'bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-500'
                            : 'bg-slate-50 dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  Data CSV / TSV / JSON (Pisahkan kolom dengan koma atau titik koma)
                </label>
                <textarea
                  rows={5}
                  value={rawSheetText}
                  onChange={(e) => {
                    setRawSheetText(e.target.value);
                    setSheetRows(parseSpreadsheetRows(e.target.value));
                  }}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-xs font-mono text-slate-900 dark:text-slate-200"
                />
              </div>

              {sheetRows.length > 0 && (
                <div className="overflow-x-auto border border-slate-200 dark:border-white/10 rounded-xl max-h-48">
                  <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-white">
                        {sheetRows[0].slice(0, 8).map((hdr, idx) => (
                          <th key={idx} className="px-3 py-2 border-b border-slate-200 dark:border-white/10 font-semibold">
                            {hdr || `Kolom ${idx + 1}`}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sheetRows.slice(1, 8).map((r, rIdx) => (
                        <tr
                          key={rIdx}
                          className="border-b border-slate-100 dark:border-white/5 text-slate-700 dark:text-slate-300"
                        >
                          {sheetRows[0].slice(0, 8).map((_, cIdx) => (
                            <td key={cIdx} className="px-3 py-1.5 truncate max-w-[160px]">
                              {r[cIdx] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 5: Adobe Acrobat e-Sign PDF */}
          {engineId === 'adobe-sign-pdf' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PenTool className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Goreskan Tanda Tangan Digital di Bawah Ini
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {([
                    { hex: '#0f172a', label: 'Hitam' },
                    { hex: '#0284c7', label: 'Biru' },
                    { hex: '#1e3a8a', label: 'Navy' }
                  ] as const).map((ink) => (
                    <button
                      key={ink.hex}
                      type="button"
                      onClick={() => setInkColor(ink.hex)}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                        inkColor === ink.hex
                          ? 'bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-500'
                          : 'bg-slate-50 dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {ink.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={clearSignaturePad}
                    className="px-2.5 py-1 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/40 text-rose-700 dark:text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eraser className="w-3 h-3" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white p-2">
                <canvas
                  ref={sigCanvasRef}
                  width={560}
                  height={170}
                  onPointerDown={handleSigPointerDown}
                  onPointerMove={handleSigPointerMove}
                  onPointerUp={handleSigPointerUp}
                  onPointerLeave={handleSigPointerUp}
                  className="w-full h-36 sm:h-40 touch-none cursor-crosshair bg-white rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nama Penanda Tangan
                  </label>
                  <input
                    type="text"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tanggal Tanda Tangan
                  </label>
                  <input
                    type="text"
                    value={signDate}
                    onChange={(e) => setSignDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Halaman Target
                  </label>
                  <select
                    value={signPageTarget}
                    onChange={(e) => setSignPageTarget(e.target.value as 'last' | 'first' | 'all')}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  >
                    <option value="last">Halaman Terakhir</option>
                    <option value="first">Halaman Pertama</option>
                    <option value="all">Semua Halaman</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Posisi Tanda Tangan
                  </label>
                  <select
                    value={signPosition}
                    onChange={(e) => setSignPosition(e.target.value as 'bottom-right' | 'bottom-left')}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  >
                    <option value="bottom-right">Kanan Bawah</option>
                    <option value="bottom-left">Kiri Bawah</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 6: Adobe Acrobat Flatten & Seal */}
          {engineId === 'adobe-protect-flatten' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>Penguncian Form PDF (Flatten) &amp; Pita Segel Verifikasi</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Label Segel Kepala Dokumen
                  </label>
                  <input
                    type="text"
                    value={sealLabel}
                    onChange={(e) => setSealLabel(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nomor / Kode Registrasi Dokumen
                  </label>
                  <input
                    type="text"
                    value={sealDocId}
                    onChange={(e) => setSealDocId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Seluruh kolom formulir interaktif pada PDF akan dikunci permanen menjadi lapisan cetak (read-only flatten) disertai segel verifikasi resmi di bagian atas tiap halaman.
              </p>
            </div>
          )}

          {/* 9: WPS Pembuat Kwitansi & Nota Pembayaran */}
          {engineId === 'wps-kwitansi-nota' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nama Instansi / Toko / Usaha
                  </label>
                  <input
                    type="text"
                    value={kwtCompany}
                    onChange={(e) => setKwtCompany(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nomor Kwitansi
                  </label>
                  <input
                    type="text"
                    value={kwtNo}
                    onChange={(e) => setKwtNo(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Telah Terima Dari
                  </label>
                  <input
                    type="text"
                    value={kwtFrom}
                    onChange={(e) => setKwtFrom(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nominal Pembayaran (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="5000"
                    value={kwtAmount}
                    onChange={(e) => setKwtAmount(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 font-mono font-bold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-500/20 text-sky-900 dark:text-sky-200">
                <span className="font-semibold">Terbilang Otomatis: </span>
                <span className="italic font-medium"># {terbilangRupiah(kwtAmount)} #</span>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Untuk Pembayaran
                </label>
                <input
                  type="text"
                  value={kwtFor}
                  onChange={(e) => setKwtFor(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kota &amp; Tanggal
                  </label>
                  <input
                    type="text"
                    value={kwtCityDate}
                    onChange={(e) => setKwtCityDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nama Penerima Terang
                  </label>
                  <input
                    type="text"
                    value={kwtReceiver}
                    onChange={(e) => setKwtReceiver(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Format Ekspor
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['pdf', 'doc'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setKwtFmt(fmt)}
                        className={`py-2 px-2 rounded-lg border font-semibold uppercase cursor-pointer ${
                          kwtFmt === fmt
                            ? 'bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-500'
                            : 'bg-slate-50 dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        .{fmt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Primary Action & Download */}
          <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2.5">
            {!procState.resultUrl ? (
              <button
                type="button"
                onClick={handleProcess}
                disabled={procState.isProcessing}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs sm:text-sm rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {procState.isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Sedang Memproses...</span>
                  </>
                ) : (
                  <>
                    {engineId === 'wps-excel-converter' ? (
                      <Table className="w-4 h-4" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    <span>Proses &amp; Buat Berkas Sekarang</span>
                  </>
                )}
              </button>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2">
                <a
                  href={procState.resultUrl}
                  download={procState.resultFilename || 'aed_studio_output'}
                  className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs sm:text-sm rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    Unduh {procState.resultFilename} ({formatKB(procState.resultSize || 0)})
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() => setProcState((prev) => ({ ...prev, resultUrl: null }))}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Sesuaikan Lagi
                </button>
              </div>
            )}

            {procState.error && (
              <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/30 p-2.5 rounded-lg">
                {procState.error}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
