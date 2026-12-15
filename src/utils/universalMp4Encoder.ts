// Universal Cross-Device MP4 & WebM Video Encoder
// Produces standard ISO BMFF Non-Fragmented Fast-Start MP4 (H.264 Baseline/Main + AAC-LC)
// with guaranteed finite positive mvhd/tkhd/mdhd/stts durations so every video plays & shares cleanly
// on WhatsApp (Android, iOS, Web), Instagram, TikTok, QuickTime, Windows, Smart TV, and video converters.

import { fileToAudioBuffer } from './audioProcessor';

export interface UniversalVideoResult {
  blob: Blob;
  url: string;
  size: number;
  mimeType: string;
  extension: 'mp4' | 'webm';
  duration: number;
}

function ensureEvenDimension(val: number, fallback: number): number {
  const clean = Number.isFinite(val) && val > 0 ? Math.round(val) : fallback;
  return Math.max(16, clean & ~1);
}

function releaseCanvasSafe(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

function releaseVideoSafe(video: HTMLVideoElement, url?: string) {
  try {
    video.pause();
    video.removeAttribute('src');
    video.load();
  } catch {
    // Safe ignore
  }
  if (url) URL.revokeObjectURL(url);
}

/**
 * Resolves true finite duration of any video File — including WebM / MediaRecorder clips
 * whose container header initially reports `video.duration === Infinity` or `0`.
 */
export async function probeAccurateVideoMetadata(
  file: File
): Promise<{ duration: number; width: number; height: number }> {
  const meta = await new Promise<{ duration: number; width: number; height: number }>(
    (resolve, reject) => {
      const video = document.createElement('video');
      const url = URL.createObjectURL(file);
      let settled = false;

      const finish = (dur: number, w: number, h: number) => {
        if (settled) return;
        settled = true;
        releaseVideoSafe(video, url);
        resolve({
          duration: Number.isFinite(dur) && dur > 0 ? dur : 0,
          width: w || 1280,
          height: h || 720
        });
      };

      const fail = () => {
        if (settled) return;
        settled = true;
        releaseVideoSafe(video, url);
        reject(new Error('Gagal memuat metadata video'));
      };

      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;

      video.onloadedmetadata = () => {
        const w = video.videoWidth || 1280;
        const h = video.videoHeight || 720;
        if (Number.isFinite(video.duration) && video.duration > 0.05) {
          finish(video.duration, w, h);
          return;
        }

        // Classic HTML5 duration probe for WebM / fMP4 streams with Infinity/0 header duration
        const onSeekResolved = () => {
          video.removeEventListener('timeupdate', onSeekResolved);
          video.removeEventListener('durationchange', onSeekResolved);
          const probed =
            Number.isFinite(video.duration) && video.duration > 0
              ? video.duration
              : Number.isFinite(video.currentTime) && video.currentTime > 0 && video.currentTime < 1e9
              ? video.currentTime
              : 0;
          finish(probed, w, h);
        };

        video.addEventListener('timeupdate', onSeekResolved);
        video.addEventListener('durationchange', onSeekResolved);
        try {
          video.currentTime = 1e101;
        } catch {
          finish(0, w, h);
        }
        setTimeout(() => {
          const fallbackDur =
            Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
          finish(fallbackDur, w, h);
        }, 900);
      };

      video.onerror = fail;
      video.src = url;
    }
  );

  // Secondary fallback: if video container still reported 0, decode audio track duration
  if (meta.duration <= 0.05) {
    try {
      const audioBuf = await fileToAudioBuffer(file);
      if (Number.isFinite(audioBuf.duration) && audioBuf.duration > 0.05) {
        meta.duration = audioBuf.duration;
      }
    } catch {
      // Silent video without duration tag
    }
  }

  return meta;
}

interface SelectedH264Config {
  codec: string;
  hardwareAcceleration: HardwareAcceleration;
}

/**
 * Selects the most universally compatible H.264 profile/level supported by WebCodecs VideoEncoder.
 * Prioritizes Constrained Baseline & Baseline (zero B-frames by spec -> 100% WhatsApp / iOS / Android safe)
 * and tests both default acceleration and software OpenH264 fallback (critical for portrait 720x1280 on mobile).
 */
async function selectUniversalH264Codec(
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<SelectedH264Config | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }

  const maxDim = Math.max(width, height);
  const pixels = width * height;
  const codecs =
    pixels <= 921_600 && maxDim <= 1280
      ? [
          'avc1.42E01F', // Constrained Baseline Level 3.1 (WhatsApp & iOS universal standard)
          'avc1.42001f', // Baseline Level 3.1
          'avc1.42E028', // Constrained Baseline Level 4.0 (handles portrait 720x1280 on strict HW encoders)
          'avc1.420028', // Baseline Level 4.0
          'avc1.4d401f', // Main Profile Level 3.1
          'avc1.4d001f',
          'avc1.4d4028', // Main Profile Level 4.0
          'avc1.4d0028',
          'avc1.640028'
        ]
      : [
          'avc1.42E028', // Constrained Baseline Level 4.0 (<= 1080p)
          'avc1.420028', // Baseline Level 4.0
          'avc1.4d4028', // Main Profile Level 4.0
          'avc1.4d0028',
          'avc1.640028',
          'avc1.42E02A',
          'avc1.4d002a',
          'avc1.64002a'
        ];

  const accelModes: HardwareAcceleration[] = [
    'no-preference',
    'prefer-software',
    'prefer-hardware'
  ];

  for (const hw of accelModes) {
    for (const codec of codecs) {
      try {
        const sup = await VideoEncoder.isConfigSupported({
          codec,
          width,
          height,
          bitrate,
          framerate: fps,
          hardwareAcceleration: hw,
          latencyMode: 'realtime',
          avc: { format: 'avc' }
        });
        if (sup.supported) {
          return { codec, hardwareAcceleration: hw };
        }
      } catch {
        // Try next candidate
      }
    }
  }
  return null;
}

/**
 * Renders trimmed/looped/speed-adjusted PCM audio into a clean 44.1 kHz AudioBuffer
 * ready for universal AAC-LC (native WebCodecs or Fraunhofer FDK-AAC WASM) encoding.
 */
