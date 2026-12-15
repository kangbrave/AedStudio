import { fileToAudioBuffer, audioBufferToWav } from './audioProcessor';

export type StudioFxPresetId =
  | 'karaoke-minus-one'
  | 'slowed-reverb'
  | 'spatial-8d'
  | 'nightcore-spedup'
  | 'vocal-focus'
  | 'lofi-vintage';

export interface StudioFxOptions {
  preset: StudioFxPresetId;
  intensity: number; // 0..100
  speedRate: number; // 0.72..1.35
  reverbMix: number; // 0..75 (%)
  bassBoostDb: number; // -6..+9 dB
  outputFormat: 'mp3' | 'wav';
  mp3Bitrate: 128 | 192 | 320;
}

export interface StudioFxPresetMeta {
  id: StudioFxPresetId;
  label: string;
  subtitle: string;
  defaultSpeed: number;
  defaultReverb: number;
  defaultIntensity: number;
  defaultBassDb: number;
}

export const STUDIO_FX_PRESETS: StudioFxPresetMeta[] = [
  {
    id: 'karaoke-minus-one',
    label: 'Karaoke Minus-One (Reduksi Vokal)',
    subtitle: 'Reduksi vokal tengah lagu stereo sambil menjaga bass & ketukan tetap utuh',
    defaultSpeed: 1.0,
    defaultReverb: 18,
    defaultIntensity: 88,
    defaultBassDb: 2,
  },
  {
    id: 'slowed-reverb',
    label: 'Slowed + Concert Reverb',
    subtitle: 'Tempo melambat hangat ala piringan hitam dengan gema aula konser megah',
    defaultSpeed: 0.85,
    defaultReverb: 42,
    defaultIntensity: 75,
    defaultBassDb: 3,
  },
  {
    id: 'spatial-8d',
    label: '8D Spatial Surround 360°',
    subtitle: 'Efek suara berputar mengelilingi kepala secara halus (gunakan earphone/headset)',
    defaultSpeed: 1.0,
    defaultReverb: 32,
    defaultIntensity: 85,
    defaultBassDb: 2,
  },
  {
    id: 'nightcore-spedup',
    label: 'Nightcore / Sped-Up Viral',
    subtitle: 'Tempo & nada naik enerjik khas remix pendek populer dengan bass padat',
    defaultSpeed: 1.22,
    defaultReverb: 12,
    defaultIntensity: 70,
    defaultBassDb: 3,
  },
  {
    id: 'vocal-focus',
    label: 'Fokus & Perjelas Vokal Tengah',
    subtitle: 'Tonjolkan frekuensi vokal/suara bicara di tengah & kurangi instrumen samping',
    defaultSpeed: 1.0,
    defaultReverb: 8,
    defaultIntensity: 80,
    defaultBassDb: -2,
  },
  {
    id: 'lofi-vintage',
    label: 'Lo-Fi Radio & Piringan Hitam',
    subtitle: 'Filter frekuensi hangat redup dengan sentuhan piringan hitam analog yang tenang',
    defaultSpeed: 0.94,
    defaultReverb: 26,
    defaultIntensity: 72,
    defaultBassDb: 2,
  },
];

function createConcertHallImpulse(
  ctx: BaseAudioContext,
  durationSec: number = 1.9,
  decay: number = 2.9
): AudioBuffer {
  const sr = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sr * durationSec));
  const impulse = ctx.createBuffer(2, length, sr);
  const left = impulse.getChannelData(0);
  const right = impulse.getChannelData(1);

  let seed = 0x6d2b79f5;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < length; i++) {
    const t = i / length;
    const env = Math.pow(1 - t, decay);
    lpL += 0.28 * (nextRand() - lpL);
    lpR += 0.28 * (nextRand() - lpR);
    left[i] = lpL * env;
    right[i] = lpR * env;
  }
  return impulse;
}

export function extractWaveformPeaks(buffer: AudioBuffer, bars: number = 64): number[] {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const step = Math.max(1, Math.floor(ch0.length / bars));
  const stride = Math.max(24, Math.floor(step / 48));
  const peaks: number[] = [];

  for (let i = 0; i < bars; i++) {
    let sum = 0;
    let count = 0;
    const start = i * step;
    const end = Math.min(ch0.length, start + step);
    for (let j = start; j < end; j += stride) {
      sum += (Math.abs(ch0[j]) + Math.abs(ch1[j])) * 0.5;
      count++;
    }
    const avg = count > 0 ? sum / count : 0.05;
    peaks.push(Math.min(1, Math.max(0.12, avg * 2.7)));
  }
  return peaks;
}

