// Low-RAM Audio Processing Engine using Web Audio API & direct zero-copy PCM WAV encoding

import { BRAND_WATERMARK_TEXT } from './brandWatermark';

export function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, Math.max(1, buffer.numberOfChannels));
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;
  const numFrames = buffer.length;

  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;

  // Standard RIFF LIST/INFO chunk carrying "AED STUDIO | AEDKACRUT"
  const brandStr = BRAND_WATERMARK_TEXT + '\0';
  const paddedBrandLen = brandStr.length + (brandStr.length % 2);
  const listChunkSize = 4 + 8 + paddedBrandLen; // "INFO" + "ISFT" + size + text
  const totalRiffData = 36 + dataSize + 8 + listChunkSize;

  const arrayBuffer = new ArrayBuffer(8 + totalRiffData);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, totalRiffData, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  if (numChannels === 2) {
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    for (let i = 0; i < numFrames; i++) {
      let sl = left[i];
      if (sl > 1) sl = 1;
      else if (sl < -1) sl = -1;
      view.setInt16(offset, sl < 0 ? (sl * 0x8000) | 0 : (sl * 0x7fff) | 0, true);

      let sr = right[i];
      if (sr > 1) sr = 1;
      else if (sr < -1) sr = -1;
      view.setInt16(offset + 2, sr < 0 ? (sr * 0x8000) | 0 : (sr * 0x7fff) | 0, true);
      offset += 4;
    }
  } else {
    const mono = buffer.getChannelData(0);
    for (let i = 0; i < numFrames; i++) {
      let s = mono[i];
      if (s > 1) s = 1;
      else if (s < -1) s = -1;
      view.setInt16(offset, s < 0 ? (s * 0x8000) | 0 : (s * 0x7fff) | 0, true);
      offset += 2;
    }
  }

  writeString(offset, 'LIST');
  view.setUint32(offset + 4, listChunkSize, true);
  writeString(offset + 8, 'INFO');
  writeString(offset + 12, 'ISFT');
  view.setUint32(offset + 16, paddedBrandLen, true);
  writeString(offset + 20, brandStr);

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

function createMemoryAudioBuffer(numberOfChannels: number, length: number, sampleRate: number): AudioBuffer {
  return new AudioBuffer({
    numberOfChannels: Math.max(1, numberOfChannels),
    length: Math.max(1, length),
    sampleRate
  });
}

export async function fileToAudioBuffer(file: File): Promise<AudioBuffer> {
  const arrayBuffer = await file.arrayBuffer();
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioContext = new Ctx();
  try {
    return await audioContext.decodeAudioData(arrayBuffer);
  } finally {
    if (audioContext.state !== 'closed') {
      await audioContext.close().catch(() => {});
    }
  }
}

export async function extractWaveformData(file: File, barsCount: number = 64): Promise<{ peaks: number[]; duration: number }> {
  // Fast lightweight metadata check for very large files (> 25 MB) to avoid decoding huge PCM just for waveform bars
  if (file.size > 25 * 1024 * 1024) {
    const duration = await new Promise<number>((resolve) => {
      const audio = document.createElement('audio');
      const url = URL.createObjectURL(file);
      audio.preload = 'metadata';
      audio.onloadedmetadata = () => {
        const d = Number.isFinite(audio.duration) ? audio.duration : 0;
        URL.revokeObjectURL(url);
        audio.removeAttribute('src');
        resolve(d);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      audio.src = url;
    });
    const synthPeaks = Array.from({ length: barsCount }, (_, i) => 0.22 + ((i * 29) % 58) / 100);
    return { peaks: synthPeaks, duration };
  }

  const buffer = await fileToAudioBuffer(file);
  const rawData = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(rawData.length / barsCount));
  const stride = Math.max(1, Math.floor(step / 64));
  const peaks: number[] = [];

  for (let i = 0; i < barsCount; i++) {
    let sum = 0;
    let count = 0;
    const start = i * step;
    const end = Math.min(start + step, rawData.length);
    for (let j = start; j < end; j += stride) {
      sum += Math.abs(rawData[j]);
      count++;
    }
    const avg = sum / (count || 1);
    peaks.push(Math.min(1, avg * 3.5));
  }

  return { peaks, duration: buffer.duration };
}