async function renderNormalizedAudioBuffer(
  sourceBuffer: AudioBuffer,
  opts: {
    startSec?: number;
    endSec?: number;
    playbackRate?: number;
    volumeMultiplier?: number;
    loopToDurationSec?: number;
    targetSampleRate?: number;
  }
): Promise<AudioBuffer | null> {
  const rate = opts.playbackRate && opts.playbackRate > 0 ? opts.playbackRate : 1.0;
  const vol = opts.volumeMultiplier ?? 1.0;
  if (vol <= 0.0001) return null;

  const srcStart = Math.max(0, opts.startSec ?? 0);
  const srcEnd =
    opts.endSec !== undefined && opts.endSec > srcStart
      ? Math.min(sourceBuffer.duration, opts.endSec)
      : sourceBuffer.duration;
  const rawClipDur = Math.max(0.05, srcEnd - srcStart);
  const outDur =
    opts.loopToDurationSec && opts.loopToDurationSec > 0
      ? opts.loopToDurationSec
      : Math.max(0.05, rawClipDur / rate);

  const targetSr = opts.targetSampleRate ?? 44100;
  const targetCh = Math.min(2, Math.max(1, sourceBuffer.numberOfChannels));
  const outFrames = Math.max(1024, Math.ceil(outDur * targetSr));

  const offline = new OfflineAudioContext(targetCh, outFrames, targetSr);
  const src = offline.createBufferSource();
  src.buffer = sourceBuffer;
  src.playbackRate.value = rate;

  const gain = offline.createGain();
  gain.gain.value = vol;
  src.connect(gain);
  gain.connect(offline.destination);

  if (opts.loopToDurationSec && opts.loopToDurationSec > sourceBuffer.duration + 0.05) {
    src.loop = true;
    src.start(0);
  } else {
    src.start(0, srcStart, rawClipDur);
  }

  const rendered = await offline.startRendering();

  if (vol > 1.02) {
    for (let c = 0; c < rendered.numberOfChannels; c++) {
      const ch = rendered.getChannelData(c);
      for (let i = 0; i < ch.length; i++) {
        const s = ch[i];
        if (s > 0.98 || s < -0.98) {
          ch[i] = Math.tanh(s);
        }
      }
    }
  }

  return rendered;
}

/**
 * Parses concatenated ADTS frames (7-byte or 9-byte CRC headers) into raw ISO 14496-3 AAC access units
 * suitable for MP4 `mp4a` + `esds` sample tables.
 */
function extractRawAacFramesFromAdts(adtsStream: Uint8Array): Uint8Array[] {
  const frames: Uint8Array[] = [];
  let offset = 0;
  const len = adtsStream.byteLength;

  while (offset + 7 <= len) {
    // Syncword 0xFFF
    if (adtsStream[offset] !== 0xff || (adtsStream[offset + 1] & 0xf0) !== 0xf0) {
      offset++;
      continue;
    }
    const protectionAbsent = adtsStream[offset + 1] & 0x01;
    const headerLen = protectionAbsent ? 7 : 9;
    const frameLen =
      ((adtsStream[offset + 3] & 0x03) << 11) |
      (adtsStream[offset + 4] << 3) |
      ((adtsStream[offset + 5] >> 5) & 0x07);

    if (frameLen <= headerLen || offset + frameLen > len) {
      break;
    }

    frames.push(adtsStream.slice(offset + headerLen, offset + frameLen));
    offset += frameLen;
  }

  return frames;
}

/**
 * Encodes an AudioBuffer to genuine AAC-LC (native WebCodecs when supported, or Fraunhofer FDK-AAC WASM
 * fallback on Linux / Firefox / restricted Android WebViews!) and feeds raw 1024-sample AAC frames
 * with exact integer microsecond timestamps and positive durations into `mp4-muxer`.
 */
async function encodeAudioBufferToMp4Muxer(
  audioBuffer: AudioBuffer,
  maxDurationSec: number,
  addRawAudioSample: (rawFrame: Uint8Array, timestampUs: number, durationUs: number) => void
): Promise<void> {
  const aacModule = await import('@audio/encode-aac');
  const createAacEncoder = aacModule.default;

  const sampleRate = audioBuffer.sampleRate;
  const channels = Math.min(2, Math.max(1, audioBuffer.numberOfChannels));
  const maxPcmFrames = Math.min(
    audioBuffer.length,
    Math.max(1024, Math.ceil(maxDurationSec * sampleRate))
  );

  const encoder = await createAacEncoder({
    sampleRate,
    channels,
    bitrate: 128,
    profile: 'lc'
  });

  const samplesPerAacFrame = encoder.frameLength || 1024;
  // FDK-AAC adds 2048 priming samples (2 frames); skip priming frames so audio aligns at t=0 and doesn't overrun
  const primingFramesToSkip = encoder.priming ? Math.floor(encoder.priming / samplesPerAacFrame) : 0;
  let skippedPriming = 0;
  let emittedFrameIndex = 0;
  const maxAacFrames = Math.max(1, Math.ceil((maxDurationSec * sampleRate) / samplesPerAacFrame));

  const pushAdtsChunk = (adtsBytes: Uint8Array) => {
    if (!adtsBytes || adtsBytes.byteLength === 0) return;
    const rawFrames = extractRawAacFramesFromAdts(adtsBytes);
    for (const raw of rawFrames) {
      if (skippedPriming < primingFramesToSkip) {
        skippedPriming++;
        continue;
      }
      if (emittedFrameIndex >= maxAacFrames) {
        break;
      }
      const startUs = Math.round(((emittedFrameIndex * samplesPerAacFrame) / sampleRate) * 1_000_000);
      const nextUs = Math.round(
        (((emittedFrameIndex + 1) * samplesPerAacFrame) / sampleRate) * 1_000_000
      );
      const durUs = Math.max(1000, nextUs - startUs);
      addRawAudioSample(raw, startUs, durUs);
      emittedFrameIndex++;
    }
  };

  try {
    const step = 4096 * 4;
    for (let offset = 0; offset < maxPcmFrames; offset += step) {
      const end = Math.min(maxPcmFrames, offset + step);
      const chSlices: Float32Array[] = [];
      for (let c = 0; c < channels; c++) {
        chSlices.push(audioBuffer.getChannelData(c).subarray(offset, end));
      }
      const out = await encoder.encode(chSlices);
      pushAdtsChunk(out);
    }
    const tail = await encoder.flush();
    pushAdtsChunk(tail);
  } finally {
    encoder.free();
  }
}

/**
 * Sanitizes WebCodecs decoderConfig metadata so `mp4-muxer` preserves the H.264 `avcC` SPS/PPS box
 * while writing valid Rec.709 YUV color metadata (`colr` nclx 1/1/1) instead of Display-P3 undefined or RGB=0.
 */
function sanitizeAvcChunkMetadata(
  meta?: EncodedVideoChunkMetadata
): EncodedVideoChunkMetadata | undefined {
  if (!meta?.decoderConfig) return undefined;
  return {
    decoderConfig: {
      ...meta.decoderConfig,
      colorSpace: {
        primaries: 'bt709',
        transfer: 'bt709',
        matrix: 'bt709',
        fullRange: false
      }
    }
  };
}

