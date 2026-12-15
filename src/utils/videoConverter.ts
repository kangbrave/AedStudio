import { audioBufferToWav, fileToAudioBuffer } from './audioProcessor';
import { loadVideoMetadata } from './videoProcessor';
import { stampCanvasWatermark } from './brandWatermark';

export type VideoTargetFormat = 'mp4' | 'webm' | 'mp3' | 'wav' | 'gif';
export type VideoResolutionOption = 'original' | '1080p' | '720p' | '480p';
export type VideoQualityOption = 'high' | 'standard' | 'compact';

export interface ConvertVideoOptions {
  targetFormat: VideoTargetFormat;
  resolution?: VideoResolutionOption;
  quality?: VideoQualityOption;
  fps?: 24 | 30 | 60;
  mp3Bitrate?: 128 | 192 | 320;
  muteAudio?: boolean;
  startTime?: number;
  endTime?: number;
  onProgress?: (percent: number, stage: string) => void;
}

export interface ConvertVideoResult {
  blob: Blob;
  url: string;
  size: number;
  extension: string;
  mimeType: string;
  width?: number;
  height?: number;
  duration: number;
}

function releaseVideoEl(video: HTMLVideoElement, url?: string) {
  try {
    video.pause();
    video.removeAttribute('src');
    video.load();
  } catch {}
  if (url) URL.revokeObjectURL(url);
}

