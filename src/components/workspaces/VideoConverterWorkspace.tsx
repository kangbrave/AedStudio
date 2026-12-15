import React, { useState, useEffect, useRef } from 'react';
import {
  Film, Download, RefreshCw, VolumeX, Volume2, ArrowRight, Check
} from 'lucide-react';
import { ToolItem } from '../../types';
import { loadVideoMetadata } from '../../utils/videoProcessor';
import {
  convertVideoFormat,
  VideoTargetFormat,
  VideoResolutionOption,
  VideoQualityOption,
  ConvertVideoResult
} from '../../utils/videoConverter';

interface VideoConverterWorkspaceProps {
  tool: ToolItem;
  file: File;
  onResetFile: () => void;
}

const TARGET_FORMATS: { id: VideoTargetFormat; label: string; desc: string }[] = [
  { id: 'mp4', label: 'MP4 (H.264)', desc: 'Kompatibel universal di HP, TV, WhatsApp & editor' },
  { id: 'webm', label: 'WebM (VP9)', desc: 'Format video web ringan & modern' },
  { id: 'mp3', label: 'MP3 Audio', desc: 'Ekstrak jalur musik/suara murni (.mp3)' },
  { id: 'wav', label: 'WAV Studio', desc: 'Audio PCM tanpa kompresi (.wav)' },
  { id: 'gif', label: 'GIF Animasi', desc: 'Gambar bergerak tanpa suara (.gif)' }
];