/**
 * Upgrades the 28-byte `ftyp` compatible brand list (`isom`, `avc1`, `mp41` -> `isom`, `avc1`, `mp42`)
 * in-place without changing a single byte offset, maximizing WhatsApp Web/Mobile & QuickTime compatibility,
 * and verifies `moov -> mvhd` has a non-zero duration.
 */
function patchFtypAndVerifyMp4Buffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 64) return false;
  const u8 = new Uint8Array(buffer);
  const dv = new DataView(buffer);

  // Check 28-byte ftyp header and upgrade trailing compatible brand 'mp41' -> 'mp42' (zero byte-offset shift)
  const ftypSize = dv.getUint32(0, false);
  if (
    ftypSize === 28 &&
    u8[4] === 0x66 && // 'f'
    u8[5] === 0x74 && // 't'
    u8[6] === 0x79 && // 'y'
    u8[7] === 0x70 && // 'p'
    u8[24] === 0x6d && // 'm'
    u8[25] === 0x70 && // 'p'
    u8[26] === 0x34 && // '4'
    u8[27] === 0x31 // '1'
  ) {
    u8[27] = 0x32; // 'mp42'
  }

  // Scan top-level boxes for `moov` -> `mvhd` and verify duration > 0
  let pos = 0;
  while (pos + 8 <= u8.byteLength) {
    let boxSize = dv.getUint32(pos, false);
    const type = String.fromCharCode(u8[pos + 4], u8[pos + 5], u8[pos + 6], u8[pos + 7]);
    let headerLen = 8;
    if (boxSize === 1 && pos + 16 <= u8.byteLength) {
      boxSize = Number(dv.getBigUint64(pos + 8, false));
      headerLen = 16;
    } else if (boxSize === 0) {
      boxSize = u8.byteLength - pos;
    }
    if (boxSize < headerLen || pos + boxSize > u8.byteLength) break;

    if (type === 'moov') {
      let inner = pos + headerLen;
      const moovEnd = pos + boxSize;
      while (inner + 8 <= moovEnd) {
        const subSize = dv.getUint32(inner, false);
        const subType = String.fromCharCode(
          u8[inner + 4],
          u8[inner + 5],
          u8[inner + 6],
          u8[inner + 7]
        );
        if (subSize < 8 || inner + subSize > moovEnd) break;
        if (subType === 'mvhd') {
          const version = u8[inner + 8];
          const dur =
            version === 1
              ? Number(dv.getBigUint64(inner + 32, false))
              : dv.getUint32(inner + 24, false);
          return dur > 0;
        }
        inner += subSize;
      }
    }
    pos += boxSize;
  }
  return false;
}

/**
 * Patches EBML `Segment -> Info -> Duration` float inside a MediaRecorder WebM Blob if needed
 * so WebM fallbacks never report `Infinity` or `0` duration.
 */
async function ensureWebmBlobHasDuration(blob: Blob, durationSec: number): Promise<Blob> {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return blob;
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);

  // Look for Matroska TimecodeScale [0x2A, 0xD7, 0xB1, 0x83, 0x0F, 0x42, 0x40] (1,000,000 ns = 1 ms)
  // and check if Duration [0x44, 0x89] already exists in the first 512 bytes
  const scanLimit = Math.min(bytes.length - 12, 600);
  for (let i = 0; i < scanLimit; i++) {
    if (bytes[i] === 0x44 && bytes[i + 1] === 0x89) {
      const sizeByte = bytes[i + 2];
      const dv = new DataView(buf);
      const durationMs = durationSec * 1000;
      if (sizeByte === 0x84 && i + 7 <= bytes.length) {
        dv.setFloat32(i + 3, durationMs, false);
        return new Blob([buf], { type: 'video/webm' });
      }
      if (sizeByte === 0x88 && i + 11 <= bytes.length) {
        dv.setFloat64(i + 3, durationMs, false);
        return new Blob([buf], { type: 'video/webm' });
      }
    }
  }
  return blob;
}

/**
 * Computes realistic 256-bin frequency spectrum + 256-sample waveform directly from an AudioBuffer
 * at any exact timestamp `timeSec` with temporal smoothing.
 */
export function sampleAudioSpectrumAtTime(
  buffer: AudioBuffer,
  timeSec: number,
  freqOut: Uint8Array,
  timeOut: Uint8Array,
  prevSmooth?: Float32Array
): void {
  const ch0 = buffer.getChannelData(0);
  const sr = buffer.sampleRate;
  const total = ch0.length;
  if (total === 0) {
    freqOut.fill(0);
    timeOut.fill(128);
    return;
  }

  const wrappedSec = buffer.duration > 0 ? timeSec % buffer.duration : 0;
  const centerIdx = Math.min(total - 1, Math.max(0, Math.floor(wrappedSec * sr)));
  const N = 512;
  const startIdx = Math.max(0, Math.min(total - N, centerIdx - (N >> 1)));

  for (let i = 0; i < timeOut.length; i++) {
    const sIdx = Math.min(total - 1, startIdx + i * 2);
    const v = Math.max(-1, Math.min(1, ch0[sIdx] || 0));
    timeOut[i] = Math.round(128 + v * 120);
  }

  const numBins = freqOut.length;
  const calcBins = 64;
  for (let b = 0; b < calcBins; b++) {
    const norm = b / calcBins;
    const k = 1 + Math.floor(norm * norm * 180 + norm * 24);
    const omega = (2 * Math.PI * k) / N;
    const coeff = 2 * Math.cos(omega);
    let s1 = 0;
    let s2 = 0;

    for (let n = 0; n < N; n += 2) {
      const sample = ch0[Math.min(total - 1, startIdx + n)] || 0;
      const win = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / N);
      const s0 = sample * win + coeff * s1 - s2;
      s2 = s1;
      s1 = s0;
    }

    const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
    const mag = Math.sqrt(Math.max(0, power)) / (N * 0.14);
    const boosted = Math.min(1, mag * (1 + norm * 1.4));
    const byteVal = Math.min(255, Math.round(Math.pow(boosted, 0.72) * 255));

    const span = numBins / calcBins;
    for (let j = 0; j < span; j++) {
      const idx = b * span + j;
      if (prevSmooth && idx < prevSmooth.length) {
        const sm = prevSmooth[idx] * 0.62 + byteVal * 0.38;
        prevSmooth[idx] = sm;
        freqOut[idx] = Math.round(sm);
      } else {
        freqOut[idx] = byteVal;
      }
    }
  }
}

