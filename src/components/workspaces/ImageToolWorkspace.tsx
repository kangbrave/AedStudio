import React, { useState, useEffect, useRef } from 'react';
import { 
  Download, RefreshCw, Sliders, Check, Sparkles, Image as ImageIcon,
  Clock, MapPin, Navigation
} from 'lucide-react';
import { ToolItem, ProcessingState } from '../../types';
import { 
  compressImage, convertImage, resizeImage, cropImage, 
  applyFilters, makeGrayscale, rotateAndFlip, addWatermark,
  applyBlurAndVignette, applyBorderAndFrame, applyDuotone, cleanImageMetadata,
  applyImageTimemark, createPasFotoStudio, applyPrivacyPixelateCensor
} from '../../utils/imageProcessor';
import {
  detectBrowserLocationComplete,
  extractExifGpsAndTime,
  formatGpsCoordinatePair,
  formatIndonesianClockAndDate,
  parseManualCoordinateString,
  reverseGeocodeIndonesia
} from '../../utils/timemarkGeo';

interface ImageWorkspaceProps {
  tool: ToolItem;
  file: File;
  onResetFile: () => void;
}

export const ImageToolWorkspace: React.FC<ImageWorkspaceProps> = ({ tool, file, onResetFile }) => {
  const engineId = tool.engineId || tool.id;
  const presets = tool.presetParams || {};

  const [originalUrl, setOriginalUrl] = useState<string>('');
  const [imageDims, setImageDims] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  // Options state
  const [quality, setQuality] = useState<number>(
    typeof presets.quality === 'number' ? presets.quality : 75
  );
  const [targetFormat, setTargetFormat] = useState<'jpg' | 'png' | 'webp' | 'bmp'>(
    (presets.targetFormat as 'jpg' | 'png' | 'webp' | 'bmp') || 'webp'
  );
  const [resizeWidth, setResizeWidth] = useState<number>(
    typeof presets.resizeWidth === 'number' ? presets.resizeWidth : 800
  );
  const [resizeHeight, setResizeHeight] = useState<number>(
    typeof presets.resizeHeight === 'number' ? presets.resizeHeight : 600
  );
  const [lockAspect, setLockAspect] = useState<boolean>(
    presets.lockAspect !== undefined ? Boolean(presets.lockAspect) : true
  );
  
  // Crop aspect & custom area
  const [cropRatio, setCropRatio] = useState<'1:1' | '16:9' | '9:16' | '4:3' | 'free'>(
    (presets.cropRatio as '1:1' | '16:9' | '9:16' | '4:3' | 'free') || '1:1'
  );
  const [freeCropX, setFreeCropX] = useState<number>(10);
  const [freeCropY, setFreeCropY] = useState<number>(10);
  const [freeCropW, setFreeCropW] = useState<number>(80);
  const [freeCropH, setFreeCropH] = useState<number>(80);

  // Filters
  const [brightness, setBrightness] = useState<number>(
    typeof presets.brightness === 'number' ? presets.brightness : 100
  );
  const [contrast, setContrast] = useState<number>(
    typeof presets.contrast === 'number' ? presets.contrast : 100
  );
  const [saturation, setSaturation] = useState<number>(
    typeof presets.saturation === 'number' ? presets.saturation : 100
  );
  const [sepia, setSepia] = useState<number>(
    typeof presets.sepia === 'number' ? presets.sepia : 0
  );
  const [blur, setBlur] = useState<number>(
    typeof presets.blur === 'number' ? presets.blur : 0
  );

  // Rotate & Flip
  const [rotation, setRotation] = useState<number>(
    typeof presets.rotation === 'number' ? presets.rotation : 0
  );
  const [flipH, setFlipH] = useState<boolean>(Boolean(presets.flipH));
  const [flipV, setFlipV] = useState<boolean>(Boolean(presets.flipV));

  // Watermark
  const [watermarkText, setWatermarkText] = useState<string>(
    typeof presets.watermarkText === 'string' ? presets.watermarkText : 'AED STUDIO | AEDKACRUT'
  );
  const [watermarkPos, setWatermarkPos] = useState<'center' | 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'>(
    (presets.watermarkPos as 'center' | 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left') || 'bottom-right'
  );
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(
    typeof presets.watermarkOpacity === 'number' ? presets.watermarkOpacity : 0.65
  );
  const [watermarkColor, setWatermarkColor] = useState<string>('#ffffff');

  // Pas Foto Studio State
  const [pasFotoSize, setPasFotoSize] = useState<'2x3' | '3x4' | '4x6'>(
    (presets.pasFotoSize as '2x3' | '3x4' | '4x6') || '3x4'
  );
  const [pasFotoBg, setPasFotoBg] = useState<'merah' | 'biru' | 'putih' | 'asli'>(
    (presets.pasFotoBg as 'merah' | 'biru' | 'putih' | 'asli') || 'merah'
  );
  const [pasFotoTol, setPasFotoTol] = useState<number>(30);

  // Privacy Pixelate Censor State
  const [censorMode, setCensorMode] = useState<'pixelate' | 'blur' | 'black-bar'>(
    (presets.censorMode as 'pixelate' | 'blur' | 'black-bar') || 'pixelate'
  );
  const [censorStrength, setCensorStrength] = useState<number>(
    typeof presets.censorStrength === 'number' ? presets.censorStrength : 18
  );
  const [censorX, setCensorX] = useState<number>(20);
  const [censorY, setCensorY] = useState<number>(35);
  const [censorW, setCensorW] = useState<number>(60);
  const [censorH, setCensorH] = useState<number>(22);

  // Image Timemark State (Lokasi Lengkap + Koordinat GPS di bawahnya)
  const [tmTemplate, setTmTemplate] = useState<'pro-badge' | 'classic-cam' | 'project-bar'>(
    (presets.tmTemplate as 'pro-badge' | 'classic-cam' | 'project-bar') || 'pro-badge'
  );
  const [tmTime, setTmTime] = useState<string>(() => formatIndonesianClockAndDate(new Date()).timeStr);
  const [tmDate, setTmDate] = useState<string>(() => formatIndonesianClockAndDate(new Date()).dateStr);
  const [tmAddress, setTmAddress] = useState<string>('Jl. Bebedahan, Malangbong, Garut 44188');
  const [tmCoords, setTmCoords] = useState<string>('-7.056840, 108.086420 (7.0568°LS 108.0864°BT)');
  const [tmNote, setTmNote] = useState<string>(
    typeof presets.tmNote === 'string' ? presets.tmNote : 'Dokumentasi Lapangan Terverifikasi'
  );
  const [tmAccent, setTmAccent] = useState<string>(
    typeof presets.tmAccent === 'string' ? presets.tmAccent : '#f59e0b'
  );
  const [tmPos, setTmPos] = useState<'bottom-left' | 'bottom-right' | 'top-left' | 'top-right'>(
    (presets.tmPos as 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right') || 'bottom-left'
  );
  const [isLocatingGps, setIsLocatingGps] = useState<boolean>(false);
  const [tmGeoStatus, setTmGeoStatus] = useState<string>('');

  // New Image Tools State
  const [blurPx, setBlurPx] = useState<number>(
    typeof presets.blurPx === 'number' ? presets.blurPx : 6
  );
  const [vignetteAmount, setVignetteAmount] = useState<number>(
    typeof presets.vignetteAmount === 'number' ? presets.vignetteAmount : 0.65
  );
  const [frameStyle, setFrameStyle] = useState<'polaroid' | 'classic' | 'neon' | 'rounded'>(
    (presets.frameStyle as 'polaroid' | 'classic' | 'neon' | 'rounded') || 'polaroid'
  );
  const [frameWidth, setFrameWidth] = useState<number>(
    typeof presets.frameWidth === 'number' ? presets.frameWidth : 28
  );
  const [frameColor, setFrameColor] = useState<string>(
    typeof presets.frameColor === 'string' ? presets.frameColor : '#ffffff'
  );
  const [duotonePreset, setDuotonePreset] = useState<'cyberpunk' | 'sunset' | 'spotify' | 'warm-gold'>(
    (presets.duotonePreset as 'cyberpunk' | 'sunset' | 'spotify' | 'warm-gold') || 'cyberpunk'
  );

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

  // Load original image preview, dimensions, and EXIF GPS/DateTime for Image Timemark
  useEffect(() => {
    let cancelled = false;
    const url = URL.createObjectURL(file);
    setOriginalUrl(url);

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!cancelled) {
        setImageDims({ width: img.width, height: img.height });
        if (typeof presets.resizeWidth === 'number') {
          const targetW = presets.resizeWidth;
          setResizeWidth(targetW);
          if (presets.lockAspect && img.width > 0) {
            setResizeHeight(Math.max(1, Math.round((targetW / img.width) * img.height)));
          }
        } else {
          setResizeWidth(img.width);
          setResizeHeight(img.height);
        }
      }
    };
    img.src = url;

    if (engineId === 'image-timemark') {
      extractExifGpsAndTime(file).then(async (exif) => {
        if (cancelled || !exif) return;
        if (exif.timeStr) setTmTime(exif.timeStr);
        if (exif.dateStr) setTmDate(exif.dateStr);
        if (exif.lat !== undefined && exif.lon !== undefined) {
          setTmCoords(formatGpsCoordinatePair(exif.lat, exif.lon));
          setTmGeoStatus('Menerjemahkan koordinat EXIF foto ke alamat jalan lengkap...');
          const resolvedAddr = await reverseGeocodeIndonesia(exif.lat, exif.lon);
          if (!cancelled) {
            setTmAddress(resolvedAddr);
            setTmGeoStatus('Alamat lengkap & koordinat GPS dari metadata EXIF foto berhasil dimuat.');
          }
        } else if (exif.timeStr) {
          setTmGeoStatus('Waktu pemotretan asli dari EXIF kamera berhasil dimuat.');
        }
      });
    }

    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [file, engineId]);

  useEffect(() => {
    return () => {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = '';
      }
    };
  }, []);

  const handleWidthChange = (w: number) => {
    setResizeWidth(w);
    if (lockAspect && imageDims.width > 0) {
      setResizeHeight(Math.round((w / imageDims.width) * imageDims.height));
    }
  };

  const handleHeightChange = (h: number) => {
    setResizeHeight(h);
    if (lockAspect && imageDims.height > 0) {
      setResizeWidth(Math.round((h / imageDims.height) * imageDims.width));
    }
  };

  const handleProcess = async () => {
    try {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = '';
      }
      setProcState(prev => ({ ...prev, isProcessing: true, error: null, resultUrl: null, statusText: 'Memproses gambar...' }));

      let resUrl = '';
      let resSize = 0;
      let filename = `aed_${file.name}`;

      if (engineId === 'image-timemark') {
        const res = await applyImageTimemark(file, {
          template: tmTemplate,
          timeStr: tmTime,
          dateStr: tmDate,
          addressStr: tmAddress,
          coordsStr: tmCoords,
          noteStr: tmNote,
          accentColor: tmAccent,
          position: tmPos
        });
        resUrl = res.url;
        resSize = res.size;
        filename = `timemark_${file.name.replace(/\.[^/.]+$/, '')}.jpg`;
      } else if (engineId === 'image-compress') {
        const res = await compressImage(file, quality / 100);
        resUrl = res.url;
        resSize = res.size;
        filename = `compressed_${file.name}`;
      } else if (engineId === 'image-convert') {
        const res = await convertImage(file, targetFormat);
        resUrl = res.url;
        resSize = res.size;
        filename = res.filename;
      } else if (engineId === 'image-resize') {
        const res = await resizeImage(file, resizeWidth, resizeHeight);
        resUrl = res.url;
        resSize = res.size;
        filename = `resized_${resizeWidth}x${resizeHeight}_${file.name}`;
      } else if (engineId === 'image-crop') {
        let sw = imageDims.width;
        let sh = imageDims.height;
        let sx = 0;
        let sy = 0;

        if (cropRatio === '1:1') {
          const minD = Math.min(imageDims.width, imageDims.height);
          sw = minD;
          sh = minD;
          sx = (imageDims.width - minD) / 2;
          sy = (imageDims.height - minD) / 2;
        } else if (cropRatio === '16:9') {
          if (imageDims.width / imageDims.height > 16 / 9) {
            sw = Math.round(imageDims.height * (16 / 9));
            sh = imageDims.height;
            sx = (imageDims.width - sw) / 2;
          } else {
            sw = imageDims.width;
            sh = Math.round(imageDims.width * (9 / 16));
            sy = (imageDims.height - sh) / 2;
          }
        } else if (cropRatio === '9:16') {
          if (imageDims.width / imageDims.height > 9 / 16) {
            sw = Math.round(imageDims.height * (9 / 16));
            sh = imageDims.height;
            sx = (imageDims.width - sw) / 2;
          } else {
            sw = imageDims.width;
            sh = Math.round(imageDims.width * (16 / 9));
            sy = (imageDims.height - sh) / 2;
          }
        } else if (cropRatio === '4:3') {
          if (imageDims.width / imageDims.height > 4 / 3) {
            sw = Math.round(imageDims.height * (4 / 3));
            sh = imageDims.height;
            sx = (imageDims.width - sw) / 2;
          } else {
            sw = imageDims.width;
            sh = Math.round(imageDims.width * (3 / 4));
            sy = (imageDims.height - sh) / 2;
          }
        } else if (cropRatio === 'free') {
          sx = Math.round((Math.min(90, Math.max(0, freeCropX)) / 100) * imageDims.width);
          sy = Math.round((Math.min(90, Math.max(0, freeCropY)) / 100) * imageDims.height);
          sw = Math.max(16, Math.min(imageDims.width - sx, Math.round((freeCropW / 100) * imageDims.width)));
          sh = Math.max(16, Math.min(imageDims.height - sy, Math.round((freeCropH / 100) * imageDims.height)));
        }

        const res = await cropImage(file, sx, sy, sw, sh);
        resUrl = res.url;
        resSize = res.size;
        filename = `cropped_${file.name}`;
      } else if (engineId === 'image-filter') {
        const res = await applyFilters(file, { brightness, contrast, saturation, sepia, blur });
        resUrl = res.url;
        resSize = res.size;
        filename = `filtered_${file.name}`;
      } else if (engineId === 'image-grayscale') {
        const res = await makeGrayscale(file);
        resUrl = res.url;
        resSize = res.size;
        filename = `bw_${file.name}`;
      } else if (engineId === 'image-rotate') {
        const res = await rotateAndFlip(file, rotation, flipH, flipV);
        resUrl = res.url;
        resSize = res.size;
        filename = `rotated_${file.name}`;
      } else if (engineId === 'image-watermark') {
        const res = await addWatermark(file, {
          text: watermarkText,
          color: watermarkColor,
          opacity: watermarkOpacity,
          fontSize: 32,
          position: watermarkPos
        });
        resUrl = res.url;
        resSize = res.size;
        filename = `watermarked_${file.name}`;
      } else if (engineId === 'image-blur-vignette') {
        const res = await applyBlurAndVignette(file, blurPx, vignetteAmount);
        resUrl = res.url;
        resSize = res.size;
        filename = `vignette_${file.name}`;
      } else if (engineId === 'image-border-frame') {
        const res = await applyBorderAndFrame(file, frameStyle, frameWidth, frameColor);
        resUrl = res.url;
        resSize = res.size;
        filename = `framed_${frameStyle}_${file.name.replace(/\.[^/.]+$/, '')}.png`;
      } else if (engineId === 'image-duotone') {
        const res = await applyDuotone(file, duotonePreset);
        resUrl = res.url;
        resSize = res.size;
        filename = `duotone_${duotonePreset}_${file.name}`;
      } else if (engineId === 'image-metadata-cleaner') {
        const res = await cleanImageMetadata(file);
        resUrl = res.url;
        resSize = res.size;
        filename = `clean_privacy_${file.name}`;
      } else if (engineId === 'image-pas-foto') {
        const res = await createPasFotoStudio(file, pasFotoSize, pasFotoBg, pasFotoTol);
        resUrl = res.url;
        resSize = res.size;
        filename = `pasfoto_${pasFotoSize}_${pasFotoBg}_${file.name.replace(/\.[^/.]+$/, '')}.jpg`;
      } else if (engineId === 'image-pixelate-censor') {
        const res = await applyPrivacyPixelateCensor(file, {
          regionX: censorX,
          regionY: censorY,
          regionW: censorW,
          regionH: censorH,
          mode: censorMode,
          strength: censorStrength
        });
        resUrl = res.url;
        resSize = res.size;
        filename = `censored_${censorMode}_${file.name.replace(/\.[^/.]+$/, '')}.jpg`;
      }

      resultUrlRef.current = resUrl;
      setProcState({
        isProcessing: false,
        progress: 100,
        statusText: 'Selesai!',
        error: null,
        resultUrl: resUrl,
        resultFilename: filename,
        resultSize: resSize,
        originalSize: file.size
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses gambar';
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

  const savingsPercent = procState.resultSize && procState.originalSize
    ? Math.round(((procState.originalSize - procState.resultSize) / procState.originalSize) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Top File Summary: clean unboxed metadata */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-[#0f172a] border border-white/10 rounded-xl text-xs text-slate-300">
        <div className="flex items-center gap-2 truncate max-w-md">
          <ImageIcon className="w-4 h-4 text-indigo-400 shrink-0" />
          <span className="font-semibold text-white truncate">{file.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatKB(file.size)}</span>
          {imageDims.width > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{imageDims.width} × {imageDims.height} px</span>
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Side: Preview Frame */}
        <div className="lg:col-span-7 bg-[#0b1120] border border-white/10 rounded-2xl p-4 flex flex-col items-center justify-center min-h-[340px] relative overflow-hidden group">
          <div className="absolute top-3 left-3 text-[11px] font-medium text-slate-300 bg-slate-950/90 border border-slate-800 px-2.5 py-1 rounded-md">
            {procState.resultUrl ? 'Pratinjau Hasil' : 'Gambar Asli'}
          </div>

          <div className="max-w-full max-h-[380px] flex items-center justify-center overflow-hidden">
            <img
              src={procState.resultUrl || originalUrl}
              decoding="async"
              alt="Pratinjau Gambar"
              className="max-h-[360px] max-w-full object-contain rounded-lg shadow-md"
            />
          </div>

          {/* Result info bar if processed */}
          {procState.resultSize && (
            <div className="mt-3 w-full flex items-center justify-between text-xs pt-2 border-t border-white/10 text-slate-300">
              <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                Ukuran Baru: {formatKB(procState.resultSize)}
              </span>
              {savingsPercent > 0 && (
                <span className="font-mono tabular-nums text-emerald-300">
                  Hemat {savingsPercent}%
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right Side: Tool Controls */}
        <div className="lg:col-span-5 bg-[#0f172a] border border-white/10 rounded-2xl p-5 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-white/10">
            <Sliders className="w-4 h-4 text-indigo-400" />
            <h4 className="text-sm font-semibold text-white">Pengaturan {tool.title}</h4>
          </div>

          {/* Image Timemark Controls */}
          {engineId === 'image-timemark' && (
            <div className="space-y-3.5 text-xs">
              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Gaya Stempel Timemark</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'pro-badge', label: 'Badge Kerja' },
                    { id: 'classic-cam', label: 'Kamera Klasik' },
                    { id: 'project-bar', label: 'Bar Proyek' }
                  ].map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setTmTemplate(tpl.id as typeof tmTemplate)}
                      className={`py-2 px-2 rounded-lg border font-semibold transition-colors cursor-pointer ${
                        tmTemplate === tpl.id
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10 hover:border-white/20'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-300">Jam</label>
                    <button
                      type="button"
                      onClick={() => {
                        const fmt = formatIndonesianClockAndDate(new Date());
                        setTmTime(fmt.timeStr);
                        setTmDate(fmt.dateStr);
                      }}
                      className="text-[10px] text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Clock className="w-3 h-3" />
                      <span>Sekarang</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={tmTime}
                    onChange={(e) => setTmTime(e.target.value)}
                    className="w-full px-2.5 py-2 bg-[#111827] border border-white/10 rounded-lg text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-300 block mb-1">Tanggal</label>
                  <input
                    type="text"
                    value={tmDate}
                    onChange={(e) => setTmDate(e.target.value)}
                    className="w-full px-2.5 py-2 bg-[#111827] border border-white/10 rounded-lg text-xs text-white"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-0.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-slate-300 font-medium">1. Alamat Lokasi Lengkap</label>
                  <button
                    type="button"
                    disabled={isLocatingGps}
                    onClick={async () => {
                      setIsLocatingGps(true);
                      setTmGeoStatus('Mengunci titik GPS & mencari nama jalan lengkap...');
                      try {
                        const loc = await detectBrowserLocationComplete();
                        setTmAddress(loc.address);
                        setTmCoords(loc.coords);
                        setTmGeoStatus('Lokasi jalan lengkap & koordinat GPS berhasil diperbarui.');
                      } catch (err) {
                        setTmGeoStatus(
                          err instanceof Error ? err.message : 'Gagal mendeteksi lokasi GPS otomatis.'
                        );
                      } finally {
                        setIsLocatingGps(false);
                      }
                    }}
                    className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>{isLocatingGps ? 'Mencari Alamat & GPS...' : 'Deteksi Lokasi Lengkap & GPS'}</span>
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={tmAddress}
                  onChange={(e) => setTmAddress(e.target.value)}
                  placeholder="Contoh: Jl. Bebedahan, Malangbong, Garut 44188"
                  className="w-full px-2.5 py-2 bg-[#111827] border border-white/10 rounded-lg text-xs text-white resize-none leading-relaxed"
                />

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-300 font-medium">
                      2. Koordinat GPS (Dicetak di Bawah Alamat)
                    </label>
                    <button
                      type="button"
                      disabled={isLocatingGps}
                      onClick={async () => {
                        const parsed = parseManualCoordinateString(tmCoords);
                        if (!parsed) {
                          setTmGeoStatus('Masukkan format koordinat lat, lon terlebih dahulu (misal: -7.05684, 108.08642).');
                          return;
                        }
                        setIsLocatingGps(true);
                        setTmGeoStatus('Mencari nama jalan & kode pos dari koordinat...');
                        try {
                          const addr = await reverseGeocodeIndonesia(parsed.lat, parsed.lon);
                          setTmAddress(addr);
                          setTmCoords(formatGpsCoordinatePair(parsed.lat, parsed.lon));
                          setTmGeoStatus('Alamat lengkap berhasil ditemukan dari koordinat GPS.');
                        } finally {
                          setIsLocatingGps(false);
                        }
                      }}
                      className="text-[10px] text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>Cari Alamat dari Koordinat</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={tmCoords}
                    onChange={(e) => setTmCoords(e.target.value)}
                    placeholder="Contoh: -7.056840, 108.086420"
                    className="w-full px-2.5 py-2 bg-[#111827] border border-white/10 rounded-lg text-xs text-sky-300 font-mono"
                  />
                </div>

                {tmGeoStatus && (
                  <p className="text-[11px] text-emerald-300/90 leading-snug">
                    {tmGeoStatus}
                  </p>
                )}
              </div>

              <div>
                <label className="text-slate-300 block mb-1">Catatan Petugas / Proyek</label>
                <input
                  type="text"
                  value={tmNote}
                  onChange={(e) => setTmNote(e.target.value)}
                  placeholder="Contoh: Inspeksi Lapangan Shift Pagi"
                  className="w-full px-2.5 py-2 bg-[#111827] border border-white/10 rounded-lg text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-slate-300 block mb-1">Posisi Stempel</label>
                  <select
                    value={tmPos}
                    onChange={(e) => setTmPos(e.target.value as typeof tmPos)}
                    className="w-full px-2.5 py-2 bg-[#111827] border border-white/10 rounded-lg text-xs text-white"
                  >
                    <option value="bottom-left">Kiri Bawah</option>
                    <option value="bottom-right">Kanan Bawah</option>
                    <option value="top-left">Kiri Atas</option>
                    <option value="top-right">Kanan Atas</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-300 block mb-1">Warna Aksen</label>
                  <input
                    type="color"
                    value={tmAccent}
                    onChange={(e) => setTmAccent(e.target.value)}
                    className="w-full h-9 bg-[#111827] border border-white/10 rounded-lg cursor-pointer p-1"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Compress Controls */}
          {engineId === 'image-compress' && (
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-2">
                  <span>Kualitas Kompresi</span>
                  <span className="font-mono tabular-nums font-semibold text-indigo-400">{quality}%</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="95"
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>Ukuran Sangat Kecil</span>
                  <span>Kualitas Maksimal</span>
                </div>
              </div>
            </div>
          )}

          {/* Convert Controls */}
          {engineId === 'image-convert' && (
            <div className="space-y-3">
              <label className="text-xs text-slate-300 block">Pilih Format Target</label>
              <div className="grid grid-cols-4 gap-2">
                {(['webp', 'jpg', 'png', 'bmp'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    onClick={() => setTargetFormat(fmt)}
                    className={`py-2 px-3 text-xs font-semibold uppercase rounded-lg border transition-all ${
                      targetFormat === fmt
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                        : 'bg-[#111827] text-slate-300 border-white/10 hover:border-white/20'
                    }`}
                  >
                    .{fmt}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Format <strong className="text-slate-300">WebP</strong> sangat dianjurkan untuk web karena efisiensi kompresi tinggi tanpa degradasi visual.
              </p>
            </div>
          )}

          {/* Resize Controls */}
          {engineId === 'image-resize' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Lebar (px)</label>
                  <input
                    type="number"
                    value={resizeWidth}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Tinggi (px)</label>
                  <input
                    type="number"
                    value={resizeHeight}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-sm text-white font-mono"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lockAspect}
                  onChange={(e) => setLockAspect(e.target.checked)}
                  className="rounded text-indigo-500"
                />
                <span>Kunci Rasio Aspek Asli</span>
              </label>
              <div className="flex gap-1.5 pt-1">
                {[0.25, 0.5, 0.75, 1.5].map((scale) => (
                  <button
                    key={scale}
                    onClick={() => {
                      if (imageDims.width > 0) {
                        setResizeWidth(Math.round(imageDims.width * scale));
                        setResizeHeight(Math.round(imageDims.height * scale));
                      }
                    }}
                    className="px-2.5 py-1 text-xs bg-[#111827] border border-white/10 rounded-md text-slate-300 hover:text-white"
                  >
                    {scale * 100}%
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Crop Controls */}
          {engineId === 'image-crop' && (
            <div className="space-y-3.5 text-xs">
              <label className="text-slate-300 block font-medium">Rasio Crop</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: '1:1', label: '1:1 Persegi' },
                  { id: '16:9', label: '16:9 Lanskap' },
                  { id: '9:16', label: '9:16 Potret' },
                  { id: '4:3', label: '4:3 Klasik' },
                  { id: 'free', label: 'Bebas Kustom' }
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setCropRatio(r.id as typeof cropRatio)}
                    className={`py-2 px-2 text-xs font-semibold rounded-lg border transition-all text-center cursor-pointer ${
                      cropRatio === r.id
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-[#111827] text-slate-300 border-white/10 hover:border-white/20'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              {cropRatio === 'free' && (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <div className="flex justify-between text-slate-300 mb-1">
                      <span>Kiri (X)</span>
                      <span className="font-mono">{freeCropX}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="85"
                      value={freeCropX}
                      onChange={(e) => setFreeCropX(Number(e.target.value))}
                      className="w-full accent-indigo-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-slate-300 mb-1">
                      <span>Atas (Y)</span>
                      <span className="font-mono">{freeCropY}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="85"
                      value={freeCropY}
                      onChange={(e) => setFreeCropY(Number(e.target.value))}
                      className="w-full accent-indigo-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-slate-300 mb-1">
                      <span>Lebar</span>
                      <span className="font-mono">{freeCropW}%</span>
                    </div>
                    <input
                      type="range"
                      min="15"
                      max="100"
                      value={freeCropW}
                      onChange={(e) => setFreeCropW(Number(e.target.value))}
                      className="w-full accent-indigo-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-slate-300 mb-1">
                      <span>Tinggi</span>
                      <span className="font-mono">{freeCropH}%</span>
                    </div>
                    <input
                      type="range"
                      min="15"
                      max="100"
                      value={freeCropH}
                      onChange={(e) => setFreeCropH(Number(e.target.value))}
                      className="w-full accent-indigo-500"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Filter Controls */}
          {engineId === 'image-filter' && (
            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Kecerahan</span>
                  <span className="font-mono">{brightness}%</span>
                </div>
                <input
                  type="range"
                  min="30"
                  max="180"
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Kontras</span>
                  <span className="font-mono">{contrast}%</span>
                </div>
                <input
                  type="range"
                  min="30"
                  max="180"
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Saturasi</span>
                  <span className="font-mono">{saturation}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="200"
                  value={saturation}
                  onChange={(e) => setSaturation(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Efek Sepia Hangat</span>
                  <span className="font-mono">{sepia}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={sepia}
                  onChange={(e) => setSepia(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Blur Halus</span>
                  <span className="font-mono">{blur}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="12"
                  step="0.5"
                  value={blur}
                  onChange={(e) => setBlur(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
            </div>
          )}

          {/* Rotate Controls */}
          {engineId === 'image-rotate' && (
            <div className="space-y-3">
              <label className="text-xs text-slate-300 block">Sudut Rotasi</label>
              <div className="grid grid-cols-4 gap-2">
                {[90, 180, 270, 0].map((deg) => (
                  <button
                    key={deg}
                    onClick={() => setRotation(deg)}
                    className={`py-2 px-2 text-xs font-semibold rounded-lg border transition-all ${
                      rotation === deg
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-[#111827] text-slate-300 border-white/10'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => setFlipH(!flipH)}
                  className={`flex-1 py-1.5 px-3 text-xs rounded-lg border ${
                    flipH ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500/50' : 'bg-[#111827] text-slate-300 border-white/10'
                  }`}
                >
                  Flip Horizontal
                </button>
                <button
                  onClick={() => setFlipV(!flipV)}
                  className={`flex-1 py-1.5 px-3 text-xs rounded-lg border ${
                    flipV ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500/50' : 'bg-[#111827] text-slate-300 border-white/10'
                  }`}
                >
                  Flip Vertikal
                </button>
              </div>
            </div>
          )}

          {/* Watermark Controls */}
          {engineId === 'image-watermark' && (
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 block mb-1">Teks Watermark</label>
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-sm text-white"
                  placeholder="Nama atau Merk Anda"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-slate-300 block mb-1">Posisi</label>
                  <select
                    value={watermarkPos}
                    onChange={(e) => setWatermarkPos(e.target.value as typeof watermarkPos)}
                    className="w-full px-2.5 py-2 bg-[#111827] border border-white/10 rounded-lg text-xs text-white"
                  >
                    <option value="bottom-right">Kanan Bawah</option>
                    <option value="bottom-left">Kiri Bawah</option>
                    <option value="top-right">Kanan Atas</option>
                    <option value="top-left">Kiri Atas</option>
                    <option value="center">Tengah</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-300 block mb-1">Warna Teks</label>
                  <input
                    type="color"
                    value={watermarkColor}
                    onChange={(e) => setWatermarkColor(e.target.value)}
                    className="w-full h-9 bg-[#111827] border border-white/10 rounded-lg cursor-pointer p-1"
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Transparansi Opasitas</span>
                  <span className="font-mono text-indigo-400">{Math.round(watermarkOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.15"
                  max="1"
                  step="0.05"
                  value={watermarkOpacity}
                  onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
            </div>
          )}

          {/* Blur & Vignette Controls */}
          {engineId === 'image-blur-vignette' && (
            <div className="space-y-4 text-xs">
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Intensitas Blur Lembut</span>
                  <span className="font-mono text-indigo-400">{blurPx}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="20"
                  value={blurPx}
                  onChange={(e) => setBlurPx(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Gelap Tepi (Vignette)</span>
                  <span className="font-mono text-indigo-400">{Math.round(vignetteAmount * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={vignetteAmount}
                  onChange={(e) => setVignetteAmount(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
            </div>
          )}

          {/* Border & Frame Foto */}
          {engineId === 'image-border-frame' && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Gaya Frame</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'polaroid', label: 'Polaroid Klasik' },
                    { id: 'classic', label: 'Bingkai Solid' },
                    { id: 'neon', label: 'Glow Neon' },
                    { id: 'rounded', label: 'Sudut Membulat' }
                  ].map((st) => (
                    <button
                      key={st.id}
                      onClick={() => setFrameStyle(st.id as any)}
                      className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all ${
                        frameStyle === st.id
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 block mb-1">Ketebalan ({frameWidth}px)</label>
                  <input
                    type="range"
                    min="10"
                    max="80"
                    value={frameWidth}
                    onChange={(e) => setFrameWidth(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-slate-300 block mb-1">Warna Frame</label>
                  <input
                    type="color"
                    value={frameColor}
                    onChange={(e) => setFrameColor(e.target.value)}
                    className="w-full h-8 bg-transparent cursor-pointer rounded border border-white/10"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Duotone Controls */}
          {engineId === 'image-duotone' && (
            <div className="space-y-3 text-xs">
              <label className="text-slate-300 block mb-1 font-medium">Pilih Palet Duo-Tone</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'cyberpunk', label: 'Cyberpunk (Cyan & Magenta)' },
                  { id: 'sunset', label: 'Sunset Glow (Amber & Ungu)' },
                  { id: 'spotify', label: 'Spotify Vibe (Hijau & Hitam)' },
                  { id: 'warm-gold', label: 'Vintage Gold (Emas & Navy)' }
                ].map((dt) => (
                  <button
                    key={dt.id}
                    onClick={() => setDuotonePreset(dt.id as any)}
                    className={`p-2.5 text-left rounded-xl border transition-all ${
                      duotonePreset === dt.id
                        ? 'bg-indigo-600/30 border-indigo-500 text-white'
                        : 'bg-[#111827] border-white/10 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div className="font-semibold text-xs">{dt.label}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Clean EXIF & Privacy */}
          {engineId === 'image-metadata-cleaner' && (
            <div className="p-3.5 bg-emerald-950/30 border border-emerald-500/30 rounded-xl text-xs space-y-2 text-emerald-200">
              <div className="font-semibold text-white flex items-center gap-1.5">
                <span>Pembersih Privasi Otomatis</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Foto akan digambar ulang pada kanvas lokal tanpa membawa tag EXIF, koordinat GPS lokasi pemotretan, merek kamera, dan riwayat serial perangkat. 100% aman untuk dibagikan secara publik.
              </p>
            </div>
          )}

          {/* Studio Pas Foto Resmi (2x3, 3x4, 4x6) */}
          {engineId === 'image-pas-foto' && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Ukuran Cetak Pas Foto (300 DPI)</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: '2x3', label: '2 × 3 cm', desc: '255 × 354 px' },
                    { id: '3x4', label: '3 × 4 cm', desc: '354 × 472 px' },
                    { id: '4x6', label: '4 × 6 cm', desc: '472 × 709 px' }
                  ].map((sz) => (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => setPasFotoSize(sz.id as typeof pasFotoSize)}
                      className={`p-2.5 text-left rounded-xl border transition-all cursor-pointer ${
                        pasFotoSize === sz.id
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      <div className="font-semibold text-xs">{sz.label}</div>
                      <div className="text-[10px] opacity-80 font-mono mt-0.5">{sz.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Warna Latar Belakang Resmi</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'merah', label: 'Merah Resmi (#DB1514)' },
                    { id: 'biru', label: 'Biru Resmi (#0054A6)' },
                    { id: 'putih', label: 'Putih Bersih' },
                    { id: 'asli', label: 'Pertahankan Asli' }
                  ].map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setPasFotoBg(bg.id as typeof pasFotoBg)}
                      className={`py-2 px-2.5 rounded-lg border font-semibold transition-all cursor-pointer ${
                        pasFotoBg === bg.id
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
              </div>

              {pasFotoBg !== 'asli' && (
                <div>
                  <div className="flex justify-between text-slate-300 mb-1">
                    <span>Toleransi Deteksi Warna Latar</span>
                    <span className="font-mono text-indigo-400">{pasFotoTol}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="60"
                    value={pasFotoTol}
                    onChange={(e) => setPasFotoTol(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>
              )}
            </div>
          )}

          {/* Sensor Privasi Foto (Pixelate / Blur / Black Bar) */}
          {engineId === 'image-pixelate-censor' && (
            <div className="space-y-3.5 text-xs">
              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Metode Sensor Privasi</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'pixelate', label: 'Mozaik Piksel' },
                    { id: 'blur', label: 'Blur Tebal' },
                    { id: 'black-bar', label: 'Blok Hitam' }
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setCensorMode(m.id as typeof censorMode)}
                      className={`py-2 px-2 rounded-lg border font-semibold transition-all cursor-pointer ${
                        censorMode === m.id
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {censorMode !== 'black-bar' && (
                <div>
                  <div className="flex justify-between text-slate-300 mb-1">
                    <span>Ukuran Piksel / Kekuatan Sensor</span>
                    <span className="font-mono text-indigo-400">{censorStrength}px</span>
                  </div>
                  <input
                    type="range"
                    min="8"
                    max="40"
                    value={censorStrength}
                    onChange={(e) => setCensorStrength(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="flex justify-between text-slate-300 mb-1">
                    <span>Posisi Kiri (X)</span>
                    <span className="font-mono">{censorX}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="90"
                    value={censorX}
                    onChange={(e) => setCensorX(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-300 mb-1">
                    <span>Posisi Atas (Y)</span>
                    <span className="font-mono">{censorY}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="90"
                    value={censorY}
                    onChange={(e) => setCensorY(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-300 mb-1">
                    <span>Lebar Area</span>
                    <span className="font-mono">{censorW}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="100"
                    value={censorW}
                    onChange={(e) => setCensorW(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-300 mb-1">
                    <span>Tinggi Area</span>
                    <span className="font-mono">{censorH}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="100"
                    value={censorH}
                    onChange={(e) => setCensorH(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Action Button */}
          <div className="pt-3 border-t border-white/10 space-y-2">
            {!procState.resultUrl ? (
              <button
                onClick={handleProcess}
                disabled={procState.isProcessing}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-semibold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
              >
                {procState.isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    <span>Sedang Memproses...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-indigo-200" />
                    <span>Proses Sekarang</span>
                  </>
                )}
              </button>
            ) : (
              <div className="space-y-2">
                <a
                  href={procState.resultUrl}
                  download={procState.resultFilename || 'aed_media_result'}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh File Hasil ({formatKB(procState.resultSize || 0)})</span>
                </a>
                <button
                  onClick={() => setProcState(prev => ({ ...prev, resultUrl: null }))}
                  className="w-full py-2 text-xs text-slate-400 hover:text-white transition-colors"
                >
                  Sesuaikan Lagi
                </button>
              </div>
            )}
          </div>

          {procState.error && (
            <p className="text-xs text-rose-400 bg-rose-950/40 border border-rose-800/30 p-2.5 rounded-lg">
              {procState.error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