/**
 * Low-RAM Studio FX Processor:
 * - Mutates decoded stereo AudioBuffer in-place instead of allocating an intermediate preBuf (~45 MB saved).
 * - Caps OfflineAudioContext sampleRate at 44.1 kHz to bound FFT convolution memory.
 */
export async function processAudioStudioFx(
  file: File,
  options: StudioFxOptions,
  onProgress?: (percent: number, stage: string) => void
): Promise<{
  blob: Blob;
  url: string;
  size: number;
  duration: number;
  peaks: number[];
}> {
  onProgress?.(6, 'Membaca & mendekode gelombang audio...');
  let workBuf = await fileToAudioBuffer(file);
  const sr = workBuf.sampleRate;
  const srcLen = workBuf.length;

  // Ensure stereo buffer only if original was mono; otherwise reuse workBuf in-place (zero extra RAM!)
  if (workBuf.numberOfChannels < 2) {
    const stereo = new AudioBuffer({ numberOfChannels: 2, length: srcLen, sampleRate: sr });
    const mono = workBuf.getChannelData(0);
    stereo.getChannelData(0).set(mono);
    stereo.getChannelData(1).set(mono);
    workBuf = stereo;
  }

  const chL = workBuf.getChannelData(0);
  const chR = workBuf.getChannelData(1);

  onProgress?.(18, 'Memproses pemisahan fase stereo & karakter frekuensi...');
  await new Promise<void>((r) => setTimeout(r, 0));

  const strength = Math.max(0, Math.min(1, options.intensity / 100));

  if (options.preset === 'karaoke-minus-one') {
    const alpha = 1 - Math.exp((-2 * Math.PI * 145) / sr);
    let lp1 = 0;
    let lp2 = 0;

    for (let i = 0; i < srcLen; i++) {
      const l = chL[i];
      const r = chR[i];
      const mid = (l + r) * 0.5;
      const side = (l - r) * 0.5;

      lp1 += alpha * (mid - lp1);
      lp2 += alpha * (lp1 - lp2);
      const preservedLowBass = lp2 * 1.15;

      const residualMid = mid * (1 - strength * 0.94);
      chL[i] = preservedLowBass + residualMid + side * 1.18;
      chR[i] = preservedLowBass + residualMid - side * 1.18;
    }
  } else if (options.preset === 'vocal-focus') {
    const hpAlpha = 1 - Math.exp((-2 * Math.PI * 125) / sr);
    let lowState = 0;
    const sideGain = Math.max(0.08, 1 - strength * 0.88);

    for (let i = 0; i < srcLen; i++) {
      const l = chL[i];
      const r = chR[i];
      const mid = (l + r) * 0.5;
      const side = (l - r) * 0.5;

      lowState += hpAlpha * (mid - lowState);
      const cleanVocalMid = (mid - lowState * 0.75) * (1 + strength * 0.42);

      chL[i] = cleanVocalMid + side * sideGain;
      chR[i] = cleanVocalMid - side * sideGain;
    }
  } else if (options.preset === 'spatial-8d') {
    // Tiny 64-sample ring buffer (< 512 bytes!) allows in-place Haas ITD binaural delay without copying 40MB channels
    const rotHz = 0.08 + strength * 0.14;
    const maxDelaySamples = Math.min(63, Math.max(1, Math.floor(0.00065 * sr)));
    const ringSize = 64;
    const ringMask = ringSize - 1;
    const histL = new Float32Array(ringSize);
    const histR = new Float32Array(ringSize);

    for (let i = 0; i < srcLen; i++) {
      const curL = chL[i];
      const curR = chR[i];
      const wIdx = i & ringMask;
      histL[wIdx] = curL;
      histR[wIdx] = curR;

      const t = i / sr;
      const angle = 2 * Math.PI * rotHz * t;
      const pan = Math.sin(angle) * (0.45 + strength * 0.52);
      const depth = 0.84 + 0.16 * Math.cos(angle);

      const itdOffset = Math.round(Math.abs(pan) * maxDelaySamples);
      const delayedL = pan > 0 ? histL[(i - itdOffset) & ringMask] : curL;
      const delayedR = pan < 0 ? histR[(i - itdOffset) & ringMask] : curR;

      const monoMix = (delayedL + delayedR) * 0.5;
      const panAngle = ((pan + 1) * Math.PI) / 4;
      const gainL = Math.cos(panAngle) * depth;
      const gainR = Math.sin(panAngle) * depth;

      chL[i] = monoMix * gainL * 1.25 + curL * 0.22;
      chR[i] = monoMix * gainR * 1.25 + curR * 0.22;
    }
  } else if (options.preset === 'lofi-vintage') {
    let seed = 0x13579bdf;
    for (let i = 0; i < srcLen; i++) {
      let dust = 0;
      if ((i & 3) === 0) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const r = (seed / 0xffffffff) * 2 - 1;
        if (r > 0.9965) dust = (r - 0.9965) * 2.4 * strength;
      }
      chL[i] += dust;
      chR[i] += dust * 0.85;
    }
  }

  onProgress?.(36, 'Merender akustik ruang, equalizer & kecepatan...');
  const rate = Math.max(0.65, Math.min(1.5, options.speedRate || 1.0));
  const outSr = Math.min(sr, 44100);
  const scaledSrcDur = workBuf.duration / rate;
  const tailSec = options.reverbMix > 5 ? 1.4 : 0.08;
  const outSamples = Math.max(1, Math.ceil((scaledSrcDur + tailSec) * outSr));

  const offline = new OfflineAudioContext(2, outSamples, outSr);
  const source = offline.createBufferSource();
  source.buffer = workBuf;
  source.playbackRate.value = rate;

  const bassEq = offline.createBiquadFilter();
  bassEq.type = 'lowshelf';
  bassEq.frequency.value = 115;
  bassEq.gain.value = options.bassBoostDb;

  const toneFilter = offline.createBiquadFilter();
  if (options.preset === 'lofi-vintage') {
    toneFilter.type = 'lowpass';
    toneFilter.frequency.value = Math.max(1400, 4600 - strength * 2400);
    toneFilter.Q.value = 0.85;
  } else if (options.preset === 'vocal-focus') {
    toneFilter.type = 'peaking';
    toneFilter.frequency.value = 3100;
    toneFilter.Q.value = 1.1;
    toneFilter.gain.value = 3.8 * strength;
  } else {
    toneFilter.type = 'highshelf';
    toneFilter.frequency.value = 6500;
    toneFilter.gain.value = options.preset === 'slowed-reverb' ? -1.5 : 1.0;
  }

  const dryGain = offline.createGain();
  const wetGain = offline.createGain();
  const wetRatio = Math.max(0, Math.min(0.75, options.reverbMix / 100));
  dryGain.gain.value = 1 - wetRatio * 0.38;
  wetGain.gain.value = wetRatio * 1.15;

  const masterComp = offline.createDynamicsCompressor();
  masterComp.threshold.value = -6;
  masterComp.knee.value = 12;
  masterComp.ratio.value = 3.5;
  masterComp.attack.value = 0.008;
  masterComp.release.value = 0.18;

  source.connect(bassEq);
  bassEq.connect(toneFilter);
  toneFilter.connect(dryGain);
  dryGain.connect(masterComp);

  if (wetRatio > 0.01) {
    const convolver = offline.createConvolver();
    convolver.buffer = createConcertHallImpulse(
      offline,
      options.preset === 'slowed-reverb' ? 2.2 : 1.7,
      options.preset === 'slowed-reverb' ? 2.5 : 3.0
    );
    toneFilter.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(masterComp);
  }

  masterComp.connect(offline.destination);
  source.start(0);

  const renderedBuffer = await offline.startRendering();
  // Drop reference to input buffer before encoding so GC can reclaim ~35-50 MB immediately
  workBuf = null as unknown as AudioBuffer;

  for (let ch = 0; ch < renderedBuffer.numberOfChannels; ch++) {
    const data = renderedBuffer.getChannelData(ch);
    let maxPeak = 0.01;
    for (let i = 0; i < data.length; i++) {
      const a = Math.abs(data[i]);
      if (a > maxPeak) maxPeak = a;
    }
    if (maxPeak > 0.96) {
      const scale = 0.95 / maxPeak;
      for (let i = 0; i < data.length; i++) {
        data[i] *= scale;
      }
    }
  }

  const peaks = extractWaveformPeaks(renderedBuffer, 64);

  if (options.outputFormat === 'wav') {
    onProgress?.(88, 'Menyimpan berkas Master WAV Lossless...');
    const wavBlob = audioBufferToWav(renderedBuffer);
    const url = URL.createObjectURL(wavBlob);
    onProgress?.(100, 'Selesai!');
    return {
      blob: wavBlob,
      url,
      size: wavBlob.size,
      duration: renderedBuffer.duration,
      peaks,
    };
  }

  const { encodeAudioBufferToMp3 } = await import('./mp3Encoder');
  const mp3Res = await encodeAudioBufferToMp3(renderedBuffer, {
    kbps: options.mp3Bitrate,
    onProgress: (p) => {
      const overall = 52 + Math.round(p * 0.48);
      onProgress?.(overall, `Mengenkode MP3 ${options.mp3Bitrate} kbps — ${p}%`);
    },
  });

  onProgress?.(100, 'Audio MP3 siap diputar & diunduh!');
  return {
    blob: mp3Res.blob,
    url: mp3Res.url,
    size: mp3Res.size,
    duration: renderedBuffer.duration,
    peaks,
  };
}