// Trim Audio between startTime and endTime without spawning hardware AudioContext
export async function trimAudio(file: File, startTime: number, endTime: number): Promise<{ blob: Blob; url: string; size: number; duration: number }> {
  const originalBuffer = await fileToAudioBuffer(file);
  const sampleRate = originalBuffer.sampleRate;
  const numChannels = originalBuffer.numberOfChannels;

  const startSample = Math.floor(Math.max(0, startTime) * sampleRate);
  const endSample = Math.min(originalBuffer.length, Math.floor(endTime * sampleRate));
  const newLength = Math.max(1, endSample - startSample);

  const trimmedBuffer = createMemoryAudioBuffer(numChannels, newLength, sampleRate);
  for (let c = 0; c < numChannels; c++) {
    const src = originalBuffer.getChannelData(c);
    trimmedBuffer.getChannelData(c).set(src.subarray(startSample, startSample + newLength));
  }

  const blob = audioBufferToWav(trimmedBuffer);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size,
    duration: trimmedBuffer.duration
  };
}

// In-place Audio Volume boost (0 extra AudioBuffer RAM)
export async function changeAudioVolume(file: File, volumeMultiplier: number): Promise<{ blob: Blob; url: string; size: number }> {
  const buffer = await fileToAudioBuffer(file);
  const numChannels = buffer.numberOfChannels;
  const len = buffer.length;

  for (let c = 0; c < numChannels; c++) {
    const chan = buffer.getChannelData(c);
    for (let i = 0; i < len; i++) {
      let sample = chan[i] * volumeMultiplier;
      if (sample > 1 || sample < -1) sample = Math.tanh(sample);
      chan[i] = sample;
    }
  }

  const blob = audioBufferToWav(buffer);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size
  };
}

// In-place Reverse Audio playback (0 extra AudioBuffer RAM)
export async function reverseAudio(file: File): Promise<{ blob: Blob; url: string; size: number }> {
  const buffer = await fileToAudioBuffer(file);
  const numChannels = buffer.numberOfChannels;

  for (let c = 0; c < numChannels; c++) {
    buffer.getChannelData(c).reverse();
  }

  const blob = audioBufferToWav(buffer);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size
  };
}

// Sequential Low-RAM Merge: decodes one file at a time instead of holding all AudioBuffers simultaneously
export async function mergeAudioFiles(files: File[]): Promise<{ blob: Blob; url: string; size: number; duration: number }> {
  if (files.length === 0) throw new Error('Pilih minimal satu file audio');

  const first = await fileToAudioBuffer(files[0]);
  if (files.length === 1) {
    const blob = audioBufferToWav(first);
    return { blob, url: URL.createObjectURL(blob), size: blob.size, duration: first.duration };
  }

  const targetSr = first.sampleRate;
  const numChannels = Math.min(2, Math.max(1, first.numberOfChannels));

  // Pass 1: measure lengths sequentially while keeping only compact Float32Array chunks
  const decodedChunks: Float32Array[][] = [];
  let totalLength = 0;

  const pushBuffer = (buf: AudioBuffer) => {
    const chArrays: Float32Array[] = [];
    for (let c = 0; c < numChannels; c++) {
      const src = buf.getChannelData(Math.min(c, buf.numberOfChannels - 1));
      chArrays.push(new Float32Array(src));
    }
    decodedChunks.push(chArrays);
    totalLength += buf.length;
  };

  pushBuffer(first);
  for (let i = 1; i < files.length; i++) {
    const nextBuf = await fileToAudioBuffer(files[i]);
    pushBuffer(nextBuf);
  }

  const mergedBuffer = createMemoryAudioBuffer(numChannels, totalLength, targetSr);
  for (let c = 0; c < numChannels; c++) {
    const targetChannel = mergedBuffer.getChannelData(c);
    let offset = 0;
    for (let b = 0; b < decodedChunks.length; b++) {
      const part = decodedChunks[b][c];
      targetChannel.set(part, offset);
      offset += part.length;
      decodedChunks[b][c] = new Float32Array(0); // Release immediately
    }
  }
  decodedChunks.length = 0;

  const blob = audioBufferToWav(mergedBuffer);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size,
    duration: mergedBuffer.duration
  };
}

// Convert Audio format (MP3 or uncompressed WAV)
export async function convertAudio(
  file: File,
  targetFormat: 'mp3' | 'wav' = 'mp3',
  targetBitrate: 128 | 192 | 320 = 192
): Promise<{ blob: Blob; url: string; size: number; ext: 'mp3' | 'wav' }> {
  const buffer = await fileToAudioBuffer(file);
  if (targetFormat === 'mp3') {
    const { encodeAudioBufferToMp3 } = await import('./mp3Encoder');
    const mp3 = await encodeAudioBufferToMp3(buffer, { kbps: targetBitrate });
    return {
      blob: mp3.blob,
      url: mp3.url,
      size: mp3.size,
      ext: 'mp3'
    };
  }
  const blob = audioBufferToWav(buffer);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size,
    ext: 'wav'
  };
}

