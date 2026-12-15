// Low-RAM Video Processing Engine using HTML5 Video, Pre-rendered Offscreen Canvas, Web Audio, and MediaRecorder

import { audioBufferToWav, fileToAudioBuffer } from './audioProcessor';
import { BRAND_WATERMARK_TEXT, stampCanvasWatermark } from './brandWatermark';

function releaseVideo(video: HTMLVideoElement, blobUrl?: string) {
  try {
    video.pause();
    video.removeAttribute('src');
    video.load();
  } catch {
    // Safe cleanup
  }
  if (blobUrl) {
    URL.revokeObjectURL(blobUrl);
  }
}

function releaseCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

export async function extractAudioFromVideo(
  videoFile: File,
  onProgress?: (percent: number) => void
): Promise<{ blob: Blob; url: string; size: number }> {
  const audioBuffer = await fileToAudioBuffer(videoFile);
  const { encodeAudioBufferToMp3 } = await import('./mp3Encoder');
  const mp3 = await encodeAudioBufferToMp3(audioBuffer, { kbps: 192, onProgress });
  return {
    blob: mp3.blob,
    url: mp3.url,
    size: mp3.size
  };
}
export { audioBufferToWav };

export interface VideoMetadata {
  duration: number;
  width: number;
  height: number;
}

export async function loadVideoMetadata(file: File): Promise<VideoMetadata> {
  const { probeAccurateVideoMetadata } = await import('./universalMp4Encoder');
  return probeAccurateVideoMetadata(file);
}

export async function captureVideoSnapshot(
  file: File,
  timeSeconds: number,
  format: 'png' | 'jpeg' = 'png'
): Promise<{ blob: Blob; url: string; size: number }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    video.src = url;
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.preload = 'auto';

    video.onloadedmetadata = () => {
      video.currentTime = Math.min(Math.max(0, timeSeconds), video.duration || 0);
    };
    video.onseeked = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(2560, video.videoWidth || 1280);
      canvas.height = Math.min(1440, video.videoHeight || 720);
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) {
        releaseCanvas(canvas);
        releaseVideo(video, url);
        return reject(new Error('Canvas gagal diinisialisasi'));
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      stampCanvasWatermark(ctx, canvas.width, canvas.height);
      const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
      canvas.toBlob(
        (blob) => {
          releaseCanvas(canvas);
          releaseVideo(video, url);
          if (blob) {
            resolve({
              blob,
              url: URL.createObjectURL(blob),
              size: blob.size
            });
          } else {
            reject(new Error('Gagal mengambil tangkapan layar'));
          }
        },
        mime,
        0.92
      );
    };
    video.onerror = () => {
      releaseVideo(video, url);
      reject(new Error('Gagal memuat video'));
    };
  });
}

