import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Play,
  Pause,
  Upload,
  Music,
  Image as ImageIcon,
  Film,
  Sparkles,
  Shuffle,
  ChevronLeft,
  ChevronRight,
  Search,
  Download,
  Sliders,
  Check,
  AlertCircle,
  Volume2,
  RefreshCw,
  Square
} from 'lucide-react';
import {
  VISUALIZER_PRESETS,
  VISUALIZER_CATEGORIES,
  STATIC_BACKDROPS,
  MOTION_VIDEO_LOOPS,
  VisualizerCategoryId,
  VisualizerPreset,
  StaticBackdropId,
  MotionLoopId
} from '../../data/visualizerPresets';
import { ToolItem } from '../../types';
import {
  renderVisualizerFrame,
  createDemoSynthBeatFile
} from '../../utils/visualizerRenderer';

interface VisualizerStudioWorkspaceProps {
  tool?: ToolItem;
  onReset?: () => void;
}

const PRESETS_PER_PAGE = 48;

export const VisualizerStudioWorkspace: React.FC<VisualizerStudioWorkspaceProps> = ({ tool }) => {
  const presets = tool?.presetParams || {};
  const initialCategory = (presets.activeCategory as VisualizerCategoryId) || 'all';
  const initialMatchedPreset =
    initialCategory !== 'all'
      ? VISUALIZER_PRESETS.find((p) => p.category === initialCategory)?.id || VISUALIZER_PRESETS[0].id
      : VISUALIZER_PRESETS[0].id;

  // 1. Background Mode: "static" (Video Diam) vs "motion" (Video Gerak)
  const [bgMode, setBgMode] = useState<'static' | 'motion'>(
    (presets.bgMode as 'static' | 'motion') || 'static'
  );
  const [staticBackdropId, setStaticBackdropId] = useState<StaticBackdropId>('obsidian-cyan');
  const [staticImageUrl, setStaticImageUrl] = useState<string>('');
  const [staticImageName, setStaticImageName] = useState<string>('');

  const [motionLoopId, setMotionLoopId] = useState<MotionLoopId>('cyber-grid');
  const [motionVideoUrl, setMotionVideoUrl] = useState<string>('');
  const [motionVideoName, setMotionVideoName] = useState<string>('');

  // 2. Audio State
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [audioName, setAudioName] = useState<string>('');
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // 3. Visualizer Preset Selection (240+ Visuals, Paginated for Low DOM/RAM)
  const [selectedPresetId, setSelectedPresetId] = useState<string>(initialMatchedPreset);
  const [activeCategory, setActiveCategory] = useState<VisualizerCategoryId>(initialCategory);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [presetPage, setPresetPage] = useState<number>(0);

  // 4. Studio Customization Controls (540p default cuts Canvas RAM by ~55%)
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>(
    (presets.aspectRatio as '16:9' | '9:16' | '1:1') || '16:9'
  );
  const [renderQuality, setRenderQuality] = useState<'540p' | '720p'>(
    (presets.renderQuality as '540p' | '720p') || '540p'
  );
  const [sensitivity, setSensitivity] = useState<number>(1.15);
  const [glowMultiplier, setGlowMultiplier] = useState<number>(0.85);
  const [bgDim, setBgDim] = useState<number>(0.42);
  const [bgBlur, setBgBlur] = useState<number>(0);
  const [kenBurns, setKenBurns] = useState<boolean>(false);
  const [bassShake, setBassShake] = useState<boolean>(true);
  const [showCenterEmblem, setShowCenterEmblem] = useState<boolean>(true);
  const [customColorEnabled, setCustomColorEnabled] = useState<boolean>(false);
  const [customPrimaryColor, setCustomPrimaryColor] = useState<string>('#38bdf8');
  const [titleText, setTitleText] = useState<string>(tool?.title || 'AED STUDIO VISUALIZER');
  const [subtitleText, setSubtitleText] = useState<string>('AED STUDIO | AEDKACRUT');

  // 5. Video Export / Recording State
  const [exportDurationMode, setExportDurationMode] = useState<'15s' | '30s' | '60s' | 'full'>(
    (presets.exportDurationMode as '15s' | '30s' | '60s' | 'full') || '15s'
  );
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportStatus, setExportStatus] = useState<string>('');
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedVideoUrl, setExportedVideoUrl] = useState<string | null>(null);
  const [exportedFilename, setExportedFilename] = useState<string>('');
  const [exportedSize, setExportedSize] = useState<number>(0);

  // Refs for Canvas, Media Elements, Blob URLs & Web Audio Graph
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const sourceConnectedRef = useRef<boolean>(false);
  const exportAbortRef = useRef<AbortController | null>(null);
  const rafRef = useRef<number | null>(null);
  const startClockRef = useRef<number>(performance.now());

  // Reusable FFT TypedArrays (allocated once per mount: 512 bytes total)
  const freqBufRef = useRef<Uint8Array<ArrayBuffer>>(new Uint8Array(256));
  const timeBufRef = useRef<Uint8Array<ArrayBuffer>>(new Uint8Array(256));

  // Track active Blob URLs so we revoke every old/unused Blob immediately
  const blobUrlsRef = useRef<{
    audio: string;
    image: string;
    video: string;
    exportOut: string;
  }>({ audio: '', image: '', video: '', exportOut: '' });

  const replaceBlobUrl = useCallback(
    (slot: 'audio' | 'image' | 'video' | 'exportOut', nextUrl: string) => {
      const prev = blobUrlsRef.current[slot];
      if (prev && prev !== nextUrl && prev !== blobUrlsRef.current.video) {
        URL.revokeObjectURL(prev);
      }
      blobUrlsRef.current[slot] = nextUrl;
    },
    []
  );

  const activePreset: VisualizerPreset = useMemo(() => {
    return VISUALIZER_PRESETS.find((p) => p.id === selectedPresetId) || VISUALIZER_PRESETS[0];
  }, [selectedPresetId]);

  const filteredPresets = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return VISUALIZER_PRESETS.filter((p) => {
      const catMatch = activeCategory === 'all' || p.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.engine.toLowerCase().includes(q) ||
        p.palette.name.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, searchQuery]);

  useEffect(() => {
    setPresetPage(0);
  }, [activeCategory, searchQuery]);

  const totalPresetPages = Math.max(1, Math.ceil(filteredPresets.length / PRESETS_PER_PAGE));
  const pagedPresets = useMemo(() => {
    const safePage = Math.min(presetPage, totalPresetPages - 1);
    const start = safePage * PRESETS_PER_PAGE;
    return filteredPresets.slice(start, start + PRESETS_PER_PAGE);
  }, [filteredPresets, presetPage, totalPresetPages]);

  const canvasDimensions = useMemo(() => {
    if (renderQuality === '540p') {
      if (aspectRatio === '9:16') return { width: 540, height: 960 };
      if (aspectRatio === '1:1') return { width: 640, height: 640 };
      return { width: 960, height: 540 };
    }
    if (aspectRatio === '9:16') return { width: 720, height: 1280 };
    if (aspectRatio === '1:1') return { width: 960, height: 960 };
    return { width: 1280, height: 720 };
  }, [aspectRatio, renderQuality]);

  // Initialize lightweight 8s mono demo beat on mount
  useEffect(() => {
    const demoFile = createDemoSynthBeatFile();
    const url = URL.createObjectURL(demoFile);
    replaceBlobUrl('audio', url);
    setAudioUrl(url);
    setAudioName('Demo Cyber Synth Beat (Ringan)');
  }, [replaceBlobUrl]);

  // Load static image element when staticImageUrl changes
  useEffect(() => {
    if (!staticImageUrl) {
      loadedImageRef.current = null;
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.decoding = 'async';
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) {
        loadedImageRef.current = img;
        drawSingleFrameRef.current();
      }
    };
    img.src = staticImageUrl;
    return () => {
      cancelled = true;
    };
  }, [staticImageUrl]);

  const ensureAudioGraph = useCallback(() => {
    const audioEl = audioElRef.current;
    if (!audioEl) return null;

    if (!audioCtxRef.current) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new Ctx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    if (!sourceConnectedRef.current) {
      const source = ctx.createMediaElementSource(audioEl);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.78;

      const streamDest = ctx.createMediaStreamDestination();

      source.connect(analyser);
      analyser.connect(ctx.destination);
      analyser.connect(streamDest);

      analyserRef.current = analyser;
      streamDestRef.current = streamDest;
      sourceConnectedRef.current = true;
    }

    return {
      ctx,
      analyser: analyserRef.current!,
      streamDest: streamDestRef.current!
    };
  }, []);

  const renderParamsRef = useRef({
    activePreset,
    bgMode,
    staticBackdropId,
    motionLoopId,
    motionVideoUrl,
    bgDim,
    bgBlur,
    kenBurns,
    sensitivity,
    glowMultiplier,
    bassShake,
    showCenterEmblem,
    titleText,
    subtitleText,
    customColorEnabled,
    customPrimaryColor,
    isPlaying,
    audioDuration
  });

  renderParamsRef.current = {
    activePreset,
    bgMode,
    staticBackdropId,
    motionLoopId,
    motionVideoUrl,
    bgDim,
    bgBlur,
    kenBurns,
    sensitivity,
    glowMultiplier,
    bassShake,
    showCenterEmblem,
    titleText,
    subtitleText,
    customColorEnabled,
    customPrimaryColor,
    isPlaying,
    audioDuration
  };

  // Single-frame draw helper (used both for static paused preview & active 30fps loop)
  const drawSingleFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0 || canvas.height === 0) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const p = renderParamsRef.current;
    const freqBuf = freqBufRef.current;
    const timeBuf = timeBufRef.current;
    const nowSec = p.isPlaying ? (performance.now() - startClockRef.current) / 1000 : 1.25;
    const audioEl = audioElRef.current;

    if (analyserRef.current && p.isPlaying) {
      analyserRef.current.getByteFrequencyData(freqBuf);
      analyserRef.current.getByteTimeDomainData(timeBuf);
    } else {
      for (let i = 0; i < freqBuf.length; i++) {
        const idleWave = Math.sin(nowSec * 2.4 + i * 0.14) * 0.5 + 0.5;
        const env = Math.max(0.15, 1 - i / 180);
        freqBuf[i] = Math.round(idleWave * env * 92);
        timeBuf[i] = Math.round(128 + Math.sin(nowSec * 3.2 + i * 0.12) * 24);
      }
    }

    const prog =
      audioEl && p.audioDuration > 0 ? audioEl.currentTime / p.audioDuration : 0;

    renderVisualizerFrame({
      ctx,
      width: canvas.width,
      height: canvas.height,
      timeSec: nowSec,
      progressRatio: prog,
      freqData: freqBuf,
      timeData: timeBuf,
      preset: p.activePreset,
      bgMode: p.bgMode,
      staticImage: loadedImageRef.current,
      staticBackdropId: p.staticBackdropId,
      motionVideo: p.motionVideoUrl ? hiddenVideoRef.current : null,
      motionLoopId: p.motionLoopId,
      bgDim: p.bgDim,
      bgBlur: p.bgBlur,
      kenBurns: p.kenBurns,
      sensitivity: p.sensitivity,
      glowMultiplier: p.glowMultiplier,
      bassShake: p.bassShake,
      showCenterEmblem: p.showCenterEmblem,
      titleText: p.titleText,
      subtitleText: p.subtitleText,
      customPrimaryColor: p.customColorEnabled ? p.customPrimaryColor : null
    });
  }, []);

  const drawSingleFrameRef = useRef(drawSingleFrame);
  drawSingleFrameRef.current = drawSingleFrame;

  // When paused: render ONCE on setting/preset/dimension change (0% idle CPU/GPU!)
  useEffect(() => {
    if (!isPlaying && !isExporting) {
      drawSingleFrame();
    }
  }, [
    isPlaying,
    isExporting,
    drawSingleFrame,
    canvasDimensions,
    activePreset,
    bgMode,
    staticBackdropId,
    motionLoopId,
    motionVideoUrl,
    bgDim,
    bgBlur,
    kenBurns,
    sensitivity,
    glowMultiplier,
    bassShake,
    showCenterEmblem,
    titleText,
    subtitleText,
    customColorEnabled,
    customPrimaryColor
  ]);

  // Active 30fps loop ONLY when playing or exporting (halves CPU/GPU vs 60fps)
  useEffect(() => {
    if (!isPlaying && !isExporting) return;

    let lastFrameMs = 0;
    const loop = (now: number) => {
      if (now - lastFrameMs >= 32) {
        lastFrameMs = now;
        drawSingleFrameRef.current();
      }
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, isExporting]);

  // Full low-RAM teardown on unmount (AudioContext + MediaRecorder + Blob URLs + Canvas backing store)
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      if (exportAbortRef.current) {
        exportAbortRef.current.abort();
      }
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.removeAttribute('src');
        audioElRef.current.load();
      }
      if (hiddenVideoRef.current) {
        hiddenVideoRef.current.pause();
        hiddenVideoRef.current.removeAttribute('src');
        hiddenVideoRef.current.load();
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      if (canvasRef.current) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
      loadedImageRef.current = null;

      const urls = blobUrlsRef.current;
      const unique = new Set([urls.audio, urls.image, urls.video, urls.exportOut]);
      unique.forEach((u) => {
        if (u) URL.revokeObjectURL(u);
      });
    };
  }, []);

  const handleSelectAudioFile = (file: File) => {
    if (isPlaying && audioElRef.current) {
      audioElRef.current.pause();
      setIsPlaying(false);
    }
    const url = URL.createObjectURL(file);
    replaceBlobUrl('audio', url);
    setAudioUrl(url);
    setAudioName(file.name);
    setTitleText(file.name.replace(/\.[^/.]+$/, ''));
    setExportError(null);
  };

  const handleLoadDemoBeat = () => {
    const demo = createDemoSynthBeatFile();
    handleSelectAudioFile(demo);
    setTitleText('CYBERPULSE 2026');
    setSubtitleText('AED STUDIO | AEDKACRUT');
  };

  const handleSelectStaticImage = (file: File) => {
    const url = URL.createObjectURL(file);
    replaceBlobUrl('image', url);
    setStaticImageUrl(url);
    setStaticImageName(file.name);
    setBgMode('static');
  };

  const handleSelectMotionVideo = (file: File) => {
    const url = URL.createObjectURL(file);
    replaceBlobUrl('video', url);
    setMotionVideoUrl(url);
    setMotionVideoName(file.name);
    setBgMode('motion');

    setTimeout(() => {
      if (hiddenVideoRef.current) {
        hiddenVideoRef.current.load();
        if (isPlaying) {
          hiddenVideoRef.current.play().catch(() => {});
        } else {
          drawSingleFrameRef.current();
        }
      }
    }, 60);
  };

  const handleUseVideoAsAudioSource = () => {
    if (!motionVideoUrl) return;
    if (isPlaying && audioElRef.current) {
      audioElRef.current.pause();
      setIsPlaying(false);
    }
    replaceBlobUrl('audio', motionVideoUrl);
    setAudioUrl(motionVideoUrl);
    setAudioName(`Audio dari Video: ${motionVideoName}`);
  };

  const togglePlayback = async () => {
    const audioEl = audioElRef.current;
    if (!audioEl || !audioUrl) return;

    ensureAudioGraph();

    if (isPlaying) {
      audioEl.pause();
      if (hiddenVideoRef.current) hiddenVideoRef.current.pause();
      setIsPlaying(false);
    } else {
      try {
        startClockRef.current = performance.now() - audioEl.currentTime * 1000;
        await audioEl.play();
        if (hiddenVideoRef.current && motionVideoUrl) {
          hiddenVideoRef.current.play().catch(() => {});
        }
        setIsPlaying(true);
      } catch {
        setExportError('Gagal memutar pratinjau audio. Silakan pilih berkas audio lain.');
      }
    }
  };

  const selectPresetAndSyncPage = (presetId: string, list: VisualizerPreset[]) => {
    setSelectedPresetId(presetId);
    const idxInFiltered = filteredPresets.findIndex((p) => p.id === presetId);
    if (idxInFiltered >= 0) {
      setPresetPage(Math.floor(idxInFiltered / PRESETS_PER_PAGE));
    } else if (list === VISUALIZER_PRESETS) {
      setPresetPage(0);
    }
  };

  const handlePrevNextPreset = (dir: -1 | 1) => {
    const list = filteredPresets.length > 0 ? filteredPresets : VISUALIZER_PRESETS;
    const idx = list.findIndex((p) => p.id === activePreset.id);
    const nextIdx = idx === -1 ? 0 : (idx + dir + list.length) % list.length;
    selectPresetAndSyncPage(list[nextIdx].id, list);
  };

  const handleRandomPreset = () => {
    const pool = filteredPresets.length > 0 ? filteredPresets : VISUALIZER_PRESETS;
    const randomIdx = Math.floor(Math.random() * pool.length);
    selectPresetAndSyncPage(pool[randomIdx].id, pool);
  };

  const handleStartExport = async () => {
    const audioEl = audioElRef.current;
    if (!audioEl || !audioUrl) {
      setExportError('Pilih atau muat audio terlebih dahulu sebelum merender video.');
      return;
    }

    setExportError(null);
    replaceBlobUrl('exportOut', '');
    setExportedVideoUrl(null);
    setIsExporting(true);
    setExportProgress(2);
    setExportStatus('Menyiapkan encoder MP4 H.264 + AAC universal...');

    const abortController = new AbortController();
    exportAbortRef.current = abortController;

    try {
      audioEl.pause();
      setIsPlaying(false);

      // Decode audio buffer from current audioUrl for deterministic faster-than-realtime MP4 + AAC muxing
      const resp = await fetch(audioUrl);
      const rawBuf = await resp.arrayBuffer();
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const decodeCtx = new Ctx();
      let decodedAudio: AudioBuffer;
      try {
        decodedAudio = await decodeCtx.decodeAudioData(rawBuf);
      } finally {
        if (decodeCtx.state !== 'closed') {
          await decodeCtx.close().catch(() => {});
        }
      }

      const rawDur = decodedAudio.duration > 0 ? decodedAudio.duration : 15;
      const targetSec =
        exportDurationMode === '15s'
          ? 15
          : exportDurationMode === '30s'
          ? 30
          : exportDurationMode === '60s'
          ? 60
          : rawDur;
      const shouldLoopAudio = exportDurationMode !== 'full' && targetSec > rawDur;

      if (hiddenVideoRef.current && motionVideoUrl && bgMode === 'motion') {
        hiddenVideoRef.current.currentTime = 0;
        hiddenVideoRef.current.play().catch(() => {});
      }

      const pSnap = renderParamsRef.current;
      const { encodeCanvasWithAudioToUniversalMp4 } = await import('../../utils/universalMp4Encoder');

      const encoded = await encodeCanvasWithAudioToUniversalMp4({
        width: canvasDimensions.width,
        height: canvasDimensions.height,
        fps: 30,
        bitrate: renderQuality === '540p' ? 2_200_000 : 3_400_000,
        durationSec: targetSec,
        audioBuffer: decodedAudio,
        loopAudio: shouldLoopAudio,
        signal: abortController.signal,
        onProgress: (pct, stage) => {
          setExportProgress(pct);
          setExportStatus(
            pct < 90
              ? `Merender visual #${String(activePreset.index).padStart(3, '0')} ke MP4 (${pct}%)...`
              : stage
          );
        },
        renderFrame: (ctx, timeSec, _frameIdx, freqBuf, timeBuf) => {
          // Sync preview canvas lightly every few frames so user sees live progress
          renderVisualizerFrame({
            ctx,
            width: canvasDimensions.width,
            height: canvasDimensions.height,
            timeSec,
            progressRatio: targetSec > 0 ? Math.min(1, timeSec / targetSec) : 0,
            freqData: freqBuf,
            timeData: timeBuf,
            preset: pSnap.activePreset,
            bgMode: pSnap.bgMode,
            staticImage: loadedImageRef.current,
            staticBackdropId: pSnap.staticBackdropId,
            motionVideo: pSnap.motionVideoUrl ? hiddenVideoRef.current : null,
            motionLoopId: pSnap.motionLoopId,
            bgDim: pSnap.bgDim,
            bgBlur: pSnap.bgBlur,
            kenBurns: pSnap.kenBurns,
            sensitivity: pSnap.sensitivity,
            glowMultiplier: pSnap.glowMultiplier,
            bassShake: pSnap.bassShake,
            showCenterEmblem: pSnap.showCenterEmblem,
            titleText: pSnap.titleText,
            subtitleText: pSnap.subtitleText,
            customPrimaryColor: pSnap.customColorEnabled ? pSnap.customPrimaryColor : null
          });

          if (canvasRef.current && _frameIdx % 4 === 0) {
            const prevCtx = canvasRef.current.getContext('2d', { alpha: false });
            prevCtx?.drawImage(ctx.canvas, 0, 0);
          }
        }
      });

      if (hiddenVideoRef.current) hiddenVideoRef.current.pause();
      replaceBlobUrl('exportOut', encoded.url);

      const safeName = (titleText || 'aed-visualizer')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/^-+|-+$/g, '');

      setExportedVideoUrl(encoded.url);
      setExportedFilename(`${safeName || 'aed-visualizer'}-${activePreset.index}.${encoded.extension}`);
      setExportedSize(encoded.size);
      setExportProgress(100);
      setExportStatus('Video MP4 Visualizer siap diputar di semua perangkat!');
      setIsExporting(false);
    } catch (err) {
      if (hiddenVideoRef.current) hiddenVideoRef.current.pause();
      setIsExporting(false);
      setExportError(
        err instanceof Error ? err.message : 'Terjadi kendala saat merender video MP4.'
      );
    } finally {
      exportAbortRef.current = null;
    }
  };

  const handleStopExportEarly = () => {
    exportAbortRef.current?.abort();
  };

  const formatSec = (s: number) => {
    if (!Number.isFinite(s) || s < 0) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec < 10 ? '0' : ''}${sec}`;
  };

  return (
    <div className="space-y-5 text-slate-200">
      <audio
        ref={audioElRef}
        src={audioUrl || undefined}
        preload="metadata"
        crossOrigin="anonymous"
        loop
        onLoadedMetadata={(e) => setAudioDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => setIsPlaying(false)}
        className="hidden"
      />
      <video
        ref={hiddenVideoRef}
        src={motionVideoUrl || undefined}
        preload="metadata"
        crossOrigin="anonymous"
        muted
        loop
        playsInline
        className="hidden"
      />

      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) handleSelectAudioFile(e.target.files[0]);
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*,.jpg,.jpeg,.png,.webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) handleSelectStaticImage(e.target.files[0]);
        }}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*,.mp4,.webm,.mov"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) handleSelectMotionVideo(e.target.files[0]);
        }}
      />

      {/* TOP STUDIO LAYOUT: Live Preview Canvas + Source Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 space-y-3">
          <div className="relative rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-800 bg-[#020617] flex items-center justify-center p-2 min-h-[260px] sm:min-h-[320px]">
            <canvas
              ref={canvasRef}
              width={canvasDimensions.width}
              height={canvasDimensions.height}
              className={`rounded-xl bg-black ${
                aspectRatio === '9:16'
                  ? 'max-h-[360px] w-auto'
                  : aspectRatio === '1:1'
                  ? 'max-h-[340px] w-auto'
                  : 'w-full h-auto max-h-[340px]'
              }`}
            />

            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-slate-950/90 border border-slate-700 text-[11px] font-medium text-sky-300 flex items-center gap-1.5 pointer-events-none">
              <span>#{String(activePreset.index).padStart(3, '0')} / {VISUALIZER_PRESETS.length}</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-100 truncate max-w-[160px] sm:max-w-[220px]">
                {activePreset.palette.name}
              </span>
            </div>

            <div className="absolute top-3 right-3 px-2 py-1 rounded-md bg-slate-950/90 border border-slate-700 text-[10px] font-mono text-slate-300 pointer-events-none">
              {bgMode === 'static' ? 'DIAM' : 'GERAK'} · {aspectRatio} · {renderQuality}
            </div>
          </div>

          {/* Playback & Quick Visual Switcher Bar */}
          <div className="p-3 rounded-xl bg-[#060c1d] border border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={togglePlayback}
                disabled={isExporting}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isPlaying
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                }`}
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Jeda Preview</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Putar Live Visual</span>
                  </>
                )}
              </button>

              <span className="text-[11px] font-mono text-slate-400 px-1">
                {formatSec(currentTime)} / {formatSec(audioDuration)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handlePrevNextPreset(-1)}
                className="p-2 rounded-lg bg-[#01040d] hover:bg-slate-800 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                title="Visual Sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={handleRandomPreset}
                className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Acak dari 240 Visual"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Acak Visual</span>
              </button>
              <button
                onClick={() => handlePrevNextPreset(1)}
                className="p-2 rounded-lg bg-[#01040d] hover:bg-slate-800 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                title="Visual Berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Background Mode + Audio Source + Resolution */}
        <div className="lg:col-span-5 space-y-3.5">
          <div className="p-4 rounded-xl bg-[#060c1d] border border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">
                1. Mode Latar Video
              </span>
              <div className="flex rounded-lg bg-[#01040d] p-0.5 border border-white/10">
                <button
                  onClick={() => setBgMode('static')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                    bgMode === 'static'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <ImageIcon className="w-3 h-3" />
                  <span>Diam</span>
                </button>
                <button
                  onClick={() => setBgMode('motion')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                    bgMode === 'motion'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Film className="w-3 h-3" />
                  <span>Gerak</span>
                </button>
              </div>
            </div>

            {bgMode === 'static' ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => imageInputRef.current?.click()}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#01040d] hover:bg-slate-800 border border-cyan-500/30 text-xs font-semibold text-sky-300 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span className="truncate">
                      {staticImageName ? `Foto: ${staticImageName}` : 'Upload Foto / Cover Diam'}
                    </span>
                  </button>
                  {staticImageUrl && (
                    <button
                      onClick={() => {
                        replaceBlobUrl('image', '');
                        setStaticImageUrl('');
                        setStaticImageName('');
                      }}
                      className="px-2.5 py-2 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                {!staticImageUrl && (
                  <div className="grid grid-cols-4 gap-1.5">
                    {STATIC_BACKDROPS.map((bd) => (
                      <button
                        key={bd.id}
                        onClick={() => setStaticBackdropId(bd.id)}
                        className={`px-2 py-1.5 rounded-lg border text-[10px] font-semibold truncate transition-colors cursor-pointer ${
                          staticBackdropId === bd.id
                            ? 'border-indigo-500 bg-indigo-600 text-white'
                            : 'border-white/10 bg-[#01040d] text-slate-400 hover:text-white'
                        }`}
                      >
                        {bd.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => videoInputRef.current?.click()}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#01040d] hover:bg-slate-800 border border-indigo-400/40 text-xs font-semibold text-indigo-300 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span className="truncate">
                      {motionVideoName ? `Video: ${motionVideoName}` : 'Upload Video Gerak (MP4/WebM)'}
                    </span>
                  </button>
                  {motionVideoUrl && (
                    <button
                      onClick={() => {
                        replaceBlobUrl('video', '');
                        setMotionVideoUrl('');
                        setMotionVideoName('');
                      }}
                      className="px-2.5 py-2 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                {motionVideoUrl ? (
                  <button
                    onClick={handleUseVideoAsAudioSource}
                    className="w-full px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Gunakan Suara Asli dari Video Ini</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    {MOTION_VIDEO_LOOPS.map((loop) => (
                      <button
                        key={loop.id}
                        onClick={() => setMotionLoopId(loop.id)}
                        className={`px-2.5 py-1.5 rounded-lg border text-left text-[10px] font-semibold truncate transition-colors cursor-pointer ${
                          motionLoopId === loop.id
                            ? 'border-indigo-500 bg-indigo-600 text-white'
                            : 'border-white/10 bg-[#01040d] text-slate-400 hover:text-white'
                        }`}
                      >
                        {loop.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl bg-[#060c1d] border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">
                2. Sumber Musik &amp; Ukuran Kanvas
              </span>
              <button
                onClick={handleLoadDemoBeat}
                className="text-[11px] text-sky-400 hover:underline font-semibold cursor-pointer"
              >
                Muat Beat Demo
              </button>
            </div>

            <button
              onClick={() => audioInputRef.current?.click()}
              className="w-full px-3 py-2.5 rounded-lg bg-[#01040d] border border-white/15 hover:border-cyan-400/50 text-xs font-semibold text-white flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Music className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="truncate">{audioName || 'Upload Lagu MP3 / WAV / M4A'}</span>
              </span>
              <span className="text-[10px] font-mono text-sky-400 shrink-0">
                Ganti
              </span>
            </button>

            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              {(['16:9', '9:16', '1:1'] as const).map((ratio) => (
                <button
                  key={ratio}
                  onClick={() => setAspectRatio(ratio)}
                  className={`py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                    aspectRatio === ratio
                      ? 'bg-indigo-600 border-indigo-500 text-white'
                      : 'bg-[#01040d] border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {ratio === '16:9' ? '16:9 Landscape' : ratio === '9:16' ? '9:16 Vertikal' : '1:1 Persegi'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setRenderQuality('540p')}
                className={`py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                  renderQuality === '540p'
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-[#01040d] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                540p Hemat RAM (Cepat)
              </button>
              <button
                type="button"
                onClick={() => setRenderQuality('720p')}
                className={`py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                  renderQuality === '720p'
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-[#01040d] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                720p HD Standar
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* PAGINATED GALLERY OF 240+ VISUALIZERS (Max 48 DOM items at once) */}
      <div className="p-4 rounded-xl bg-[#060c1d] border border-white/10 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-400" />
              <span>Koleksi {VISUALIZER_PRESETS.length} Efek Visualizer</span>
            </h4>
            <p className="text-[11px] text-slate-400">
              Menampilkan {pagedPresets.length} dari {filteredPresets.length} visual · Halaman {presetPage + 1}/{totalPresetPages}
            </p>
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari #001-240, trap, laser..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#01040d] border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {VISUALIZER_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                activeCategory === cat.id
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'bg-[#01040d] text-slate-300 border-white/10 hover:border-cyan-500/40'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="max-h-52 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {pagedPresets.map((preset) => {
            const isSelected = preset.id === activePreset.id;
            return (
              <button
                key={preset.id}
                onClick={() => setSelectedPresetId(preset.id)}
                className={`p-2 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1 ${
                  isSelected
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-[#01040d] border-white/10 hover:border-sky-400/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`text-[10px] font-mono font-bold ${isSelected ? 'text-white' : 'text-sky-400'}`}>
                    #{String(preset.index).padStart(3, '0')}
                  </span>
                  <span className="text-[10px] font-mono opacity-75 truncate">
                    {preset.palette.name.split(' ')[0]}
                  </span>
                </div>
                <div className={`text-[11px] font-semibold line-clamp-1 ${isSelected ? 'text-white' : 'text-white'}`}>
                  {preset.name.replace(/^#\d+\s+/, '')}
                </div>
              </button>
            );
          })}
        </div>

        {totalPresetPages > 1 && (
          <div className="flex items-center justify-between pt-1 text-xs">
            <button
              type="button"
              disabled={presetPage === 0}
              onClick={() => setPresetPage((p) => Math.max(0, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-white/10 bg-[#01040d] disabled:opacity-40 text-slate-300 font-medium cursor-pointer"
            >
              Sebelumnya
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: totalPresetPages }, (_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPresetPage(idx)}
                  className={`w-7 h-7 rounded-md text-xs font-mono font-semibold cursor-pointer ${
                    presetPage === idx
                      ? 'bg-indigo-600 text-white'
                      : 'bg-[#01040d] border border-white/10 text-slate-400'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={presetPage >= totalPresetPages - 1}
              onClick={() => setPresetPage((p) => Math.min(totalPresetPages - 1, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-white/10 bg-[#01040d] disabled:opacity-40 text-slate-300 font-medium cursor-pointer"
            >
              Berikutnya
            </button>
          </div>
        )}
      </div>

      {/* STUDIO FINE-TUNING & TEXT OVERLAY */}
      <div className="p-4 rounded-xl bg-[#060c1d] border border-white/10 space-y-3.5">
        <div className="flex items-center gap-2 text-xs font-bold text-white">
          <Sliders className="w-4 h-4 text-sky-400" />
          <span>Pengaturan Reaksi Visual &amp; Teks Judul</span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">Sensitivitas</span>
              <span className="font-mono text-sky-300">{Math.round(sensitivity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.2"
              step="0.05"
              value={sensitivity}
              onChange={(e) => setSensitivity(parseFloat(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">Neon Glow</span>
              <span className="font-mono text-sky-300">{Math.round(glowMultiplier * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="2"
              step="0.1"
              value={glowMultiplier}
              onChange={(e) => setGlowMultiplier(parseFloat(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">Redup Latar</span>
              <span className="font-mono text-sky-300">{Math.round(bgDim * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="0.85"
              step="0.05"
              value={bgDim}
              onChange={(e) => setBgDim(parseFloat(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">Blur Latar</span>
              <span className="font-mono text-sky-300">{bgBlur}px</span>
            </div>
            <input
              type="range"
              min="0"
              max="12"
              step="1"
              value={bgBlur}
              onChange={(e) => setBgBlur(parseInt(e.target.value, 10))}
              className="w-full accent-indigo-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={titleText}
            onChange={(e) => setTitleText(e.target.value)}
            placeholder="Judul Lagu di Video"
            className="px-3 py-2 rounded-lg bg-[#01040d] border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <input
            type="text"
            value={subtitleText}
            onChange={(e) => setSubtitleText(e.target.value)}
            placeholder="Watermark / Subjudul (AED STUDIO | AEDKACRUT)"
            className="px-3 py-2 rounded-lg bg-[#01040d] border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300">
            <input
              type="checkbox"
              checked={bassShake}
              onChange={(e) => setBassShake(e.target.checked)}
              className="accent-indigo-600 rounded"
            />
            <span>Getar Bass</span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300">
            <input
              type="checkbox"
              checked={showCenterEmblem}
              onChange={(e) => setShowCenterEmblem(e.target.checked)}
              className="accent-indigo-600 rounded"
            />
            <span>Piringan Tengah</span>
          </label>

          {bgMode === 'static' && (
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={kenBurns}
                onChange={(e) => setKenBurns(e.target.checked)}
                className="accent-indigo-600 rounded"
              />
              <span>Zoom Halus Gambar</span>
            </label>
          )}

          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300">
            <input
              type="checkbox"
              checked={customColorEnabled}
              onChange={(e) => setCustomColorEnabled(e.target.checked)}
              className="accent-indigo-600 rounded"
            />
            <span>Warna Kustom</span>
            {customColorEnabled && (
              <input
                type="color"
                value={customPrimaryColor}
                onChange={(e) => setCustomPrimaryColor(e.target.value)}
                className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
              />
            )}
          </label>
        </div>
      </div>

      {/* EXPORT / RENDER VIDEO BAR */}
      <div className="p-4 rounded-xl bg-[#060c1d] border border-cyan-500/30 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h4 className="text-sm font-bold text-white">
              3. Render &amp; Simpan Video Visualizer
            </h4>
            <p className="text-xs text-slate-400">
              Perekaman streaming per detik hemat memori ({renderQuality} · 30 FPS).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={exportDurationMode}
              onChange={(e) =>
                setExportDurationMode(e.target.value as '15s' | '30s' | '60s' | 'full')
              }
              disabled={isExporting}
              className="px-3 py-2 rounded-lg bg-[#01040d] border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-cyan-400"
            >
              <option value="15s">Durasi 15 Detik (Cepat)</option>
              <option value="30s">Durasi 30 Detik (Reels)</option>
              <option value="60s">Durasi 60 Detik (Shorts)</option>
              <option value="full">Durasi Penuh Lagu</option>
            </select>

            {isExporting ? (
              <button
                onClick={handleStopExportEarly}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Selesaikan ({exportProgress}%)</span>
              </button>
            ) : (
              <button
                onClick={handleStartExport}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Film className="w-4 h-4" />
                <span>Render Video Visualizer</span>
              </button>
            )}
          </div>
        </div>

        {isExporting && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-sky-300 font-medium flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                {exportStatus}
              </span>
              <span className="font-mono text-white font-bold">{exportProgress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#01040d] overflow-hidden border border-white/10">
              <div
                className="h-full bg-indigo-600 transition-all duration-150"
                style={{ width: `${exportProgress}%` }}
              />
            </div>
          </div>
        )}

        {exportError && (
          <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{exportError}</span>
          </div>
        )}

        {exportedVideoUrl && !isExporting && (
          <div className="p-3.5 rounded-xl bg-emerald-950/25 border border-emerald-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Check className="w-4 h-4" />
              </div>
              <div>
                <h5 className="text-xs font-bold text-white">{exportedFilename}</h5>
                <p className="text-[11px] text-emerald-300">
                  Ukuran {(exportedSize / (1024 * 1024)).toFixed(2)} MB · Siap diunduh
                </p>
              </div>
            </div>

            <a
              href={exportedVideoUrl}
              download={exportedFilename}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 transition-colors shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Video Hasil</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