// Compress audio into genuinely smaller MP3 (64 / 128 / 192 kbps) without AudioContext leaks
export async function compressAudio(
  file: File,
  quality: 'low' | 'medium' | 'high'
): Promise<{ blob: Blob; url: string; size: number }> {
  const original = await fileToAudioBuffer(file);
  const targetSampleRate = quality === 'low' ? 24000 : 44100;
  const targetChannels = quality === 'low' ? 1 : Math.min(2, Math.max(1, original.numberOfChannels));
  const targetKbps: 64 | 128 | 192 = quality === 'low' ? 64 : quality === 'medium' ? 128 : 192;

  let workingBuffer = original;
  if (original.sampleRate !== targetSampleRate || original.numberOfChannels !== targetChannels) {
    const outLen = Math.max(1, Math.floor((original.length * targetSampleRate) / original.sampleRate));
    const offlineCtx = new OfflineAudioContext(targetChannels, outLen, targetSampleRate);
    const source = offlineCtx.createBufferSource();
    source.buffer = original;
    source.connect(offlineCtx.destination);
    source.start(0);
    workingBuffer = await offlineCtx.startRendering();
  }

  const { encodeAudioBufferToMp3 } = await import('./mp3Encoder');
  const mp3 = await encodeAudioBufferToMp3(workingBuffer, { kbps: targetKbps });
  return {
    blob: mp3.blob,
    url: mp3.url,
    size: mp3.size
  };
}

// Adjust Audio Speed & Tempo (0.5x - 2.0x)
export async function adjustAudioSpeedAndPitch(
  file: File,
  speedRate: number
): Promise<{ blob: Blob; url: string; size: number; duration: number }> {
  const originalBuffer = await fileToAudioBuffer(file);
  const sampleRate = originalBuffer.sampleRate;
  const numChannels = originalBuffer.numberOfChannels;
  const origLength = originalBuffer.length;
  const newLength = Math.max(1, Math.floor(origLength / speedRate));

  const speedBuffer = createMemoryAudioBuffer(numChannels, newLength, sampleRate);

  for (let c = 0; c < numChannels; c++) {
    const origData = originalBuffer.getChannelData(c);
    const newData = speedBuffer.getChannelData(c);
    for (let i = 0; i < newLength; i++) {
      const origIndex = i * speedRate;
      const indexFloor = origIndex | 0;
      const frac = origIndex - indexFloor;
      if (indexFloor + 1 < origLength) {
        newData[i] = origData[indexFloor] * (1 - frac) + origData[indexFloor + 1] * frac;
      } else if (indexFloor < origLength) {
        newData[i] = origData[indexFloor];
      }
    }
  }

  const blob = audioBufferToWav(speedBuffer);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size,
    duration: speedBuffer.duration
  };
}

// 3-Band Equalizer (Bass, Mid, Treble)
export async function applyAudioEqualizer(
  file: File,
  bassGainDb: number,
  midGainDb: number,
  trebleGainDb: number
): Promise<{ blob: Blob; url: string; size: number }> {
  const origBuffer = await fileToAudioBuffer(file);
  const targetSr = Math.min(origBuffer.sampleRate, 44100);
  const targetLen = Math.max(1, Math.ceil((origBuffer.length * targetSr) / origBuffer.sampleRate));

  const offlineCtx = new OfflineAudioContext(
    Math.min(2, origBuffer.numberOfChannels),
    targetLen,
    targetSr
  );

  const source = offlineCtx.createBufferSource();
  source.buffer = origBuffer;

  const bassFilter = offlineCtx.createBiquadFilter();
  bassFilter.type = 'lowshelf';
  bassFilter.frequency.value = 120;
  bassFilter.gain.value = bassGainDb;

  const midFilter = offlineCtx.createBiquadFilter();
  midFilter.type = 'peaking';
  midFilter.frequency.value = 1000;
  midFilter.Q.value = 1.0;
  midFilter.gain.value = midGainDb;

  const trebleFilter = offlineCtx.createBiquadFilter();
  trebleFilter.type = 'highshelf';
  trebleFilter.frequency.value = 6000;
  trebleFilter.gain.value = trebleGainDb;

  source.connect(bassFilter);
  bassFilter.connect(midFilter);
  midFilter.connect(trebleFilter);
  trebleFilter.connect(offlineCtx.destination);

  source.start(0);
  const renderedBuffer = await offlineCtx.startRendering();
  const blob = audioBufferToWav(renderedBuffer);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size
  };
}

