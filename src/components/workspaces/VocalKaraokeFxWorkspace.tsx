import React, { useState, useEffect, useRef } from 'react';
import {
  Music,
  Play,
  Pause,
  Download,
  RefreshCw,
  Sliders,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { ToolItem } from '../../types';
import {
  STUDIO_FX_PRESETS,
  StudioFxPresetId,
  processAudioStudioFx,
} from '../../utils/audioStudioFx';

interface VocalKaraokeFxWorkspaceProps {
  tool: ToolItem;
  file: File;
  onResetFile: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const VocalKaraokeFxWorkspace: React.FC<VocalKaraokeFxWorkspaceProps> = ({
  tool,
  file,
  onResetFile,
}) => {
  const engineId = tool.engineId || tool.id;
  const presets = tool.presetParams || {};
  const defaultPresetId: StudioFxPresetId =
    (presets.preset as StudioFxPresetId) ||
    (engineId === 'ai-vocal-karaoke' ? 'karaoke-minus-one' : 'slowed-reverb');
  const defaultMeta =
    STUDIO_FX_PRESETS.find((p) => p.id === defaultPresetId) || STUDIO_FX_PRESETS[0];

  const [preset, setPreset] = useState<StudioFxPresetId>(defaultMeta.id);
  const [intensity, setIntensity] = useState<number>(
    typeof presets.intensity === 'number' ? presets.intensity : defaultMeta.defaultIntensity
  );
  const [speedRate, setSpeedRate] = useState<number>(
    typeof presets.speedRate === 'number' ? presets.speedRate : defaultMeta.defaultSpeed
  );
  const [reverbMix, setReverbMix] = useState<number>(
    typeof presets.reverbMix === 'number' ? presets.reverbMix : defaultMeta.defaultReverb
  );
  const [bassBoostDb, setBassBoostDb] = useState<number>(
    typeof presets.bassBoostDb === 'number' ? presets.bassBoostDb : defaultMeta.defaultBassDb
  );
  const [outputFormat, setOutputFormat] = useState<'mp3' | 'wav'>(
    (presets.outputFormat as 'mp3' | 'wav') || 'mp3'
  );
  const [mp3Bitrate, setMp3Bitrate] = useState<128 | 192 | 320>(
    (presets.mp3Bitrate as 128 | 192 | 320) || 192
  );

  const [originalUrl, setOriginalUrl] = useState<string>('');
  const [previewSource, setPreviewSource] = useState<'processed' | 'original'>('processed');

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [stageText, setStageText] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const [result, setResult] = useState<{
    url: string;
    size: number;
    duration: number;
    peaks: number[];
    format: 'mp3' | 'wav';
  } | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [totalDur, setTotalDur] = useState<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    setOriginalUrl(u);
    return () => {
      URL.revokeObjectURL(u);
    };
  }, [file]);

  useEffect(() => {
    return () => {
      if (result?.url) URL.revokeObjectURL(result.url);
    };
  }, [result]);

  const handleSelectPreset = (id: StudioFxPresetId) => {
    const meta = STUDIO_FX_PRESETS.find((p) => p.id === id);
    if (!meta) return;
    setPreset(id);
    setIntensity(meta.defaultIntensity);
    setSpeedRate(meta.defaultSpeed);
    setReverbMix(meta.defaultReverb);
    setBassBoostDb(meta.defaultBassDb);
  };

  const handleProcess = async () => {
    try {
      setIsProcessing(true);
      setProgress(4);
      setStageText('Menyiapkan pemrosesan audio studio...');
      setError(null);

      if (audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
      }

      const out = await processAudioStudioFx(
        file,
        {
          preset,
          intensity,
          speedRate,
          reverbMix,
          bassBoostDb,
          outputFormat,
          mp3Bitrate,
        },
        (pct, stage) => {
          setProgress(pct);
          setStageText(stage);
        }
      );

      if (result?.url) {
        URL.revokeObjectURL(result.url);
      }

      setResult({
        url: out.url,
        size: out.size,
        duration: out.duration,
        peaks: out.peaks,
        format: outputFormat,
      });
      setPreviewSource('processed');
      setCurrentTime(0);
      setTotalDur(out.duration);
      setIsProcessing(false);
    } catch (err: unknown) {
      setIsProcessing(false);
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal memproses berkas audio. Pastikan berkas audio/video valid.'
      );
    }
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleSeek = (fraction: number) => {
    if (!audioRef.current || totalDur <= 0) return;
    const t = Math.max(0, Math.min(totalDur, fraction * totalDur));
    audioRef.current.currentTime = t;
    setCurrentTime(t);
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const downloadFilename = `${baseName}_${preset}.${result?.format || outputFormat}`;
  const activeAudioSrc =
    result && previewSource === 'processed' ? result.url : originalUrl;

  const intensityLabel =
    preset === 'karaoke-minus-one'
      ? 'Kekuatan Reduksi Vokal Tengah'
      : preset === 'spatial-8d'
      ? 'Lebar Putaran 8D Surround'
      : preset === 'vocal-focus'
      ? 'Tingkat Fokus Vokal'
      : 'Intensitas Karakter Efek';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Panel: Mode Selection & Studio DSP Controls */}
      <div className="lg:col-span-6 space-y-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#091122]">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {file.name}
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Ukuran asli: {formatBytes(file.size)}
            </div>
          </div>
          <button
            type="button"
            onClick={onResetFile}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-100 dark:bg-[#060b18] dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Ganti Lagu</span>
          </button>
        </div>

        {/* 6 Studio FX Modes */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
            Pilih Mode Pemrosesan Lagu & Vokal
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {STUDIO_FX_PRESETS.map((p) => {
              const active = preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p.id)}
                  className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/20 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#060b18] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-semibold truncate">{p.label}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2 leading-snug">
                    {p.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fine-Tuning Studio Sliders */}
        <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#060b18] space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <Sliders className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Pengaturan Detail Akustik</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                <span className="truncate">{intensityLabel}</span>
                <span className="font-mono font-semibold">{intensity}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={2}
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                <span>Kecepatan & Pitch</span>
                <span className="font-mono font-semibold">{speedRate.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.72}
                max={1.35}
                step={0.01}
                value={speedRate}
                onChange={(e) => setSpeedRate(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                <span>Gema Aula (Reverb)</span>
                <span className="font-mono font-semibold">{reverbMix}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={75}
                step={2}
                value={reverbMix}
                onChange={(e) => setReverbMix(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                <span>Dorongan Sub-Bass</span>
                <span className="font-mono font-semibold">
                  {bassBoostDb > 0 ? `+${bassBoostDb}` : bassBoostDb} dB
                </span>
              </div>
              <input
                type="range"
                min={-6}
                max={9}
                step={1}
                value={bassBoostDb}
                onChange={(e) => setBassBoostDb(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
          </div>
        </div>

        {/* Output Format & MP3 Bitrate */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            {(['mp3', 'wav'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setOutputFormat(fmt)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold uppercase cursor-pointer ${
                  outputFormat === fmt
                    ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#060b18] text-slate-600 dark:text-slate-400'
                }`}
              >
                .{fmt}
              </button>
            ))}
          </div>

          {outputFormat === 'mp3' && (
            <div className="flex items-center gap-1.5">
              {([128, 192, 320] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setMp3Bitrate(b)}
                  className={`px-2.5 py-1 rounded-md border text-xs font-mono font-semibold cursor-pointer ${
                    mp3Bitrate === b
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#060b18] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {b}k
                </button>
              ))}
            </div>
          )}
        </div>

        {/* High-Contrast Primary CTA Button */}
        <button
          type="button"
          disabled={isProcessing}
          onClick={handleProcess}
          className="w-full h-11 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 transition-colors cursor-pointer"
        >
          {isProcessing ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Memproses Audio...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Proses & Ekspor {outputFormat.toUpperCase()} Sekarang</span>
            </>
          )}
        </button>
      </div>

      {/* Right Panel: Live A/B Waveform Preview & Download */}
      <div className="lg:col-span-6 space-y-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#091122] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Music className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Pemutar Pratinjau & Hasil Audio</span>
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {result
                  ? `Hasil siap (${formatClock(result.duration)} · ${formatBytes(result.size)})`
                  : 'Dengarkan audio asli atau klik Proses untuk menerapkan efek'}
              </p>
            </div>

            {result && (
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-[#060b18]">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewSource('processed');
                    setIsPlaying(false);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    previewSource === 'processed'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Hasil Efek
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewSource('original');
                    setIsPlaying(false);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    previewSource === 'original'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Asli
                </button>
              </div>
            )}
          </div>

          {isProcessing && (
            <div className="space-y-1.5 p-3 rounded-lg border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-950/25">
              <div className="flex items-center justify-between text-xs font-medium text-indigo-700 dark:text-indigo-300">
                <span className="truncate">{stageText}</span>
                <span className="font-mono tabular-nums">{progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-150"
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

          {/* Waveform Audio Player */}
          {activeAudioSrc && (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060b18] space-y-3">
              <audio
                ref={audioRef}
                src={activeAudioSrc}
                preload="metadata"
                onLoadedMetadata={() => {
                  if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
                    setTotalDur(audioRef.current.duration);
                  }
                }}
                onTimeUpdate={() => {
                  if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
                }}
                onEnded={() => {
                  setIsPlaying(false);
                  setCurrentTime(0);
                }}
              />

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="w-10 h-10 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shrink-0 shadow-sm transition-colors cursor-pointer"
                  aria-label={isPlaying ? 'Jeda' : 'Putar'}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>

                <div
                  className="flex-1 h-12 flex items-end gap-0.5 px-2 py-1.5 rounded-lg bg-white dark:bg-[#030712] border border-slate-200 dark:border-slate-800 cursor-pointer overflow-hidden"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const frac = (e.clientX - rect.left) / Math.max(1, rect.width);
                    handleSeek(frac);
                  }}
                >
                  {(
                    result?.peaks ||
                    Array.from({ length: 64 }, (_, idx) => 0.25 + ((idx * 17) % 55) / 100)
                  ).map((pk, idx, arr) => {
                    const playedFrac = totalDur > 0 ? currentTime / totalDur : 0;
                    const barFrac = idx / arr.length;
                    const played = barFrac <= playedFrac;
                    return (
                      <div
                        key={idx}
                        style={{ height: `${Math.max(15, Math.round(pk * 100))}%` }}
                        className={`flex-1 rounded-sm transition-colors ${
                          played
                            ? 'bg-indigo-600 dark:bg-indigo-500'
                            : 'bg-slate-300 dark:bg-slate-700/70'
                        }`}
                      />
                    );
                  })}
                </div>

                <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                  {formatClock(currentTime)} / {formatClock(totalDur)}
                </div>
              </div>
            </div>
          )}

          {result && (
            <a
              href={result.url}
              download={downloadFilename}
              className="w-full h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>
                Unduh Hasil .{result.format.toUpperCase()} ({formatBytes(result.size)})
              </span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