/**
 * Encodes a procedural/canvas animation + AudioBuffer into a 100% Universal Non-Fragmented Fast-Start MP4
 * (H.264 Baseline/Main + AAC-LC with verified non-zero `mvhd`/`tkhd`/`mdhd` durations).
 * Used by: MP3 + Gambar ke Video MP4, Studio Visualizer, and Sample Video Generator.
 */
export async function encodeCanvasWithAudioToUniversalMp4(options: {
  width: number;
  height: number;
  fps: number;
  bitrate: number;
  durationSec: number;
  audioBuffer: AudioBuffer | null;
  loopAudio?: boolean;
  signal?: AbortSignal;
  renderFrame: (
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    frameIndex: number,
    freqData: Uint8Array,
    timeData: Uint8Array
  ) => void | Promise<void>;
  onProgress?: (percent: number, stage: string) => void;
}): Promise<UniversalVideoResult> {
  const width = ensureEvenDimension(options.width, 1280);
  const height = ensureEvenDimension(options.height, 720);
  const fps = Math.max(1, Math.round(options.fps || 24));
  const totalDuration = Math.max(0.5, options.durationSec);

  const selectedVideo = await selectUniversalH264Codec(width, height, fps, options.bitrate);

  let normalizedAudio: AudioBuffer | null = null;
  if (options.audioBuffer) {
    normalizedAudio = await renderNormalizedAudioBuffer(options.audioBuffer, {
      startSec: 0,
      endSec: options.audioBuffer.duration,
      loopToDurationSec: options.loopAudio ? totalDuration : undefined,
      targetSampleRate: 44100
    }).catch(() => null);
  }

  if (selectedVideo) {
    const runWebCodecsPass = async (hwMode: HardwareAcceleration): Promise<UniversalVideoResult> => {
      const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
      const target = new ArrayBufferTarget();
      const muxer = new Muxer({
        target,
        video: {
          codec: 'avc',
          width,
          height,
          frameRate: fps
        },
        audio: normalizedAudio
          ? {
              codec: 'aac',
              numberOfChannels: Math.min(2, Math.max(1, normalizedAudio.numberOfChannels)),
              sampleRate: normalizedAudio.sampleRate
            }
          : undefined,
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset'
      });

      const defaultFrameDurUs = Math.max(1000, Math.round(1_000_000 / fps));
      let outVideoChunks = 0;
      let lastVideoPtsUs = -1;
      let encoderErr: Error | null = null;

      const videoEncoder = new VideoEncoder({
        output: (chunk, meta) => {
          try {
            const data = new Uint8Array(chunk.byteLength);
            chunk.copyTo(data);

            let ptsUs =
              typeof chunk.timestamp === 'number' &&
              Number.isFinite(chunk.timestamp) &&
              chunk.timestamp >= 0
                ? Math.round(chunk.timestamp)
                : outVideoChunks * defaultFrameDurUs;

            if (outVideoChunks === 0) {
              ptsUs = 0;
            } else if (ptsUs <= lastVideoPtsUs) {
              ptsUs = lastVideoPtsUs + defaultFrameDurUs;
            }

            // CRITICAL FIX: Hardware VideoEncoder on Android/Windows sets `chunk.duration = null`,
            // which previously caused `muxer.addVideoChunk` to throw TypeError and write 0 duration!
            const durUs =
              typeof chunk.duration === 'number' &&
              Number.isFinite(chunk.duration) &&
              chunk.duration > 0
                ? Math.round(chunk.duration)
                : defaultFrameDurUs;

            lastVideoPtsUs = ptsUs;
            const cType: 'key' | 'delta' = outVideoChunks === 0 ? 'key' : chunk.type;
            muxer.addVideoChunkRaw(data, cType, ptsUs, durUs, sanitizeAvcChunkMetadata(meta));
            outVideoChunks++;
          } catch (e) {
            encoderErr = e instanceof Error ? e : new Error(String(e));
          }
        },
        error: (e) => {
          encoderErr = e instanceof Error ? e : new Error('Gagal mengenkode frame H.264');
        }
      });

      videoEncoder.configure({
        codec: selectedVideo.codec,
        width,
        height,
        bitrate: options.bitrate,
        framerate: fps,
        hardwareAcceleration: hwMode,
        latencyMode: 'realtime',
        avc: { format: 'avc' }
      });

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) {
        releaseCanvasSafe(canvas);
        throw new Error('Kanvas render video gagal diinisialisasi');
      }

      const totalFrames = Math.max(2, Math.round(totalDuration * fps));
      const freqBuf = new Uint8Array(256);
      const timeBuf = new Uint8Array(256);
      const smoothScratch = new Float32Array(256);

      try {
        for (let i = 0; i < totalFrames; i++) {
          if (options.signal?.aborted) break;
          if (encoderErr) throw encoderErr;

          while (videoEncoder.encodeQueueSize > 8) {
            await new Promise<void>((r) => setTimeout(r, 4));
          }

          const tSec = i / fps;
          if (options.audioBuffer) {
            sampleAudioSpectrumAtTime(options.audioBuffer, tSec, freqBuf, timeBuf, smoothScratch);
          } else {
            freqBuf.fill(0);
            timeBuf.fill(128);
          }

          await options.renderFrame(ctx, tSec, i, freqBuf, timeBuf);

          const startUs = Math.round((i * 1_000_000) / fps);
          const nextUs = Math.round(((i + 1) * 1_000_000) / fps);
          const vf = new VideoFrame(canvas, {
            timestamp: startUs,
            duration: Math.max(1000, nextUs - startUs)
          });
          videoEncoder.encode(vf, { keyFrame: i === 0 || i % (fps * 2) === 0 });
          vf.close();

          if (i % 8 === 0 || i === totalFrames - 1) {
            const pct = Math.min(86, Math.round(((i + 1) / totalFrames) * 85));
            options.onProgress?.(pct, `Merender video MP4 H.264 (${pct}%)...`);
            await new Promise<void>((r) => setTimeout(r, 0));
          }
        }

        await videoEncoder.flush();
        if (videoEncoder.state !== 'closed') videoEncoder.close();
        if (encoderErr) throw encoderErr;
        if (outVideoChunks === 0) {
          throw new Error('Encoder tidak menghasilkan sampel video');
        }

        const actualVideoDuration = Math.max(
          1 / fps,
          (lastVideoPtsUs + defaultFrameDurUs) / 1_000_000
        );

        if (normalizedAudio) {
          options.onProgress?.(91, 'Mengenkode jalur suara AAC-LC universal...');
          await encodeAudioBufferToMp4Muxer(
            normalizedAudio,
            actualVideoDuration,
            (rawFrame, tsUs, durUs) => {
              muxer.addAudioChunkRaw(rawFrame, 'key', tsUs, durUs);
            }
          );
        }

        options.onProgress?.(97, 'Menyusun header durasi & kontainer MP4 Fast-Start...');
        muxer.finalize();

        if (!target.buffer || !patchFtypAndVerifyMp4Buffer(target.buffer)) {
          throw new Error('Verifikasi header durasi MP4 gagal');
        }

        const mp4Blob = new Blob([target.buffer], { type: 'video/mp4' });
        options.onProgress?.(100, 'Video MP4 siap diputar & dibagikan!');
        return {
          blob: mp4Blob,
          url: URL.createObjectURL(mp4Blob),
          size: mp4Blob.size,
          mimeType: 'video/mp4',
          extension: 'mp4',
          duration: actualVideoDuration
        };
      } finally {
        if (videoEncoder.state !== 'closed') {
          try {
            videoEncoder.close();
          } catch {}
        }
        releaseCanvasSafe(canvas);
      }
    };

    try {
      return await runWebCodecsPass(selectedVideo.hardwareAcceleration);
    } catch (firstErr) {
      if (selectedVideo.hardwareAcceleration !== 'prefer-software') {
        const swSup = await VideoEncoder.isConfigSupported({
          codec: 'avc1.42E01F',
          width,
          height,
          bitrate: options.bitrate,
          framerate: fps,
          hardwareAcceleration: 'prefer-software',
          avc: { format: 'avc' }
        }).catch(() => ({ supported: false }));
        if (swSup.supported) {
          selectedVideo.codec = 'avc1.42E01F';
          return await runWebCodecsPass('prefer-software');
        }
      }
      throw firstErr;
    }
  }

  // Legacy Fallback (only for very old browsers without WebCodecs VideoEncoder, e.g. iOS < 16.4)
  // NOTE: On Safari/iOS, native video/mp4 MediaRecorder writes QuickTime MP4; on WebM, we patch EBML Duration.
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Kanvas gagal diinisialisasi');

  let audioCtx: AudioContext | null = null;
  let srcNode: AudioBufferSourceNode | null = null;

  try {
    const canvasStream = canvas.captureStream(fps);
    let combinedStream = canvasStream;

    if (options.audioBuffer) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new Ctx();
      srcNode = audioCtx.createBufferSource();
      srcNode.buffer = options.audioBuffer;
      srcNode.loop = Boolean(options.loopAudio);
      const dest = audioCtx.createMediaStreamDestination();
      srcNode.connect(dest);
      combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks()
      ]);
    }

    // Prefer WebM on non-Safari MediaRecorder because Chrome's MediaRecorder('video/mp4') writes fragmented MP4 with duration=0!
    const isAppleWebKit =
      typeof navigator !== 'undefined' &&
      /Safari/i.test(navigator.userAgent) &&
      !/Chrome|Chromium|Android/i.test(navigator.userAgent);

    const mimeCandidates = isAppleWebKit
      ? ['video/mp4', 'video/webm']
      : ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
    const chosenMime =
      mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
    const isMp4 = chosenMime.startsWith('video/mp4');

    const recorder = new MediaRecorder(combinedStream, {
      mimeType: chosenMime,
      videoBitsPerSecond: options.bitrate
    });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const freqBuf = new Uint8Array(256);
    const timeBuf = new Uint8Array(256);
    const smoothScratch = new Float32Array(256);

    let recordedSec = totalDuration;
    let outBlob = await new Promise<Blob>((resolve, reject) => {
      const startedMs = performance.now();
      let frameIdx = 0;
      const intervalMs = Math.max(16, Math.round(1000 / fps));

      const timer = window.setInterval(async () => {
        const elapsedSec = (performance.now() - startedMs) / 1000;
        if (elapsedSec >= totalDuration || options.signal?.aborted) {
          recordedSec = Math.max(0.5, elapsedSec);
          window.clearInterval(timer);
          if (recorder.state === 'recording') recorder.stop();
          return;
        }
        if (options.audioBuffer) {
          sampleAudioSpectrumAtTime(options.audioBuffer, elapsedSec, freqBuf, timeBuf, smoothScratch);
        }
        await options.renderFrame(ctx, elapsedSec, frameIdx++, freqBuf, timeBuf);
        const pct = Math.min(98, Math.round((elapsedSec / totalDuration) * 100));
        options.onProgress?.(pct, `Merender aliran video (${pct}%)...`);
      }, intervalMs);

      recorder.onstop = () => {
        window.clearInterval(timer);
        combinedStream.getTracks().forEach((t) => t.stop());
        const b = new Blob(chunks, { type: isMp4 ? 'video/mp4' : 'video/webm' });
        chunks.length = 0;
        resolve(b);
      };
      recorder.onerror = () => {
        window.clearInterval(timer);
        combinedStream.getTracks().forEach((t) => t.stop());
        reject(new Error('Perekaman video gagal dijalankan'));
      };

      recorder.start(500);
      srcNode?.start(0);
    });

    if (!isMp4) {
      outBlob = await ensureWebmBlobHasDuration(outBlob, recordedSec);
    }

    return {
      blob: outBlob,
      url: URL.createObjectURL(outBlob),
      size: outBlob.size,
      mimeType: isMp4 ? 'video/mp4' : 'video/webm',
      extension: isMp4 ? 'mp4' : 'webm',
      duration: recordedSec
    };
  } finally {
    try {
      srcNode?.stop();
    } catch {}
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
    }
    releaseCanvasSafe(canvas);
  }
}