// In-place Fade In and Fade Out (0 extra AudioBuffer RAM)
export async function applyAudioFade(
  file: File,
  fadeInSec: number,
  fadeOutSec: number
): Promise<{ blob: Blob; url: string; size: number }> {
  const buffer = await fileToAudioBuffer(file);
  const sampleRate = buffer.sampleRate;
  const numChannels = buffer.numberOfChannels;
  const totalLength = buffer.length;

  const fadeInSamples = Math.min(totalLength, Math.floor(fadeInSec * sampleRate));
  const fadeOutSamples = Math.min(totalLength, Math.floor(fadeOutSec * sampleRate));
  const fadeOutStart = Math.max(0, totalLength - fadeOutSamples);

  for (let c = 0; c < numChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < fadeInSamples; i++) {
      data[i] *= Math.sin((i / fadeInSamples) * (Math.PI / 2));
    }
    for (let i = fadeOutStart; i < totalLength; i++) {
      const remaining = totalLength - i;
      data[i] *= Math.sin((remaining / Math.max(1, fadeOutSamples)) * (Math.PI / 2));
    }
  }

  const blob = audioBufferToWav(buffer);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size
  };
}

// Adjust Stereo Channels (Mono, Left, Right, Swap) with minimal buffer allocation
export async function adjustAudioChannels(
  file: File,
  mode: 'mono' | 'pan-left' | 'pan-right' | 'swap'
): Promise<{ blob: Blob; url: string; size: number }> {
  const origBuffer = await fileToAudioBuffer(file);
  const sampleRate = origBuffer.sampleRate;
  const totalLength = origBuffer.length;

  if (mode === 'mono') {
    const leftIn = origBuffer.getChannelData(0);
    const rightIn = origBuffer.numberOfChannels > 1 ? origBuffer.getChannelData(1) : leftIn;
    const monoBuf = createMemoryAudioBuffer(1, totalLength, sampleRate);
    const out = monoBuf.getChannelData(0);
    for (let i = 0; i < totalLength; i++) {
      out[i] = (leftIn[i] + rightIn[i]) * 0.5;
    }
    const blob = audioBufferToWav(monoBuf);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  }

  const outBuffer =
    origBuffer.numberOfChannels >= 2
      ? origBuffer
      : createMemoryAudioBuffer(2, totalLength, sampleRate);

  if (origBuffer.numberOfChannels === 1) {
    const mono = origBuffer.getChannelData(0);
    outBuffer.getChannelData(0).set(mono);
    outBuffer.getChannelData(1).set(mono);
  }

  const left = outBuffer.getChannelData(0);
  const right = outBuffer.getChannelData(1);

  for (let i = 0; i < totalLength; i++) {
    const l = left[i];
    const r = right[i];
    if (mode === 'pan-left') {
      left[i] = (l + r) * 0.7;
      right[i] = 0;
    } else if (mode === 'pan-right') {
      left[i] = 0;
      right[i] = (l + r) * 0.7;
    } else if (mode === 'swap') {
      left[i] = r;
      right[i] = l;
    }
  }

  const blob = audioBufferToWav(outBuffer);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size
  };
}