// Process & render modified video into a Universal Cross-Device MP4 (H.264 + AAC Fast-Start)
export async function processVideoRealtime(
  file: File,
  options: {
    startTime?: number;
    endTime?: number;
    playbackRate?: number;
    targetWidth?: number;
    targetHeight?: number;
    filterStr?: string;
    volumeMultiplier?: number;
    isMuted?: boolean;
    rotationAngle?: number;
    flipH?: boolean;
    flipV?: boolean;
    watermarkText?: string;
    watermarkPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
    aspectFrameMode?: '9:16' | '1:1' | '16:9';
    frameBgStyle?: 'blur' | 'dark' | 'white';
    cinemaOverlay?: 'none' | 'vhs' | 'letterbox';
    onProgress?: (progress: number) => void;
  }
): Promise<{ blob: Blob; url: string; size: number; extension: 'mp4' | 'webm'; mimeType: string }> {
  const meta = await loadVideoMetadata(file);
  const safeDur = Number.isFinite(meta.duration) && meta.duration > 0 ? meta.duration : 5;
  const start = Math.max(0, options.startTime ?? 0);
  const end =
    options.endTime !== undefined && Number.isFinite(options.endTime) && options.endTime > start
      ? options.endTime
      : safeDur;

  let targetW = options.targetWidth || meta.width || 640;
  let targetH = options.targetHeight || meta.height || 360;
  if (options.aspectFrameMode === '9:16') {
    targetW = 720;
    targetH = 1280;
  } else if (options.aspectFrameMode === '1:1') {
    targetW = 720;
    targetH = 720;
  } else if (options.aspectFrameMode === '16:9') {
    targetW = 1280;
    targetH = 720;
  } else if (Math.max(targetW, targetH) > 1280) {
    const s = 1280 / Math.max(targetW, targetH);
    targetW = Math.round(targetW * s);
    targetH = Math.round(targetH * s);
  }

  const isRightAngle = options.rotationAngle === 90 || options.rotationAngle === 270;
  const canvasW = Math.max(16, (isRightAngle ? targetH : targetW) & ~1);
  const canvasH = Math.max(16, (isRightAngle ? targetW : targetH) & ~1);

  const tinyBlurCanvas = document.createElement('canvas');
  let tinyCtx: CanvasRenderingContext2D | null = null;
  if (options.aspectFrameMode && (options.frameBgStyle ?? 'blur') === 'blur') {
    tinyBlurCanvas.width = 64;
    tinyBlurCanvas.height = 64;
    tinyCtx = tinyBlurCanvas.getContext('2d', { alpha: false });
  }

  try {
    const { transcodeVideoFileToUniversalMp4 } = await import('./universalMp4Encoder');
    const result = await transcodeVideoFileToUniversalMp4(file, {
      width: canvasW,
      height: canvasH,
      fps: 30,
      bitrate: canvasH >= 1000 ? 2_800_000 : canvasH >= 700 ? 2_000_000 : 1_150_000,
      startSec: start,
      endSec: end,
      playbackRate: options.playbackRate ?? 1.0,
      volumeMultiplier: options.volumeMultiplier ?? 1.0,
      muteAudio: Boolean(options.isMuted),
      onProgress: (pct) => options.onProgress?.(pct),
      drawFrame: (ctx, video, w, h, sourceTimeSec) => {
        ctx.save();
        if (options.aspectFrameMode) {
          const srcW = video.videoWidth || 640;
          const srcH = video.videoHeight || 360;
          const bgStyle = options.frameBgStyle ?? 'blur';
          if (bgStyle === 'blur' && tinyCtx) {
            tinyCtx.drawImage(video, 0, 0, 64, 64);
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(tinyBlurCanvas, 0, 0, w, h);
            ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
            ctx.fillRect(0, 0, w, h);
          } else {
            ctx.fillStyle = bgStyle === 'white' ? '#f8fafc' : '#020617';
            ctx.fillRect(0, 0, w, h);
          }

          const fitScale = Math.min(w / srcW, h / srcH);
          const fitW = Math.round(srcW * fitScale);
          const fitH = Math.round(srcH * fitScale);
          const fitX = Math.round((w - fitW) / 2);
          const fitY = Math.round((h - fitH) / 2);
          if (options.filterStr) ctx.filter = options.filterStr;
          ctx.drawImage(video, fitX, fitY, fitW, fitH);
        } else {
          if (options.filterStr) {
            ctx.filter = options.filterStr;
          }

          if (options.rotationAngle || options.flipH || options.flipV) {
            ctx.translate(w / 2, h / 2);
            if (options.rotationAngle) {
              ctx.rotate((options.rotationAngle * Math.PI) / 180);
            }
            ctx.scale(options.flipH ? -1 : 1, options.flipV ? -1 : 1);
            ctx.drawImage(video, -targetW / 2, -targetH / 2, targetW, targetH);
          } else {
            ctx.drawImage(video, 0, 0, w, h);
          }
        }
        ctx.restore();

        if (options.cinemaOverlay === 'letterbox') {
          const barH = Math.round(h * 0.095);
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, barH);
          ctx.fillRect(0, h - barH, w, barH);
        } else if (options.cinemaOverlay === 'vhs') {
          ctx.save();
          ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
          for (let y = 0; y < h; y += 4) {
            ctx.fillRect(0, y, w, 1);
          }
          ctx.font = "700 14px 'JetBrains Mono', monospace";
          ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
          const mins = Math.floor(sourceTimeSec / 60);
          const secs = Math.floor(sourceTimeSec % 60);
          ctx.fillText(
            `PLAY ▶  ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
            20,
            32
          );
          ctx.restore();
        }

        if (options.watermarkText) {
          ctx.save();
          const wmFont = Math.max(16, Math.round(Math.min(w, h) * 0.032));
          ctx.font = `700 ${wmFont}px 'Outfit', sans-serif`;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
          ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
          ctx.shadowBlur = 4;
          const textMetrics = ctx.measureText(options.watermarkText);
          let wx = w - textMetrics.width - 28;
          let wy = h - 28;
          if (options.watermarkPosition === 'top-left') {
            wx = 28;
            wy = 42;
          } else if (options.watermarkPosition === 'top-right') {
            wx = w - textMetrics.width - 28;
            wy = 42;
          } else if (options.watermarkPosition === 'center') {
            wx = (w - textMetrics.width) / 2;
            wy = h / 2;
          } else if (options.watermarkPosition === 'bottom-left') {
            wx = 28;
            wy = h - 28;
          }
          ctx.fillText(options.watermarkText, wx, wy);
          ctx.restore();
        }

        const brandPos =
          options.watermarkText && (!options.watermarkPosition || options.watermarkPosition === 'bottom-right')
            ? 'top-right'
            : 'bottom-right';
        stampCanvasWatermark(ctx, w, h, { position: brandPos });
      }
    });

    return {
      blob: result.blob,
      url: result.url,
      size: result.size,
      extension: result.extension,
      mimeType: result.mimeType
    };
  } finally {
    releaseCanvas(tinyBlurCanvas);
  }
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal memuat gambar cover'));
    };
    img.src = url;
  });
}

/**
 * Low-RAM Universal MP3 + Cover Image -> Fast-Start H.264 + AAC MP4 creator:
 * - Pre-renders blurred cover backdrop, vignette, album art & track title ONCE onto an offscreen static canvas.
 * - Uses deterministic WebCodecs H.264 + AAC-LC encoding so output is 100% genuine `.mp4` playable on iPhone, Android, WhatsApp, TV & Windows!
 * - Supports 'waves' (spectrum bars), 'circle' (radial neon halo), and 'clean' (static cover).
 */
export async function createMp4FromImageAndAudio(
  imageFile: File,
  audioFile: File,
  options: {
    aspectRatio?: '16:9' | '1:1' | '9:16';
    visualizer?: 'waves' | 'circle' | 'clean';
    maxDuration?: number;
    titleText?: string;
    onProgress?: (progress: number) => void;
  } = {}
): Promise<{ blob: Blob; url: string; size: number; duration: number; extension: 'mp4' | 'webm' }> {
  const bgCanvas = document.createElement('canvas');

  try {
    const img = await loadImageFromFile(imageFile);
    const audioBuffer = await fileToAudioBuffer(audioFile);

    const targetDuration = options.maxDuration
      ? Math.min(audioBuffer.duration, options.maxDuration)
      : audioBuffer.duration;

    const aspect = options.aspectRatio || '16:9';
    let canvasW = 1280;
    let canvasH = 720;
    if (aspect === '1:1') {
      canvasW = 720;
      canvasH = 720;
    } else if (aspect === '9:16') {
      canvasW = 720;
      canvasH = 1280;
    }

    bgCanvas.width = canvasW;
    bgCanvas.height = canvasH;
    const bgCtx = bgCanvas.getContext('2d', { alpha: false });
    if (!bgCtx) throw new Error('Kanvas latar gagal diinisialisasi');

    // Cover-fill blurred background
    const srcW = img.naturalWidth || img.width || 640;
    const srcH = img.naturalHeight || img.height || 640;
    const bgScale = Math.max((canvasW + 64) / srcW, (canvasH + 64) / srcH);
    const bgDrawW = srcW * bgScale;
    const bgDrawH = srcH * bgScale;

    bgCtx.save();
    bgCtx.filter = 'blur(26px) brightness(38%)';
    bgCtx.drawImage(img, (canvasW - bgDrawW) / 2, (canvasH - bgDrawH) / 2, bgDrawW, bgDrawH);
    bgCtx.restore();

    const vigGrad = bgCtx.createRadialGradient(
      canvasW / 2,
      canvasH / 2,
      canvasH * 0.18,
      canvasW / 2,
      canvasH / 2,
      canvasH * 0.82
    );
    vigGrad.addColorStop(0, 'rgba(2, 6, 23, 0.10)');
    vigGrad.addColorStop(1, 'rgba(2, 6, 23, 0.78)');
    bgCtx.fillStyle = vigGrad;
    bgCtx.fillRect(0, 0, canvasW, canvasH);

    const isCircle = options.visualizer === 'circle';
    const artSize = Math.round(Math.min(canvasW, canvasH) * (isCircle ? 0.42 : 0.48));
    const artX = Math.round((canvasW - artSize) / 2);
    const artY = Math.round((canvasH - artSize) / 2 - (aspect === '9:16' ? 64 : 32));
    const artCenterX = artX + artSize / 2;
    const artCenterY = artY + artSize / 2;

    // Center-crop square cover art so non-square photos never stretch
    const sqMin = Math.min(srcW, srcH);
    const sqSx = (srcW - sqMin) / 2;
    const sqSy = (srcH - sqMin) / 2;

    bgCtx.save();
    bgCtx.beginPath();
    if (isCircle) {
      bgCtx.arc(artCenterX, artCenterY, artSize / 2, 0, Math.PI * 2);
    } else if (typeof bgCtx.roundRect === 'function') {
      bgCtx.roundRect(artX, artY, artSize, artSize, 20);
    } else {
      bgCtx.rect(artX, artY, artSize, artSize);
    }
    bgCtx.clip();
    bgCtx.drawImage(img, sqSx, sqSy, sqMin, sqMin, artX, artY, artSize, artSize);
    bgCtx.restore();

    bgCtx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    bgCtx.lineWidth = 2.5;
    bgCtx.beginPath();
    if (isCircle) {
      bgCtx.arc(artCenterX, artCenterY, artSize / 2, 0, Math.PI * 2);
    } else if (typeof bgCtx.roundRect === 'function') {
      bgCtx.roundRect(artX, artY, artSize, artSize, 20);
    } else {
      bgCtx.rect(artX, artY, artSize, artSize);
    }
    bgCtx.stroke();

    const trackTitle = options.titleText || audioFile.name.replace(/\.[^/.]+$/, '');
    bgCtx.save();
    bgCtx.font = "700 24px 'Outfit', sans-serif";
    bgCtx.fillStyle = '#ffffff';
    bgCtx.textAlign = 'center';
    const textY =
      artY +
      artSize +
      (options.visualizer === 'waves' ? 104 : options.visualizer === 'circle' ? 76 : 52);
    bgCtx.fillText(
      trackTitle.length > 42 ? trackTitle.slice(0, 40) + '…' : trackTitle,
      canvasW / 2,
      textY
    );

    bgCtx.font = "600 13px 'Plus Jakarta Sans', sans-serif";
    bgCtx.fillStyle = '#38bdf8';
    bgCtx.fillText(BRAND_WATERMARK_TEXT, canvasW / 2, textY + 24);
    bgCtx.restore();

    stampCanvasWatermark(bgCtx, canvasW, canvasH, { position: 'bottom-right' });

    const visY = artY + artSize + 26;
    const maxBarH = 48;

    const { encodeCanvasWithAudioToUniversalMp4 } = await import('./universalMp4Encoder');
    const encoded = await encodeCanvasWithAudioToUniversalMp4({
      width: canvasW,
      height: canvasH,
      fps: 24,
      bitrate: 2_200_000,
      durationSec: targetDuration,
      audioBuffer,
      onProgress: (pct) => options.onProgress?.(pct),
      renderFrame: (ctx, _timeSec, _frameIdx, freqData) => {
        ctx.drawImage(bgCanvas, 0, 0);

        if (options.visualizer === 'waves') {
          const numBars = 36;
          const barWidth = (artSize / numBars) * 0.68;
          const barGap = (artSize / numBars) * 0.32;
          const barGrad = ctx.createLinearGradient(0, visY, 0, visY + maxBarH);
          barGrad.addColorStop(0, '#38bdf8');
          barGrad.addColorStop(0.5, '#818cf8');
          barGrad.addColorStop(1, '#c084fc');
          ctx.fillStyle = barGrad;

          for (let i = 0; i < numBars; i++) {
            const dataIdx = Math.floor((i / numBars) * (freqData.length * 0.72));
            const val = freqData[dataIdx] / 255;
            const barH = Math.max(4, val * maxBarH);
            const bx = artX + i * (barWidth + barGap);
            const by = visY + (maxBarH - barH) / 2;
            ctx.fillRect(bx, by, barWidth, barH);
          }
        } else if (options.visualizer === 'circle') {
          const spokes = 56;
          const baseR = artSize / 2 + 10;
          const maxSpike = Math.round(artSize * 0.22);
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineWidth = 4;
          for (let i = 0; i < spokes; i++) {
            const angle = (i / spokes) * Math.PI * 2 - Math.PI / 2;
            const bin = Math.floor((i / spokes) * (freqData.length * 0.75));
            const amp = Math.max(4, (freqData[bin] / 255) * maxSpike);
            const x1 = artCenterX + Math.cos(angle) * baseR;
            const y1 = artCenterY + Math.sin(angle) * baseR;
            const x2 = artCenterX + Math.cos(angle) * (baseR + amp);
            const y2 = artCenterY + Math.sin(angle) * (baseR + amp);
            ctx.strokeStyle = i % 2 === 0 ? '#38bdf8' : '#818cf8';
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Subtle bottom progress line
        if (targetDuration > 0) {
          const ratio = Math.min(1, _timeSec / targetDuration);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.8)';
          ctx.fillRect(0, canvasH - 4, Math.round(canvasW * ratio), 4);
        }
      }
    });

    return {
      blob: encoded.blob,
      url: encoded.url,
      size: encoded.size,
      duration: encoded.duration,
      extension: encoded.extension
    };
  } finally {
    releaseCanvas(bgCanvas);
  }
}