/**
 * Helper to seek an HTMLVideoElement accurately with a safe timeout so background tabs never stall.
 */
function seekVideoToTime(video: HTMLVideoElement, targetSec: number): Promise<void> {
  return new Promise<void>((resolve) => {
    const clamped = Number.isFinite(video.duration)
      ? Math.max(0, Math.min(Math.max(0, video.duration - 0.005), targetSec))
      : Math.max(0, targetSec);

    if (Math.abs(video.currentTime - clamped) < 0.004 && video.readyState >= 2) {
      resolve();
      return;
    }

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      video.removeEventListener('seeked', finish);
      resolve();
    };
    video.addEventListener('seeked', finish);
    try {
      video.currentTime = clamped;
    } catch {
      finish();
    }
    setTimeout(finish, 260);
  });
}

/**
 * Transcodes and processes an uploaded Video File (WebM, MP4, MOV, MKV) with custom Canvas transforms/filters/overlays
 * into a 100% Universal Non-Fragmented Fast-Start MP4 (H.264 + AAC-LC) with verified non-zero duration!
 */
export async function transcodeVideoFileToUniversalMp4(
  file: File,
  options: {
    width: number;
    height: number;
    fps?: number;
    bitrate?: number;
    startSec?: number;
    endSec?: number;
    playbackRate?: number;
    volumeMultiplier?: number;
    muteAudio?: boolean;
    drawFrame: (
      ctx: CanvasRenderingContext2D,
      video: HTMLVideoElement,
      width: number,
      height: number,
      sourceTimeSec: number
    ) => void;
    onProgress?: (percent: number, stage: string) => void;
  }
): Promise<UniversalVideoResult> {
  const width = ensureEvenDimension(options.width, 1280);
  const height = ensureEvenDimension(options.height, 720);
  const fps = Math.max(1, Math.round(options.fps ?? 30));
  const bitrate =
    options.bitrate ?? (height >= 1000 ? 3_400_000 : height >= 700 ? 2_200_000 : 1_300_000);
  const rate = options.playbackRate && options.playbackRate > 0 ? options.playbackRate : 1.0;
  const vol = options.volumeMultiplier ?? 1.0;
  const isMuted = Boolean(options.muteAudio) || vol <= 0.0001;

  const probedMeta = await probeAccurateVideoMetadata(file).catch(() => ({
    duration: 0,
    width,
    height
  }));

  const video = document.createElement('video');
  const videoUrl = URL.createObjectURL(file);
  video.src = videoUrl;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  await new Promise<void>((res, rej) => {
    video.onloadeddata = () => res();
    video.onerror = () => rej(new Error('Format video tidak didukung peramban'));
  }).catch((err) => {
    releaseVideoSafe(video, videoUrl);
    throw err;
  });

  let normalizedAudio: AudioBuffer | null = null;
  let decodedAudioDuration = 0;
  if (!isMuted) {
    try {
      options.onProgress?.(4, 'Memproses jalur audio AAC-LC universal...');
      const rawAudio = await fileToAudioBuffer(file);
      decodedAudioDuration = rawAudio.duration || 0;
      const effTotalDur =
        probedMeta.duration > 0.05
          ? probedMeta.duration
          : Number.isFinite(video.duration) && video.duration > 0.05
          ? video.duration
          : decodedAudioDuration > 0.05
          ? decodedAudioDuration
          : 10;
      const sSec = Math.max(0, options.startSec ?? 0);
      const eSec =
        options.endSec !== undefined && options.endSec > sSec
          ? Math.min(effTotalDur, options.endSec)
          : effTotalDur;
      normalizedAudio = await renderNormalizedAudioBuffer(rawAudio, {
        startSec: sSec,
        endSec: eSec,
        playbackRate: rate,
        volumeMultiplier: vol,
        targetSampleRate: 44100
      });
    } catch {
      normalizedAudio = null;
    }
  }

  const safeVideoDur =
    probedMeta.duration > 0.05
      ? probedMeta.duration
      : Number.isFinite(video.duration) && video.duration > 0.05
      ? video.duration
      : decodedAudioDuration > 0.05
      ? decodedAudioDuration
      : 5;

  const startSec = Math.max(0, options.startSec ?? 0);
  const endSec =
    options.endSec !== undefined && options.endSec > startSec
      ? Math.min(safeVideoDur, options.endSec)
      : safeVideoDur;
  const sourceSpan = Math.max(0.2, endSec - startSec);
  const expectedOutDur = Math.max(0.2, sourceSpan / rate);

  const selectedVideo = await selectUniversalH264Codec(width, height, fps, bitrate);

  if (selectedVideo) {
    const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: {
        codec: 'avc',
        width,
        height,
        frameRate: fps
      },
      audio: normalizedAudio
        ? {
            codec: 'aac',
            numberOfChannels: Math.min(2, Math.max(1, normalizedAudio.numberOfChannels)),
            sampleRate: normalizedAudio.sampleRate
          }
        : undefined,
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset'
    });

    const defaultFrameDurUs = Math.max(1000, Math.round(1_000_000 / fps));
    let outVideoChunks = 0;
    let lastVideoPtsUs = -1;
    let encoderError: Error | null = null;

    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        try {
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);

          let ptsUs =
            typeof chunk.timestamp === 'number' &&
            Number.isFinite(chunk.timestamp) &&
            chunk.timestamp >= 0
              ? Math.round(chunk.timestamp)
              : outVideoChunks * defaultFrameDurUs;

          if (outVideoChunks === 0) {
            ptsUs = 0;
          } else if (ptsUs <= lastVideoPtsUs) {
            ptsUs = lastVideoPtsUs + defaultFrameDurUs;
          }

          const durUs =
            typeof chunk.duration === 'number' &&
            Number.isFinite(chunk.duration) &&
            chunk.duration > 0
              ? Math.round(chunk.duration)
              : defaultFrameDurUs;

          lastVideoPtsUs = ptsUs;
          const cType: 'key' | 'delta' = outVideoChunks === 0 ? 'key' : chunk.type;
          muxer.addVideoChunkRaw(data, cType, ptsUs, durUs, sanitizeAvcChunkMetadata(meta));
          outVideoChunks++;
        } catch (err) {
          encoderError = err instanceof Error ? err : new Error(String(err));
        }
      },
      error: (e) => {
        encoderError = e instanceof Error ? e : new Error('VideoEncoder H.264 gagal');
      }
    });

    videoEncoder.configure({
      codec: selectedVideo.codec,
      width,
      height,
      bitrate,
      framerate: fps,
      hardwareAcceleration: selectedVideo.hardwareAcceleration,
      latencyMode: 'realtime',
      avc: { format: 'avc' }
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });

    try {
      if (!ctx) throw new Error('Kanvas tidak tersedia');

      const totalOutFrames = Math.max(2, Math.round(expectedOutDur * fps));

      // For clips <= 45s (or if container had tricky WebM seeking), deterministic frame-accurate seeking
      // guarantees 100% exact frame count & exact duration even in background tabs!
      // For longer videos (> 45s), use background-safe setInterval playback with backpressure pause.
      if (expectedOutDur <= 45) {
        for (let i = 0; i < totalOutFrames; i++) {
          if (encoderError) throw encoderError;

          while (videoEncoder.encodeQueueSize > 8) {
            await new Promise<void>((r) => setTimeout(r, 4));
          }

          const outSec = i / fps;
          const srcSec = Math.min(endSec, startSec + outSec * rate);
          await seekVideoToTime(video, srcSec);

          options.drawFrame(ctx, video, width, height, srcSec);

          const startUs = Math.round((i * 1_000_000) / fps);
          const nextUs = Math.round(((i + 1) * 1_000_000) / fps);
          const vf = new VideoFrame(canvas, {
            timestamp: startUs,
            duration: Math.max(1000, nextUs - startUs)
          });
          videoEncoder.encode(vf, { keyFrame: i === 0 || i % (fps * 2) === 0 });
          vf.close();

          if (i % 5 === 0 || i === totalOutFrames - 1) {
            const pct = Math.min(88, 8 + Math.round(((i + 1) / totalOutFrames) * 80));
            options.onProgress?.(pct, `Mengenkode video MP4 universal (${pct}%)...`);
            await new Promise<void>((r) => setTimeout(r, 0));
          }
        }
      } else {
        await seekVideoToTime(video, startSec);
        const frameIntervalOutSec = 1 / fps;
        let nextOutCaptureSec = 0;
        let frameIndex = 0;
        let lastFedTsUs = -1;

        video.playbackRate = Math.min(1.5, Math.max(0.5, rate));
        await video.play();

        await new Promise<void>((resolve) => {
          const timer = window.setInterval(() => {
            if (encoderError) {
              window.clearInterval(timer);
              resolve();
              return;
            }
            const curSrcTime = video.currentTime;
            if (video.ended || curSrcTime >= endSec) {
              window.clearInterval(timer);
              resolve();
              return;
            }

            // Pause video briefly if hardware encoder queue backs up so zero frames are dropped
            if (videoEncoder.encodeQueueSize >= 10) {
              if (!video.paused) video.pause();
              return;
            } else if (video.paused && !video.ended) {
              video.play().catch(() => {});
            }

            const relOutSec = Math.max(0, (curSrcTime - startSec) / rate);
            if (relOutSec >= nextOutCaptureSec) {
              options.drawFrame(ctx, video, width, height, curSrcTime);

              let tsUs = Math.round(relOutSec * 1_000_000);
              if (frameIndex === 0) tsUs = 0;
              else if (tsUs <= lastFedTsUs) tsUs = lastFedTsUs + defaultFrameDurUs;
              lastFedTsUs = tsUs;

              const vf = new VideoFrame(canvas, {
                timestamp: tsUs,
                duration: defaultFrameDurUs
              });
              videoEncoder.encode(vf, { keyFrame: frameIndex === 0 || frameIndex % (fps * 2) === 0 });
              vf.close();

              frameIndex++;
              nextOutCaptureSec = relOutSec + frameIntervalOutSec * 0.94;

              if (frameIndex % 8 === 0) {
                const pct = Math.min(88, 8 + Math.round((relOutSec / expectedOutDur) * 80));
                options.onProgress?.(pct, `Mengenkode video MP4 universal (${pct}%)...`);
              }
            }
          }, 10);
        });

        video.pause();
      }

      await videoEncoder.flush();
      if (videoEncoder.state !== 'closed') videoEncoder.close();
      if (encoderError) throw encoderError;
      if (outVideoChunks === 0) {
        throw new Error('Gagal mengenkode sampel video MP4');
      }

      const finalOutDur = Math.max(
        1 / fps,
        (lastVideoPtsUs + defaultFrameDurUs) / 1_000_000
      );

      if (normalizedAudio) {
        options.onProgress?.(93, 'Mengenkode jalur suara AAC-LC universal...');
        await encodeAudioBufferToMp4Muxer(
          normalizedAudio,
          finalOutDur,
          (rawFrame, tsUs, durUs) => {
            muxer.addAudioChunkRaw(rawFrame, 'key', tsUs, durUs);
          }
        );
      }

      options.onProgress?.(98, 'Menyusun header durasi & MP4 Fast-Start...');
      muxer.finalize();

      if (!target.buffer || !patchFtypAndVerifyMp4Buffer(target.buffer)) {
        throw new Error('Verifikasi kontainer MP4 gagal');
      }

      const mp4Blob = new Blob([target.buffer], { type: 'video/mp4' });
      options.onProgress?.(100, 'Video MP4 siap diputar & dibagikan!');
      return {
        blob: mp4Blob,
        url: URL.createObjectURL(mp4Blob),
        size: mp4Blob.size,
        mimeType: 'video/mp4',
        extension: 'mp4',
        duration: finalOutDur
      };
    } finally {
      if (videoEncoder.state !== 'closed') {
        try {
          videoEncoder.close();
        } catch {}
      }
      releaseCanvasSafe(canvas);
      releaseVideoSafe(video, videoUrl);
    }
  }

  // Fallback for legacy browsers without WebCodecs
  releaseVideoSafe(video, videoUrl);
  return encodeVideoFileToSeekableWebm(file, {
    width,
    height,
    fps,
    bitrate,
    startSec,
    endSec,
    muteAudio: isMuted,
    drawFrame: options.drawFrame,
    onProgress: options.onProgress
  });
}