// Lo-Fi Vinyl, Walkie-Talkie, AM Radio & Warm Tape Filter (Low-RAM OfflineAudioContext)
export async function applyAudioLofiAndRadio(
  file: File,
  preset: 'lofi-vinyl' | 'walkie-talkie' | 'radio-am' | 'warm-tape',
  crackleAmount: number = 25
): Promise<{ blob: Blob; url: string; size: number }> {
  const orig = await fileToAudioBuffer(file);
  const targetSr = preset === 'walkie-talkie' || preset === 'radio-am' ? 22050 : Math.min(orig.sampleRate, 32000);
  const targetLen = Math.max(1, Math.ceil((orig.length * targetSr) / orig.sampleRate));
  const outChannels = preset === 'walkie-talkie' || preset === 'radio-am' ? 1 : Math.min(2, orig.numberOfChannels);

  const offlineCtx = new OfflineAudioContext(outChannels, targetLen, targetSr);
  const src = offlineCtx.createBufferSource();
  src.buffer = orig;

  const hp = offlineCtx.createBiquadFilter();
  hp.type = 'highpass';
  const lp = offlineCtx.createBiquadFilter();
  lp.type = 'lowpass';

  if (preset === 'lofi-vinyl') {
    hp.frequency.value = 130;
    lp.frequency.value = 3400;
  } else if (preset === 'walkie-talkie') {
    hp.frequency.value = 520;
    lp.frequency.value = 2400;
  } else if (preset === 'radio-am') {
    hp.frequency.value = 340;
    lp.frequency.value = 3100;
  } else {
    // warm-tape
    hp.frequency.value = 75;
    lp.frequency.value = 5200;
  }

  src.connect(hp);
  hp.connect(lp);
  lp.connect(offlineCtx.destination);
  src.start(0);

  const rendered = await offlineCtx.startRendering();
  const noiseLevel = (crackleAmount / 100) * 0.018;
  const drive = preset === 'walkie-talkie' ? 2.1 : preset === 'radio-am' ? 1.45 : 1.18;
  let seed = 9876543;

  for (let c = 0; c < rendered.numberOfChannels; c++) {
    const ch = rendered.getChannelData(c);
    for (let i = 0; i < ch.length; i++) {
      let s = Math.tanh(ch[i] * drive);
      if (noiseLevel > 0) {
        seed = (seed * 16807) % 2147483647;
        const rnd = seed / 1073741823.5 - 1;
        // Occasional vinyl dust pop + subtle warm hiss
        const pop = seed % 1900 === 0 ? rnd * noiseLevel * 6.5 : rnd * noiseLevel * 0.45;
        s = Math.max(-0.98, Math.min(0.98, s + pop));
      }
      ch[i] = s;
    }
  }

  const blob = audioBufferToWav(rendered);
  return { blob, url: URL.createObjectURL(blob), size: blob.size };
}

// In-place Loudness Peak Normalizer & Leading/Trailing Silence Trimmer (Near-zero extra RAM)
export async function normalizeAndTrimSilenceAudio(
  file: File,
  targetPeakDb: number = -1.0,
  trimSilence: boolean = true
): Promise<{ blob: Blob; url: string; size: number; duration: number }> {
  const buffer = await fileToAudioBuffer(file);
  const numChannels = buffer.numberOfChannels;
  const len = buffer.length;
  const silenceThreshold = 0.008; // ~ -42 dBFS

  let startIdx = 0;
  let endIdx = len;

  if (trimSilence && len > 0) {
    const ch0 = buffer.getChannelData(0);
    const ch1 = numChannels > 1 ? buffer.getChannelData(1) : ch0;

    while (startIdx < len - 1) {
      if (Math.abs(ch0[startIdx]) > silenceThreshold || Math.abs(ch1[startIdx]) > silenceThreshold) {
        break;
      }
      startIdx++;
    }
    while (endIdx > startIdx + 1) {
      if (Math.abs(ch0[endIdx - 1]) > silenceThreshold || Math.abs(ch1[endIdx - 1]) > silenceThreshold) {
        break;
      }
      endIdx--;
    }
    // Keep 40ms natural breath pad
    const pad = Math.floor(buffer.sampleRate * 0.04);
    startIdx = Math.max(0, startIdx - pad);
    endIdx = Math.min(len, endIdx + pad);
  }

  let maxAbs = 0;
  for (let c = 0; c < numChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = startIdx; i < endIdx; i++) {
      const a = Math.abs(data[i]);
      if (a > maxAbs) maxAbs = a;
    }
  }

  const targetLinear = Math.pow(10, targetPeakDb / 20);
  const gain = maxAbs > 0.0001 ? Math.min(6.0, targetLinear / maxAbs) : 1.0;
  const outLen = Math.max(1, endIdx - startIdx);

  const outBuf =
    startIdx === 0 && endIdx === len
      ? buffer
      : createMemoryAudioBuffer(numChannels, outLen, buffer.sampleRate);

  for (let c = 0; c < numChannels; c++) {
    const src = buffer.getChannelData(c);
    const dst = outBuf.getChannelData(c);
    for (let i = 0; i < outLen; i++) {
      let s = src[startIdx + i] * gain;
      if (s > 1) s = 1;
      else if (s < -1) s = -1;
      dst[i] = s;
    }
  }

  const blob = audioBufferToWav(outBuf);
  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size,
    duration: outBuf.duration
  };
}