function releaseCanvasEl(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

function computeTargetDimensions(
  srcW: number,
  srcH: number,
  preset: VideoResolutionOption
): { width: number; height: number } {
  const safeW = srcW > 0 ? srcW : 1280;
  const safeH = srcH > 0 ? srcH : 720;
  const aspect = safeW / safeH;

  // Cap "original" at 1080p height so accidental 4K clips don't exhaust browser VideoEncoder / Canvas RAM
  let targetH = Math.min(safeH, 1080);
  if (preset === '1080p') targetH = Math.min(safeH, 1080);
  else if (preset === '720p') targetH = Math.min(safeH, 720);
  else if (preset === '480p') targetH = Math.min(safeH, 480);

  let targetW = Math.round(targetH * aspect);
  targetW = Math.max(2, targetW & ~1);
  targetH = Math.max(2, targetH & ~1);

  return { width: targetW, height: targetH };
}

function getVideoBitrate(quality: VideoQualityOption, height: number): number {
  const scale = height >= 1000 ? 1.5 : height >= 700 ? 1.0 : 0.6;
  if (quality === 'high') return Math.round(3_800_000 * scale);
  if (quality === 'compact') return Math.round(1_100_000 * scale);
  return Math.round(2_200_000 * scale);
}

function sliceAudioBuffer(
  buffer: AudioBuffer,
  startSec: number,
  endSec: number
): AudioBuffer {
  const sr = buffer.sampleRate;
  const channels = Math.min(2, buffer.numberOfChannels);
  const sIdx = Math.max(0, Math.floor(startSec * sr));
  const eIdx = Math.min(buffer.length, Math.ceil(endSec * sr));
  const len = Math.max(1, eIdx - sIdx);

  if (sIdx === 0 && len === buffer.length && buffer.numberOfChannels <= 2) {
    return buffer;
  }

  const out = new AudioBuffer({ numberOfChannels: channels, length: len, sampleRate: sr });
  for (let c = 0; c < channels; c++) {
    out.getChannelData(c).set(buffer.getChannelData(c).subarray(sIdx, sIdx + len));
  }
  return out;
}

/**
 * Low-RAM Streaming GIF89a Writer:
 * Encodes each frame directly into compressed LZW byte chunks and reuses a SINGLE dictionary & pixel index buffer
 * (eliminates storing 100 uncompressed RGBA ImageData frames + eliminates 400 MB of per-frame Int32Array allocations!).
 */
class StreamingGifEncoder {
  private chunks: Uint8Array[] = [];
  private width: number;
  private height: number;
  private delayCs: number;
  private indexedBuf: Uint8Array;
  private lzwDict: Int32Array;

  constructor(width: number, height: number, delayCs: number) {
    this.width = width;
    this.height = height;
    this.delayCs = delayCs;
    this.indexedBuf = new Uint8Array(width * height);
    this.lzwDict = new Int32Array(4096 * 256);
    this.writeHeader();
  }

  private writeHeader() {
    const header: number[] = [];
    const writeStr = (s: string) => {
      for (let i = 0; i < s.length; i++) header.push(s.charCodeAt(i));
    };
    const writeU16 = (v: number) => {
      header.push(v & 0xff, (v >> 8) & 0xff);
    };

    writeStr('GIF89a');
    writeU16(this.width);
    writeU16(this.height);
    header.push(0xf7, 0x00, 0x00);

    for (let i = 0; i < 256; i++) {
      const r = Math.round(((i >> 5) & 0x07) * (255 / 7));
      const g = Math.round(((i >> 2) & 0x07) * (255 / 7));
      const b = Math.round((i & 0x03) * (255 / 3));
      header.push(r, g, b);
    }

    header.push(0x21, 0xff, 0x0b);
    writeStr('NETSCAPE2.0');
    header.push(0x03, 0x01, 0x00, 0x00, 0x00);

    this.chunks.push(new Uint8Array(header));
  }

  addFrame(rgba: Uint8ClampedArray) {
    const pixelCount = this.width * this.height;
    const indexed = this.indexedBuf;
    for (let p = 0; p < pixelCount; p++) {
      const off = p * 4;
      indexed[p] = ((rgba[off] >> 5) << 5) | ((rgba[off + 1] >> 5) << 2) | (rgba[off + 2] >> 6);
    }

    const frameBytes: number[] = [
      0x21, 0xf9, 0x04, 0x00,
      this.delayCs & 0xff, (this.delayCs >> 8) & 0xff,
      0x00, 0x00,
      0x2c,
      0x00, 0x00, 0x00, 0x00,
      this.width & 0xff, (this.width >> 8) & 0xff,
      this.height & 0xff, (this.height >> 8) & 0xff,
      0x00
    ];

    const minCodeSize = 8;
    const clearCode = 1 << minCodeSize;
    const endCode = clearCode + 1;
    frameBytes.push(minCodeSize);

    let curByte = 0;
    let curBits = 0;
    const subBlock: number[] = [];

    const flushSubBlock = () => {
      if (subBlock.length > 0) {
        frameBytes.push(subBlock.length, ...subBlock);
        subBlock.length = 0;
      }
    };

    const emitCode = (code: number, size: number) => {
      curByte |= code << curBits;
      curBits += size;
      while (curBits >= 8) {
        subBlock.push(curByte & 0xff);
        if (subBlock.length === 255) flushSubBlock();
        curByte >>= 8;
        curBits -= 8;
      }
    };

    const dict = this.lzwDict;
    dict.fill(-1);
    let codeSize = minCodeSize + 1;
    let nextCode = endCode + 1;

    emitCode(clearCode, codeSize);
    if (pixelCount > 0) {
      let prefix = indexed[0];
      for (let i = 1; i < pixelCount; i++) {
        const k = indexed[i];
        const key = (prefix << 8) | k;
        const hit = dict[key];
        if (hit !== -1) {
          prefix = hit;
        } else {
          emitCode(prefix, codeSize);
          if (nextCode < 4096) {
            dict[key] = nextCode++;
            if (nextCode > (1 << codeSize) && codeSize < 12) {
              codeSize++;
            }
          } else {
            emitCode(clearCode, codeSize);
            dict.fill(-1);
            codeSize = minCodeSize + 1;
            nextCode = endCode + 1;
          }
          prefix = k;
        }
      }
      emitCode(prefix, codeSize);
    }

    emitCode(endCode, codeSize);
    if (curBits > 0) subBlock.push(curByte & 0xff);
    flushSubBlock();
    frameBytes.push(0x00);

    this.chunks.push(new Uint8Array(frameBytes));
  }

  finish(): Blob {
    this.chunks.push(new Uint8Array([0x3b]));
    const blob = new Blob(this.chunks as BlobPart[], { type: 'image/gif' });
    this.chunks.length = 0;
    return blob;
  }
}

// Universal MP4 encoding is delegated to ./universalMp4Encoder (H.264 Baseline/Main + 44.1/48kHz AAC-LC + Fast-Start moov)

async function convertViaMediaRecorder(
  file: File,
  preferMp4: boolean,
  width: number,
  height: number,
  fps: number,
  bitrate: number,
  startSec: number,
  endSec: number,
  muteAudio: boolean,
  onProgress?: (percent: number, stage: string) => void
): Promise<{ blob: Blob; mimeType: string; extension: string }> {
  const video = document.createElement('video');
  const videoUrl = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  video.src = videoUrl;
  video.playsInline = true;
  video.muted = Boolean(muteAudio);

  try {
    await new Promise<void>((res, rej) => {
      video.onloadeddata = () => res();
      video.onerror = () => rej(new Error('Format video tidak dapat dibaca peramban'));
    });

    if (startSec > 0 && Number.isFinite(video.duration)) {
      video.currentTime = startSec;
      await new Promise<void>((res) => {
        video.onseeked = () => res();
        setTimeout(res, 400);
      });
    }

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Kanvas gagal diinisialisasi');

    const canvasStream = canvas.captureStream(fps);
    let combinedStream = canvasStream;
    let audioCtx: AudioContext | null = null;

    if (!muteAudio) {
      try {
        audioCtx = new AudioContext();
        const src = audioCtx.createMediaElementSource(video);
        const dest = audioCtx.createMediaStreamDestination();
        src.connect(dest);
        const aTracks = dest.stream.getAudioTracks();
        if (aTracks.length > 0) {
          combinedStream = new MediaStream([...canvasStream.getVideoTracks(), ...aTracks]);
        }
      } catch {
        combinedStream = canvasStream;
      }
    }

    const mp4Candidates = [
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4;codecs=avc1',
      'video/mp4'
    ];
    const webmCandidates = [
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9,opus',
      'video/webm'
    ];

    const list = preferMp4 ? [...mp4Candidates, ...webmCandidates] : webmCandidates;
    let chosenMime = 'video/webm';
    for (const m of list) {
      if (MediaRecorder.isTypeSupported(m)) {
        chosenMime = m;
        break;
      }
    }

    const isMp4 = chosenMime.startsWith('video/mp4');
    const recorder = new MediaRecorder(combinedStream, {
      mimeType: chosenMime,
      videoBitsPerSecond: bitrate
    });

    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    const totalDur = Math.max(0.3, endSec - startSec);

    const blob = await new Promise<Blob>((resolve, reject) => {
      let animId = 0;
      const draw = () => {
        if (video.ended || (Number.isFinite(endSec) && video.currentTime >= endSec)) {
          if (recorder.state === 'recording') recorder.stop();
          return;
        }
        ctx.drawImage(video, 0, 0, width, height);
        stampCanvasWatermark(ctx, width, height);
        const pct = Math.min(98, Math.round(((video.currentTime - startSec) / totalDur) * 100));
        onProgress?.(pct, `Merender aliran ${isMp4 ? 'MP4' : 'WebM'} (${pct}%)...`);
        animId = requestAnimationFrame(draw);
      };

      recorder.onstop = () => {
        cancelAnimationFrame(animId);
        combinedStream.getTracks().forEach((t) => t.stop());
        video.pause();
        if (audioCtx && audioCtx.state !== 'closed') audioCtx.close().catch(() => {});
        const outBlob = new Blob(chunks, { type: isMp4 ? 'video/mp4' : 'video/webm' });
        chunks.length = 0;
        resolve(outBlob);
      };

      recorder.onerror = () => {
        cancelAnimationFrame(animId);
        combinedStream.getTracks().forEach((t) => t.stop());
        if (audioCtx && audioCtx.state !== 'closed') audioCtx.close().catch(() => {});
        reject(new Error('Perekaman stream video gagal'));
      };

      recorder.start(1000);
      video.play().then(draw).catch(reject);
    });

    return {
      blob,
      mimeType: isMp4 ? 'video/mp4' : 'video/webm',
      extension: isMp4 ? 'mp4' : 'webm'
    };
  } finally {
    releaseCanvasEl(canvas);
    releaseVideoEl(video, videoUrl);
  }
}

/**
 * Convert any video to an animated GIF89a with streaming low-RAM frame compression
 */
export async function convertVideoToAnimatedGif(
  file: File,
  options: { startTime?: number; endTime?: number; width?: number; fps?: number; onProgress?: (pct: number, stage: string) => void } = {}
): Promise<{ blob: Blob; url: string; size: number }> {
  const meta = await loadVideoMetadata(file);
  const start = options.startTime ?? 0;
  const maxEnd = Number.isFinite(meta.duration) && meta.duration > 0 ? meta.duration : 6;
  const end = Math.min(maxEnd, options.endTime ?? Math.min(maxEnd, start + 8));
  const fps = options.fps ?? 10;

  const aspect = meta.width && meta.height ? meta.width / meta.height : 16 / 9;
  const targetW = options.width ?? Math.min(420, meta.width || 420);
  const targetH = Math.max(2, Math.round(targetW / aspect));

  const video = document.createElement('video');
  const videoUrl = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  video.src = videoUrl;
  video.muted = true;
  video.playsInline = true;

  try {
    await new Promise<void>((res, rej) => {
      video.onloadeddata = () => res();
      video.onerror = () => rej(new Error('Gagal memuat video untuk GIF'));
    });

    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    const delayCs = Math.max(4, Math.round(100 / fps));
    const gifWriter = new StreamingGifEncoder(targetW, targetH, delayCs);

    const step = 1 / fps;
    const totalFrames = Math.max(1, Math.min(80, Math.floor((end - start) * fps)));

    for (let i = 0; i < totalFrames; i++) {
      const t = start + i * step;
      video.currentTime = t;
      await new Promise<void>((res) => {
        const handler = () => {
          video.removeEventListener('seeked', handler);
          res();
        };
        video.addEventListener('seeked', handler);
        setTimeout(res, 220);
      });
      ctx.drawImage(video, 0, 0, targetW, targetH);
      stampCanvasWatermark(ctx, targetW, targetH, { highContrastBox: true });
      const frameData = ctx.getImageData(0, 0, targetW, targetH);
      gifWriter.addFrame(frameData.data);

      const pct = Math.round(((i + 1) / totalFrames) * 95);
      options.onProgress?.(pct, `Mengenkode frame GIF (${i + 1}/${totalFrames})...`);
      if (i % 4 === 0) {
        await new Promise<void>((r) => setTimeout(r, 0));
      }
    }

    const blob = gifWriter.finish();
    options.onProgress?.(100, 'GIF siap diunduh!');

    return {
      blob,
      url: URL.createObjectURL(blob),
      size: blob.size
    };
  } finally {
    releaseCanvasEl(canvas);
    releaseVideoEl(video, videoUrl);
  }
}

export async function convertVideoFormat(
  file: File,
  options: ConvertVideoOptions
): Promise<ConvertVideoResult> {
  const meta = await loadVideoMetadata(file).catch(() => ({
    duration: 0,
    width: 1280,
    height: 720
  }));

  const safeDur = Number.isFinite(meta.duration) && meta.duration > 0 ? meta.duration : 10;
  const startSec = Math.max(0, options.startTime ?? 0);
  const endSec = options.endTime && options.endTime > startSec ? options.endTime : safeDur;
  const clipDuration = Math.max(0.2, endSec - startSec);

  if (options.targetFormat === 'mp3' || options.targetFormat === 'wav') {
    options.onProgress?.(15, 'Mengekstrak jalur suara dari video...');
    let decoded = await fileToAudioBuffer(file);
    const sliced = sliceAudioBuffer(decoded, startSec, Math.min(decoded.duration, endSec));
    decoded = null as unknown as AudioBuffer;

    if (options.targetFormat === 'mp3') {
      const { encodeAudioBufferToMp3 } = await import('./mp3Encoder');
      const mp3 = await encodeAudioBufferToMp3(sliced, {
        kbps: options.mp3Bitrate ?? 192,
        onProgress: (p) =>
          options.onProgress?.(20 + Math.round(p * 0.8), `Mengenkode MP3 ${options.mp3Bitrate ?? 192} kbps (${p}%)...`)
      });
      return {
        blob: mp3.blob,
        url: mp3.url,
        size: mp3.size,
        extension: 'mp3',
        mimeType: 'audio/mpeg',
        duration: sliced.duration
      };
    }

    options.onProgress?.(85, 'Menyusun berkas PCM WAV...');
    const wavBlob = audioBufferToWav(sliced);
    options.onProgress?.(100, 'Selesai!');
    return {
      blob: wavBlob,
      url: URL.createObjectURL(wavBlob),
      size: wavBlob.size,
      extension: 'wav',
      mimeType: 'audio/wav',
      duration: sliced.duration
    };
  }

  if (options.targetFormat === 'gif') {
    const gifRes = await convertVideoToAnimatedGif(file, {
      startTime: startSec,
      endTime: Math.min(endSec, startSec + 8),
      width: options.resolution === '480p' ? 320 : 420,
      fps: 10,
      onProgress: options.onProgress
    });
    return {
      blob: gifRes.blob,
      url: gifRes.url,
      size: gifRes.size,
      extension: 'gif',
      mimeType: 'image/gif',
      duration: Math.min(clipDuration, 8)
    };
  }

  const { width, height } = computeTargetDimensions(
    meta.width,
    meta.height,
    options.resolution ?? 'original'
  );
  const fps = options.fps ?? 30;
  const bitrate = getVideoBitrate(options.quality ?? 'standard', height);

  if (options.targetFormat === 'mp4') {
    options.onProgress?.(4, 'Menyiapkan encoder MP4 H.264 + AAC universal...');
    const { transcodeVideoFileToUniversalMp4 } = await import('./universalMp4Encoder');
    const mp4Res = await transcodeVideoFileToUniversalMp4(file, {
      width,
      height,
      fps,
      bitrate,
      startSec,
      endSec,
      muteAudio: Boolean(options.muteAudio),
      onProgress: options.onProgress,
      drawFrame: (ctx, video, w, h) => {
        ctx.drawImage(video, 0, 0, w, h);
        stampCanvasWatermark(ctx, w, h);
      }
    });

    return {
      blob: mp4Res.blob,
      url: mp4Res.url,
      size: mp4Res.size,
      extension: mp4Res.extension,
      mimeType: mp4Res.mimeType,
      width,
      height,
      duration: mp4Res.duration
    };
  }

  options.onProgress?.(4, 'Menyiapkan encoder WebM terindeks...');
  try {
    const { encodeVideoFileToSeekableWebm } = await import('./universalMp4Encoder');
    const indexedWebm = await encodeVideoFileToSeekableWebm(file, {
      width,
      height,
      fps,
      bitrate,
      startSec,
      endSec,
      muteAudio: Boolean(options.muteAudio),
      onProgress: options.onProgress,
      drawFrame: (ctx, video, w, h) => {
        ctx.drawImage(video, 0, 0, w, h);
        stampCanvasWatermark(ctx, w, h);
      }
    });
    return {
      blob: indexedWebm.blob,
      url: indexedWebm.url,
      size: indexedWebm.size,
      extension: 'webm',
      mimeType: 'video/webm',
      width,
      height,
      duration: indexedWebm.duration
    };
  } catch {
    const webmRes = await convertViaMediaRecorder(
      file,
      false,
      width,
      height,
      fps,
      bitrate,
      startSec,
      endSec,
      Boolean(options.muteAudio),
      options.onProgress
    );
    options.onProgress?.(100, 'Konversi WebM selesai!');
    return {
      blob: webmRes.blob,
      url: URL.createObjectURL(webmRes.blob),
      size: webmRes.blob.size,
      extension: 'webm',
      mimeType: 'video/webm',
      width,
      height,
      duration: clipDuration
    };
  }
}
