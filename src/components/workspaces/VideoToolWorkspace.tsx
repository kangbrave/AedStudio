import React, { useState, useEffect, useRef } from 'react';
import { 
  Film, Scissors, Volume2, VolumeX, Maximize2, 
  SunMedium, FastForward, Download, RefreshCw, 
  Sparkles, Music, Play, Pause 
} from 'lucide-react';
import { ToolItem, ProcessingState } from '../../types';
import { 
  extractAudioFromVideo, loadVideoMetadata, processVideoRealtime, captureVideoSnapshot 
} from '../../utils/videoProcessor';
import { convertVideoToAnimatedGif } from '../../utils/videoConverter';

interface VideoWorkspaceProps {
  tool: ToolItem;
  file: File;
  onResetFile: () => void;
}

export const VideoToolWorkspace: React.FC<VideoWorkspaceProps> = ({ tool, file, onResetFile }) => {
  const engineId = tool.engineId || tool.id;
  const presets = tool.presetParams || {};

  const [videoUrl, setVideoUrl] = useState<string>('');
  const [duration, setDuration] = useState<number>(0);
  const [videoDims, setVideoDims] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  // Settings
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(5);
  const [volumeGain, setVolumeGain] = useState<number>(
    typeof presets.volumeGain === 'number' ? presets.volumeGain : 1.5
  );
  const [speedRate, setSpeedRate] = useState<number>(
    typeof presets.speedRate === 'number' ? presets.speedRate : 1.25
  );
  const [resolutionPreset, setResolutionPreset] = useState<'720p' | '480p' | '360p'>(
    (presets.resolutionPreset as '720p' | '480p' | '360p') || '720p'
  );
  const [brightness, setBrightness] = useState<number>(
    typeof presets.brightness === 'number' ? presets.brightness : 120
  );
  const [contrast, setContrast] = useState<number>(
    typeof presets.contrast === 'number' ? presets.contrast : 115
  );
  const [saturation, setSaturation] = useState<number>(
    typeof presets.saturation === 'number' ? presets.saturation : 110
  );

  // New Tool Settings
  const [videoRotation, setVideoRotation] = useState<number>(
    typeof presets.videoRotation === 'number' ? presets.videoRotation : 90
  );
  const [flipH, setFlipH] = useState<boolean>(Boolean(presets.flipH));
  const [flipV, setFlipV] = useState<boolean>(Boolean(presets.flipV));
  const [snapshotTime, setSnapshotTime] = useState<number>(
    typeof presets.snapshotTime === 'number' ? presets.snapshotTime : 0
  );
  const [snapshotFormat, setSnapshotFormat] = useState<'png' | 'jpeg'>(
    (presets.snapshotFormat as 'png' | 'jpeg') || 'png'
  );
  const [watermarkText, setWatermarkText] = useState<string>(
    typeof presets.watermarkText === 'string' ? presets.watermarkText : 'AED STUDIO | AEDKACRUT'
  );
  const [watermarkPos, setWatermarkPos] = useState<'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center'>(
    (presets.watermarkPos as 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center') || 'bottom-right'
  );
  const [aspectFrameMode, setAspectFrameMode] = useState<'9:16' | '1:1' | '16:9'>(
    (presets.aspectFrameMode as '9:16' | '1:1' | '16:9') || '9:16'
  );
  const [frameBgStyle, setFrameBgStyle] = useState<'blur' | 'dark' | 'white'>(
    (presets.frameBgStyle as 'blur' | 'dark' | 'white') || 'blur'
  );
  const [cinemaPreset, setCinemaPreset] = useState<'teal-cinema' | 'vhs-retro' | 'kodak-warm' | 'noir-235'>(
    (presets.cinemaPreset as 'teal-cinema' | 'vhs-retro' | 'kodak-warm' | 'noir-235') || 'teal-cinema'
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

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const resultUrlRef = useRef<string>('');

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setVideoUrl(url);

    loadVideoMetadata(file)
      .then((meta) => {
        setDuration(meta.duration);
        setVideoDims({ width: meta.width, height: meta.height });
        setStartTime(0);
        setEndTime(Math.min(meta.duration, Math.max(2, Math.round(meta.duration * 0.7))));
      })
      .catch(() => {
        // Fallback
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

  const handleProcess = async () => {
    try {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = '';
      }
      setProcState(prev => ({
        ...prev,
        isProcessing: true,
        progress: 0,
        error: null,
        resultUrl: null,
        statusText: 'Sedang memproses video...'
      }));

      // Special case: Extract MP3 Audio from video
      if (engineId === 'video-to-mp3') {
        const audioRes = await extractAudioFromVideo(file, (p) => {
          setProcState((prev) => ({
            ...prev,
            progress: p,
            statusText: `Mengenkode MP3 192 kbps (${p}%)...`
          }));
        });
        const filename = `${file.name.replace(/\.[^/.]+$/, '')}_audio.mp3`;
        resultUrlRef.current = audioRes.url;
        setProcState({
          isProcessing: false,
          progress: 100,
          statusText: 'Audio MP3 berhasil diekstrak!',
          error: null,
          resultUrl: audioRes.url,
          resultFilename: filename,
          resultSize: audioRes.size,
          originalSize: file.size
        });
        return;
      }

      // Special case: Video to Animated GIF
      if (engineId === 'video-to-gif') {
        const gifRes = await convertVideoToAnimatedGif(file, {
          startTime: 0,
          endTime: Math.min(duration || 6, 8),
          width: 480,
          fps: 10,
          onProgress: (p, st) => {
            setProcState((prev) => ({
              ...prev,
              progress: p,
              statusText: st
            }));
          }
        });
        const filename = `${file.name.replace(/\.[^/.]+$/, '')}.gif`;
        resultUrlRef.current = gifRes.url;
        setProcState({
          isProcessing: false,
          progress: 100,
          statusText: 'Animasi GIF siap diunduh!',
          error: null,
          resultUrl: gifRes.url,
          resultFilename: filename,
          resultSize: gifRes.size,
          originalSize: file.size
        });
        return;
      }

      // Special case: Video Snapshot Frame
      if (engineId === 'video-snapshot') {
        const snap = await captureVideoSnapshot(file, snapshotTime, snapshotFormat);
        const ext = snapshotFormat === 'jpeg' ? 'jpg' : 'png';
        const filename = `snapshot_${snapshotTime.toFixed(1)}s_${file.name.replace(/\.[^/.]+$/, '')}.${ext}`;
        resultUrlRef.current = snap.url;
        setProcState({
          isProcessing: false,
          progress: 100,
          statusText: 'Tangkapan frame video HD berhasil diambil!',
          error: null,
          resultUrl: snap.url,
          resultFilename: filename,
          resultSize: snap.size,
          originalSize: file.size
        });
        return;
      }

      // Configure realtime render options
      let optStartTime = 0;
      let optEndTime = duration;
      let optPlaybackRate = 1.0;
      let optVolumeMultiplier = 1.0;
      let optIsMuted = false;
      let optTargetW = videoDims.width || 640;
      let optTargetH = videoDims.height || 360;
      let optFilterStr = '';

      if (engineId === 'video-trim') {
        if (endTime <= startTime + 0.1) {
          throw new Error('Waktu selesai harus lebih besar dari waktu mulai potong.');
        }
        optStartTime = startTime;
        optEndTime = endTime;
      } else if (engineId === 'video-volume') {
        optVolumeMultiplier = volumeGain;
      } else if (engineId === 'video-mute') {
        optIsMuted = true;
      } else if (engineId === 'video-speed') {
        optPlaybackRate = speedRate;
      } else if (engineId === 'video-adjust') {
        optFilterStr = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
      } else if (engineId === 'video-resize' || engineId === 'video-compress') {
        if (resolutionPreset === '720p') {
          optTargetW = 1280;
          optTargetH = 720;
        } else if (resolutionPreset === '480p') {
          optTargetW = 854;
          optTargetH = 480;
        } else if (resolutionPreset === '360p') {
          optTargetW = 640;
          optTargetH = 360;
        }
      }

      let optCinemaOverlay: 'none' | 'vhs' | 'letterbox' = 'none';
      if (engineId === 'video-cinema-lut') {
        if (cinemaPreset === 'teal-cinema') {
          optFilterStr = 'contrast(118%) saturate(122%) hue-rotate(-6deg)';
          optCinemaOverlay = 'letterbox';
        } else if (cinemaPreset === 'vhs-retro') {
          optFilterStr = 'contrast(112%) saturate(130%) sepia(22%)';
          optCinemaOverlay = 'vhs';
        } else if (cinemaPreset === 'kodak-warm') {
          optFilterStr = 'brightness(105%) contrast(112%) saturate(125%) sepia(18%)';
          optCinemaOverlay = 'letterbox';
        } else {
          optFilterStr = 'grayscale(100%) contrast(132%) brightness(96%)';
          optCinemaOverlay = 'letterbox';
        }
      }

      const res = await processVideoRealtime(file, {
        startTime: optStartTime,
        endTime: optEndTime,
        playbackRate: optPlaybackRate,
        volumeMultiplier: optVolumeMultiplier,
        isMuted: optIsMuted,
        targetWidth: optTargetW,
        targetHeight: optTargetH,
        filterStr: optFilterStr,
        rotationAngle: engineId === 'video-rotate' ? videoRotation : 0,
        flipH: engineId === 'video-rotate' ? flipH : false,
        flipV: engineId === 'video-rotate' ? flipV : false,
        watermarkText: engineId === 'video-watermark' ? watermarkText : undefined,
        watermarkPosition: engineId === 'video-watermark' ? watermarkPos : undefined,
        aspectFrameMode: engineId === 'video-aspect-frame' ? aspectFrameMode : undefined,
        frameBgStyle: engineId === 'video-aspect-frame' ? frameBgStyle : undefined,
        cinemaOverlay: engineId === 'video-cinema-lut' ? optCinemaOverlay : 'none',
        onProgress: (p) => {
          setProcState(prev => ({
            ...prev,
            progress: p,
            statusText: `Mengenkode MP4 universal (${p}%)...`
          }));
        }
      });

      const filename = `aed_${engineId}_${file.name.replace(/\.[^/.]+$/, '')}.${res.extension}`;
      resultUrlRef.current = res.url;

      setProcState({
        isProcessing: false,
        progress: 100,
        statusText: 'Video MP4 siap diputar di semua perangkat!',
        error: null,
        resultUrl: res.url,
        resultFilename: filename,
        resultSize: res.size,
        originalSize: file.size
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Terjadi kegagalan pemrosesan video';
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

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="space-y-6">
      {/* File summary bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-[#0f172a] border border-white/10 rounded-xl text-xs text-slate-300">
        <div className="flex items-center gap-2 truncate max-w-md">
          <Film className="w-4 h-4 text-indigo-400 shrink-0" />
          <span className="font-semibold text-white truncate">{file.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatKB(file.size)}</span>
          {duration > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatTime(duration)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{videoDims.width}×{videoDims.height}</span>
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
        {/* Left Side: Video / Image / Audio Preview View */}
        <div className="lg:col-span-7 bg-[#0b1120] border border-white/10 rounded-2xl p-4 flex flex-col items-center justify-center min-h-[320px] relative">
          {procState.resultUrl && (engineId === 'video-snapshot' || engineId === 'video-to-gif') ? (
            <img
              src={procState.resultUrl}
              decoding="async"
              alt={tool.title}
              className="max-h-[360px] max-w-full object-contain rounded-lg shadow-lg"
            />
          ) : procState.resultUrl && engineId === 'video-to-mp3' ? (
            <div className="w-full p-6 rounded-xl bg-[#0f172a] border border-white/10 text-center space-y-3">
              <Music className="w-8 h-8 text-indigo-400 mx-auto" />
              <p className="text-xs font-semibold text-white">Audio MP3 Siap Diputar & Diunduh</p>
              <audio controls preload="metadata" src={procState.resultUrl} className="w-full" />
            </div>
          ) : (
            <video
              key={procState.resultUrl || videoUrl}
              ref={videoRef}
              src={procState.resultUrl || videoUrl}
              preload="metadata"
              controls
              playsInline
              className="w-full max-h-[360px] rounded-lg bg-black shadow-lg"
            />
          )}
          <div className="mt-2 text-xs text-slate-400 w-full flex justify-between">
            <span>
              {procState.resultUrl
                ? engineId === 'video-to-mp3'
                  ? 'Pratinjau Hasil Audio MP3'
                  : engineId === 'video-to-gif'
                  ? 'Pratinjau Hasil Animasi GIF'
                  : engineId === 'video-snapshot'
                  ? 'Pratinjau Gambar Snapshot'
                  : 'Pratinjau Hasil Video MP4'
                : 'Video Sumber'}
            </span>
            {procState.resultSize && (
              <span className="font-mono text-emerald-400 font-semibold">
                Ukuran Baru: {formatKB(procState.resultSize)}
              </span>
            )}
          </div>
        </div>

        {/* Right Side: Tool Controls */}
        <div className="lg:col-span-5 bg-[#0f172a] border border-white/10 rounded-2xl p-5 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-white/10">
            <Film className="w-4 h-4 text-indigo-400" />
            <h4 className="text-sm font-semibold text-white">Parameter {tool.title}</h4>
          </div>

          {/* Video to MP3 */}
          {engineId === 'video-to-mp3' && (
            <div className="space-y-3">
              <div className="p-3 bg-indigo-950/30 border border-indigo-500/20 rounded-xl text-xs text-indigo-200">
                Ekstrak trek audio berkualitas tinggi tanpa penurunan bit rate dari video ini.
              </div>
            </div>
          )}

          {/* Trim Video */}
          {engineId === 'video-trim' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Mulai (detik)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max={endTime}
                    value={startTime}
                    onChange={(e) => setStartTime(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Selesai (detik)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={startTime}
                    max={duration || 300}
                    value={endTime}
                    onChange={(e) => setEndTime(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-sm text-white font-mono"
                  />
                </div>
              </div>
              <div className="text-xs text-slate-400">
                Durasi klip: <span className="font-mono text-indigo-300 font-semibold">{(endTime - startTime).toFixed(1)} detik</span>
              </div>
            </div>
          )}

          {/* Volume Video */}
          {engineId === 'video-volume' && (
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-2">
                  <span>Penguatan Volume</span>
                  <span className="font-mono tabular-nums font-semibold text-indigo-400">{Math.round(volumeGain * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="2.5"
                  step="0.1"
                  value={volumeGain}
                  onChange={(e) => setVolumeGain(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>0% (Bisu)</span>
                  <span>100% (Normal)</span>
                  <span>250% (Maksimal)</span>
                </div>
              </div>
            </div>
          )}

          {/* Speed Video */}
          {engineId === 'video-speed' && (
            <div className="space-y-3">
              <label className="text-xs text-slate-300 block">Pilih Kecepatan Putar</label>
              <div className="grid grid-cols-4 gap-2">
                {[0.5, 0.75, 1.25, 1.5, 2.0].map((rate) => (
                  <button
                    key={rate}
                    onClick={() => setSpeedRate(rate)}
                    className={`py-2 px-2 text-xs font-semibold rounded-lg border transition-all ${
                      speedRate === rate
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-[#111827] text-slate-300 border-white/10 hover:border-white/20'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Resize / Compress Resolution */}
          {(engineId === 'video-resize' || engineId === 'video-compress') && (
            <div className="space-y-3">
              <label className="text-xs text-slate-300 block">Target Resolusi Video</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: '720p', label: '720p HD', desc: '1280 × 720' },
                  { id: '480p', label: '480p SD', desc: '854 × 480' },
                  { id: '360p', label: '360p Mobile', desc: '640 × 360' }
                ].map((res) => (
                  <button
                    key={res.id}
                    onClick={() => setResolutionPreset(res.id as any)}
                    className={`p-3 text-left rounded-xl border transition-all ${
                      resolutionPreset === res.id
                        ? 'bg-indigo-600/20 border-indigo-500 text-white'
                        : 'bg-[#111827] border-white/10 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div className="text-xs font-semibold">{res.label}</div>
                    <div className="text-[10px] text-slate-400 font-mono mt-0.5">{res.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Adjust Video Colors */}
          {engineId === 'video-adjust' && (
            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Kecerahan</span>
                  <span className="font-mono">{brightness}%</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="160"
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
                  min="50"
                  max="160"
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Saturasi Warna</span>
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
            </div>
          )}

          {/* Rotate & Flip Video */}
          {engineId === 'video-rotate' && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="text-slate-300 block mb-2 font-medium">Sudut Rotasi</label>
                <div className="grid grid-cols-4 gap-2">
                  {[0, 90, 180, 270].map((deg) => (
                    <button
                      key={deg}
                      onClick={() => setVideoRotation(deg)}
                      className={`py-2 text-xs font-semibold rounded-lg border transition-all ${
                        videoRotation === deg
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10 hover:border-white/20'
                      }`}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-slate-300 block mb-2 font-medium">Cermin (Flip Video)</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setFlipH(!flipH)}
                    className={`py-2 text-xs font-semibold rounded-lg border transition-all ${
                      flipH ? 'bg-sky-600/30 text-sky-200 border-sky-400' : 'bg-[#111827] text-slate-300 border-white/10'
                    }`}
                  >
                    Flip Horizontal {flipH ? '✓' : ''}
                  </button>
                  <button
                    onClick={() => setFlipV(!flipV)}
                    className={`py-2 text-xs font-semibold rounded-lg border transition-all ${
                      flipV ? 'bg-sky-600/30 text-sky-200 border-sky-400' : 'bg-[#111827] text-slate-300 border-white/10'
                    }`}
                  >
                    Flip Vertikal {flipV ? '✓' : ''}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Video Snapshot Frame */}
          {engineId === 'video-snapshot' && (
            <div className="space-y-4 text-xs">
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Waktu Frame (Detik)</span>
                  <span className="font-mono text-indigo-400 font-semibold">{snapshotTime.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max={duration || 60}
                  step="0.1"
                  value={snapshotTime}
                  onChange={(e) => {
                    const t = Number(e.target.value);
                    setSnapshotTime(t);
                    if (videoRef.current) videoRef.current.currentTime = t;
                  }}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Format Gambar Snapshot</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['png', 'jpeg'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      onClick={() => setSnapshotFormat(fmt)}
                      className={`py-2 text-xs font-semibold uppercase rounded-lg border transition-all ${
                        snapshotFormat === fmt
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {fmt === 'jpeg' ? 'JPG (Kecil)' : 'PNG (Tajam HD)'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Video Watermark */}
          {engineId === 'video-watermark' && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="text-slate-300 block mb-1 font-medium">Teks Cap Air (Watermark)</label>
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-sm text-white"
                  placeholder="AED STUDIO | AEDKACRUT"
                />
              </div>

              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Posisi Watermark</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'top-left', label: 'Kiri Atas' },
                    { id: 'center', label: 'Tengah' },
                    { id: 'top-right', label: 'Kanan Atas' },
                    { id: 'bottom-left', label: 'Kiri Bawah' },
                    { id: 'bottom-right', label: 'Kanan Bawah' }
                  ].map((pos) => (
                    <button
                      key={pos.id}
                      onClick={() => setWatermarkPos(pos.id as any)}
                      className={`py-1.5 text-[11px] font-medium rounded-lg border transition-all ${
                        watermarkPos === pos.id
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Video Aspect Ratio Frame Fit (9:16 TikTok/Reels, 1:1 Feed, 16:9 YT) */}
          {engineId === 'video-aspect-frame' && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Target Rasio Bingkai</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: '9:16', label: '9:16 Vertikal', desc: 'TikTok / Reels' },
                    { id: '1:1', label: '1:1 Persegi', desc: 'Feed IG' },
                    { id: '16:9', label: '16:9 Lanskap', desc: 'YouTube HD' }
                  ].map((ar) => (
                    <button
                      key={ar.id}
                      type="button"
                      onClick={() => setAspectFrameMode(ar.id as typeof aspectFrameMode)}
                      className={`p-2.5 text-left rounded-xl border transition-all cursor-pointer ${
                        aspectFrameMode === ar.id
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      <div className="font-semibold text-xs">{ar.label}</div>
                      <div className="text-[10px] opacity-80 mt-0.5">{ar.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Latar Belakang Sisa Ruang</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'blur', label: 'Blur Halus' },
                    { id: 'dark', label: 'Hitam Studio' },
                    { id: 'white', label: 'Putih Bersih' }
                  ].map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setFrameBgStyle(bg.id as typeof frameBgStyle)}
                      className={`py-2 px-2 rounded-lg border font-semibold transition-all cursor-pointer ${
                        frameBgStyle === bg.id
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Video Cinema LUT & Retro VHS */}
          {engineId === 'video-cinema-lut' && (
            <div className="space-y-3 text-xs">
              <label className="text-slate-300 block font-medium">Pilih Karakter Filter Sinematik</label>
              <div className="grid grid-cols-1 gap-2">
                {[
                  { id: 'teal-cinema', label: 'Cinema Blockbuster + Letterbox', desc: 'Kontras film layar lebar 2.35:1' },
                  { id: 'vhs-retro', label: 'Retro Camcorder VHS 90s', desc: 'Scanline analog + timestamp REC' },
                  { id: 'kodak-warm', label: 'Warm Analog Film + Letterbox', desc: 'Tone hangat keemasan sinematik' },
                  { id: 'noir-235', label: 'Noir Monochrome 2.35:1', desc: 'Hitam putih dramatis kontras tinggi' }
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCinemaPreset(c.id as typeof cinemaPreset)}
                    className={`p-2.5 text-left rounded-xl border transition-all cursor-pointer ${
                      cinemaPreset === c.id
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-[#111827] text-slate-300 border-white/10'
                    }`}
                  >
                    <div className="font-semibold text-xs">{c.label}</div>
                    <div className="text-[10px] opacity-80 mt-0.5">{c.desc}</div>
                  </button>
                ))}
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
                    <span>{procState.statusText || 'Merender Video...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-indigo-200" />
                    <span>Jalankan {tool.title}</span>
                  </>
                )}
              </button>
            ) : (
              <div className="space-y-2">
                <a
                  href={procState.resultUrl}
                  download={procState.resultFilename || 'aed_video_output.mp4'}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {engineId === 'video-to-mp3'
                      ? 'Unduh Audio MP3'
                      : engineId === 'video-to-gif'
                      ? 'Unduh Animasi GIF'
                      : engineId === 'video-snapshot'
                      ? 'Unduh Gambar Snapshot'
                      : 'Unduh Video MP4'}{' '}
                    ({formatKB(procState.resultSize || 0)})
                  </span>
                </a>
                <button
                  onClick={() => setProcState(prev => ({ ...prev, resultUrl: null }))}
                  className="w-full py-2 text-xs text-slate-400 hover:text-white transition-colors"
                >
                  Ubah Parameter Ulang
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
    </div>
  );
};