export const VideoConverterWorkspace: React.FC<VideoConverterWorkspaceProps> = ({
  tool,
  file,
  onResetFile
}) => {
  const engineId = tool.engineId || tool.id;
  const presets = tool.presetParams || {};
  const inputExt = (file.name.split('.').pop() || 'video').toLowerCase();

  const getDefaultTarget = (): VideoTargetFormat => {
    if (typeof presets.targetFormat === 'string') return presets.targetFormat as VideoTargetFormat;
    if (engineId === 'mp4-to-webm') return 'webm';
    if (inputExt === 'mp4' && engineId !== 'webm-to-mp4') return 'webm';
    return 'mp4';
  };

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [duration, setDuration] = useState<number>(0);
  const [dims, setDims] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  const [targetFormat, setTargetFormat] = useState<VideoTargetFormat>(getDefaultTarget);
  const [resolution, setResolution] = useState<VideoResolutionOption>(
    (presets.resolution as VideoResolutionOption) || 'original'
  );
  const [quality, setQuality] = useState<VideoQualityOption>(
    (presets.quality as VideoQualityOption) || 'standard'
  );
  const [fps, setFps] = useState<24 | 30 | 60>(
    (presets.fps as 24 | 30 | 60) || 30
  );
  const [mp3Bitrate, setMp3Bitrate] = useState<128 | 192 | 320>(
    (presets.mp3Bitrate as 128 | 192 | 320) || 192
  );
  const [muteAudio, setMuteAudio] = useState<boolean>(Boolean(presets.muteAudio));
  const [useTrim, setUseTrim] = useState<boolean>(false);
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(0);

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [stageText, setStageText] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConvertVideoResult | null>(null);
  const resultUrlRef = useRef<string>('');

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = '';
    }
    setResult(null);
    setError(null);

    loadVideoMetadata(file)
      .then((m) => {
        const dur = Number.isFinite(m.duration) && m.duration > 0 ? m.duration : 0;
        setDuration(dur);
        setDims({ width: m.width, height: m.height });
        setStartTime(0);
        setEndTime(dur);
      })
      .catch(() => {
        setDuration(0);
      });

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    return () => {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = '';
      }
    };
  }, []);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatClock = (sec: number) => {
    if (!Number.isFinite(sec) || sec <= 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleConvert = async () => {
    try {
      setIsProcessing(true);
      setProgress(2);
      setStageText('Mempersiapkan konversi berkas...');
      setError(null);

      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = '';
      }
      setResult(null);

      const converted = await convertVideoFormat(file, {
        targetFormat,
        resolution,
        quality,
        fps,
        mp3Bitrate,
        muteAudio,
        startTime: useTrim ? startTime : 0,
        endTime: useTrim && endTime > startTime ? endTime : undefined,
        onProgress: (pct, stage) => {
          setProgress(pct);
          setStageText(stage);
        }
      });

      resultUrlRef.current = converted.url;
      setResult(converted);
      setIsProcessing(false);
    } catch (err: unknown) {
      setIsProcessing(false);
      setError(err instanceof Error ? err.message : 'Gagal mengonversi format berkas video.');
    }
  };

  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const outputFilename = result ? `${baseName}_converted.${result.extension}` : '';

  return (
    <div className="space-y-5">
      {/* File Metadata Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091122] text-xs text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Film className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[220px] sm:max-w-xs">
            {file.name}
          </span>
          <span aria-hidden="true">·</span>
          <span className="uppercase font-mono">{inputExt}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatBytes(file.size)}</span>
          {dims.width > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {dims.width}×{dims.height}
              </span>
            </>
          )}
          {duration > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatClock(duration)}</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onResetFile}
          className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
        >
          Ganti Berkas
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Preview Stage */}
        <div className="lg:col-span-6 space-y-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 overflow-hidden aspect-video flex items-center justify-center">
            {result ? (
              result.extension === 'mp3' || result.extension === 'wav' ? (
                <div className="p-6 w-full text-center space-y-3">
                  <p className="text-xs font-medium text-slate-300">
                    Pratinjau Audio Hasil Konversi ({result.extension.toUpperCase()})
                  </p>
                  <audio controls preload="metadata" src={result.url} className="w-full" />
                </div>
              ) : result.extension === 'gif' ? (
                <img
                  src={result.url}
                  decoding="async"
                  alt="Hasil konversi GIF"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <video
                  key={result.url}
                  src={result.url}
                  preload="metadata"
                  controls
                  playsInline
                  className="max-h-full max-w-full object-contain"
                />
              )
            ) : (
              <video
                src={previewUrl}
                preload="metadata"
                controls
                playsInline
                className="max-h-full max-w-full object-contain"
              />
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
            <span>
              Alur konversi:{' '}
              <strong className="text-slate-800 dark:text-slate-200 uppercase">{inputExt}</strong>{' '}
              <ArrowRight className="w-3 h-3 inline mx-0.5" />{' '}
              <strong className="text-sky-600 dark:text-sky-400 uppercase">{targetFormat}</strong>
            </span>
            {result && (
              <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                Hasil: {formatBytes(result.size)}
              </span>
            )}
          </div>
        </div>

        {/* Right: Format & Codec Controls */}
        <div className="lg:col-span-6 space-y-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091122]">
          {/* Target Format Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              Format Tujuan Konversi
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TARGET_FORMATS.map((fmt) => {
                const active = targetFormat === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setTargetFormat(fmt.id)}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#060b18] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center justify-between">
                      <span>{fmt.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-sky-500" />}
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                      {fmt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conditional Video Settings */}
          {(targetFormat === 'mp4' || targetFormat === 'webm') && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Resolusi Video
                </label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as VideoResolutionOption)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#060b18] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                >
                  <option value="original">Sesuai Asli</option>
                  <option value="1080p">1080p Full HD</option>
                  <option value="720p">720p HD</option>
                  <option value="480p">480p Ringkas</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Kualitas Bitrate
                </label>
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value as VideoQualityOption)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#060b18] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                >
                  <option value="high">Tinggi (Jernih)</option>
                  <option value="standard">Standar Seimbang</option>
                  <option value="compact">Hemat Ukuran</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Frame Rate
                </label>
                <select
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value) as 24 | 30 | 60)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#060b18] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                >
                  <option value={24}>24 FPS (Sinema)</option>
                  <option value={30}>30 FPS (Standar)</option>
                  <option value={60}>60 FPS (Halus)</option>
                </select>
              </div>
            </div>
          )}

          {/* Conditional MP3 Bitrate Settings */}
          {targetFormat === 'mp3' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Bitrate Audio MP3
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([128, 192, 320] as const).map((kbps) => (
                  <button
                    key={kbps}
                    type="button"
                    onClick={() => setMp3Bitrate(kbps)}
                    className={`h-9 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      mp3Bitrate === kbps
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#060b18] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {kbps} kbps
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Optional Audio Mute & Trim */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {(targetFormat === 'mp4' || targetFormat === 'webm') && (
              <button
                type="button"
                onClick={() => setMuteAudio((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#060b18] text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {muteAudio ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-rose-500" />
                    <span>Suara Dibisukan</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Sertakan Suara Audio</span>
                  </>
                )}
              </button>
            )}

            {duration > 1 && (
              <button
                type="button"
                onClick={() => setUseTrim((v) => !v)}
                className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                {useTrim ? 'Tutup Pemotong Durasi' : 'Potong Rentang Waktu (Opsional)'}
              </button>
            )}
          </div>

          {useTrim && duration > 1 && (
            <div className="grid grid-cols-2 gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#060b18]">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Mulai (detik): {startTime.toFixed(1)}s
                </label>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.5, endTime - 0.5)}
                  step={0.5}
                  value={startTime}
                  onChange={(e) => setStartTime(Number(e.target.value))}
                  className="w-full accent-sky-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Selesai (detik): {endTime.toFixed(1)}s
                </label>
                <input
                  type="range"
                  min={Math.min(duration, startTime + 0.5)}
                  max={duration}
                  step={0.5}
                  value={endTime}
                  onChange={(e) => setEndTime(Number(e.target.value))}
                  className="w-full accent-sky-500"
                />
              </div>
            </div>
          )}

          {/* Progress & Error Feedback */}
          {isProcessing && (
            <div className="space-y-1.5 p-3 rounded-lg border border-sky-200 dark:border-sky-500/30 bg-sky-50/60 dark:bg-sky-950/20">
              <div className="flex items-center justify-between text-xs font-medium text-sky-700 dark:text-sky-300">
                <span className="truncate">{stageText}</span>
                <span className="font-mono tabular-nums">{progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-sky-500 transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-800/50 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleConvert}
              className="flex-1 h-10 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isProcessing ? 'animate-spin' : ''}`} />
              <span>
                {isProcessing
                  ? 'Mengonversi...'
                  : `Konversi ke ${targetFormat.toUpperCase()}`}
              </span>
            </button>

            {result && (
              <a
                href={result.url}
                download={outputFilename}
                className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Unduh .{result.extension.toUpperCase()}</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