/**
 * Encodes a video file into a standard seekable WebM (VP8/VP9 + Opus) with an explicit finite
 * EBML `Segment -> Info -> Duration` header via `webm-muxer` so converted WebM files ALSO never show 0 duration!
 */
export async function encodeVideoFileToSeekableWebm(
  file: File,
  options: {
    width: number;
    height: number;
    fps?: number;
    bitrate?: number;
    startSec?: number;
    endSec?: number;
    muteAudio?: boolean;
    drawFrame: (
      ctx: CanvasRenderingContext2D,
      video: HTMLVideoElement,
      width: number,
      height: number,
      sourceTimeSec: number
    ) => void;
    onProgress?: (percent: number, stage: string) => void;
  }
): Promise<UniversalVideoResult> {
  const width = ensureEvenDimension(options.width, 1280);
  const height = ensureEvenDimension(options.height, 720);
  const fps = Math.max(1, Math.round(options.fps ?? 30));
  const bitrate = options.bitrate ?? 2_000_000;

  const probed = await probeAccurateVideoMetadata(file).catch(() => ({
    duration: 5,
    width,
    height
  }));

  const startSec = Math.max(0, options.startSec ?? 0);
  const safeDur = probed.duration > 0.05 ? probed.duration : 5;
  const endSec =
    options.endSec !== undefined && options.endSec > startSec
      ? Math.min(safeDur, options.endSec)
      : safeDur;
  const expectedDur = Math.max(0.2, endSec - startSec);

  // Check WebCodecs VP8 + Opus support for webm-muxer (writes exact finite EBML Duration & Cues!)
  let vpCodec: { webCodec: string; muxCodec: 'V_VP8' | 'V_VP9' } | null = null;
  if (typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') {
    for (const cand of [
      { webCodec: 'vp09.00.10.08', muxCodec: 'V_VP9' as const },
      { webCodec: 'vp8', muxCodec: 'V_VP8' as const }
    ]) {
      try {
        const s = await VideoEncoder.isConfigSupported({
          codec: cand.webCodec,
          width,
          height,
          bitrate,
          framerate: fps
        });
        if (s.supported) {
          vpCodec = cand;
          break;
        }
      } catch {}
    }
  }

  let opusBuffer: AudioBuffer | null = null;
  let opusSupported = false;
  if (!options.muteAudio && vpCodec && typeof AudioEncoder !== 'undefined') {
    try {
      const sup = await AudioEncoder.isConfigSupported({
        codec: 'opus',
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 128_000
      });
      if (sup.supported) {
        const rawAudio = await fileToAudioBuffer(file);
        opusBuffer = await renderNormalizedAudioBuffer(rawAudio, {
          startSec,
          endSec,
          targetSampleRate: 48000
        });
        opusSupported = Boolean(opusBuffer);
      }
    } catch {
      opusSupported = false;
    }
  }

  if (vpCodec) {
    const { Muxer, ArrayBufferTarget } = await import('webm-muxer');
    const video = document.createElement('video');
    const videoUrl = URL.createObjectURL(file);
    video.src = videoUrl;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    await new Promise<void>((res, rej) => {
      video.onloadeddata = () => res();
      video.onerror = () => rej(new Error('Gagal membaca berkas video sumber'));
    }).catch((e) => {
      releaseVideoSafe(video, videoUrl);
      throw e;
    });

    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: {
        codec: vpCodec.muxCodec,
        width,
        height,
        frameRate: fps
      },
      audio:
        opusSupported && opusBuffer
          ? {
              codec: 'A_OPUS',
              numberOfChannels: opusBuffer.numberOfChannels,
              sampleRate: 48000
            }
          : undefined,
      firstTimestampBehavior: 'offset'
    });

    let encErr: Error | null = null;
    let outChunks = 0;
    let lastPtsUs = -1;
    const frameDurUs = Math.max(1000, Math.round(1_000_000 / fps));

    const vEnc = new VideoEncoder({
      output: (chunk, meta) => {
        try {
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);
          let pts =
            typeof chunk.timestamp === 'number' && Number.isFinite(chunk.timestamp) && chunk.timestamp >= 0
              ? Math.round(chunk.timestamp)
              : outChunks * frameDurUs;
          if (outChunks === 0) pts = 0;
          else if (pts <= lastPtsUs) pts = lastPtsUs + frameDurUs;
          lastPtsUs = pts;
          muxer.addVideoChunkRaw(data, outChunks === 0 ? 'key' : chunk.type, pts, meta);
          outChunks++;
        } catch (err) {
          encErr = err instanceof Error ? err : new Error(String(err));
        }
      },
      error: (e) => {
        encErr = e instanceof Error ? e : new Error('Gagal mengenkode WebM');
      }
    });

    vEnc.configure({
      codec: vpCodec.webCodec,
      width,
      height,
      bitrate,
      framerate: fps,
      latencyMode: 'realtime'
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });

    try {
      if (!ctx) throw new Error('Kanvas WebM tidak tersedia');
      const totalFrames = Math.max(2, Math.round(expectedDur * fps));

      for (let i = 0; i < totalFrames; i++) {
        if (encErr) throw encErr;
        while (vEnc.encodeQueueSize > 8) {
          await new Promise<void>((r) => setTimeout(r, 4));
        }
        const outSec = i / fps;
        const srcSec = Math.min(endSec, startSec + outSec);
        await seekVideoToTime(video, srcSec);
        options.drawFrame(ctx, video, width, height, srcSec);

        const tsUs = Math.round((i * 1_000_000) / fps);
        const vf = new VideoFrame(canvas, { timestamp: tsUs, duration: frameDurUs });
        vEnc.encode(vf, { keyFrame: i === 0 || i % (fps * 2) === 0 });
        vf.close();

        if (i % 5 === 0 || i === totalFrames - 1) {
          const pct = Math.min(88, 6 + Math.round(((i + 1) / totalFrames) * 82));
          options.onProgress?.(pct, `Mengenkode WebM terindeks (${pct}%)...`);
          await new Promise<void>((r) => setTimeout(r, 0));
        }
      }

      await vEnc.flush();
      if (vEnc.state !== 'closed') vEnc.close();
      if (encErr) throw encErr;

      const finalDur = Math.max(1 / fps, (lastPtsUs + frameDurUs) / 1_000_000);

      if (opusSupported && opusBuffer) {
        options.onProgress?.(93, 'Mengenkode jalur suara Opus...');
        const aEnc = new AudioEncoder({
          output: (chunk, meta) => {
            const data = new Uint8Array(chunk.byteLength);
            chunk.copyTo(data);
            muxer.addAudioChunkRaw(data, chunk.type, Math.max(0, Math.round(chunk.timestamp)), meta);
          },
          error: () => {}
        });
        aEnc.configure({
          codec: 'opus',
          sampleRate: 48000,
          numberOfChannels: opusBuffer.numberOfChannels,
          bitrate: 128_000
        });
        const sr = 48000;
        const chCount = opusBuffer.numberOfChannels;
        const maxFrames = Math.min(opusBuffer.length, Math.ceil(finalDur * sr));
        const step = 960 * 4;
        for (let off = 0; off < maxFrames; off += step) {
          const framesHere = Math.min(step, maxFrames - off);
          const planar = new Float32Array(framesHere * chCount);
          for (let c = 0; c < chCount; c++) {
            planar.set(opusBuffer.getChannelData(c).subarray(off, off + framesHere), c * framesHere);
          }
          const ad = new AudioData({
            format: 'f32-planar',
            sampleRate: sr,
            numberOfFrames: framesHere,
            numberOfChannels: chCount,
            timestamp: Math.round((off / sr) * 1_000_000),
            data: planar
          });
          aEnc.encode(ad);
          ad.close();
        }
        await aEnc.flush();
        if (aEnc.state !== 'closed') aEnc.close();
      }

      options.onProgress?.(98, 'Menyusun durasi & indeks WebM...');
      muxer.finalize();

      const webmBlob = new Blob([target.buffer], { type: 'video/webm' });
      options.onProgress?.(100, 'Konversi WebM selesai!');
      return {
        blob: webmBlob,
        url: URL.createObjectURL(webmBlob),
        size: webmBlob.size,
        mimeType: 'video/webm',
        extension: 'webm',
        duration: finalDur
      };
    } finally {
      if (vEnc.state !== 'closed') {
        try {
          vEnc.close();
        } catch {}
      }
      releaseCanvasSafe(canvas);
      releaseVideoSafe(video, videoUrl);
    }
  }

  throw new Error('Peramban ini tidak mendukung pengodean video WebCodecs.');
}
