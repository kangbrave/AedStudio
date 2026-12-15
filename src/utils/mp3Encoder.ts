import { createId3v2BrandTag } from './brandWatermark';

export interface Mp3EncodeOptions {
  kbps?: 64 | 96 | 128 | 192 | 320;
  onProgress?: (percent: number) => void;
}

function fill16BitChunk(src: Float32Array, start: number, end: number, dest: Int16Array): Int16Array {
  const len = end - start;
  for (let i = 0; i < len; i++) {
    let s = src[start + i];
    if (s > 1) s = 1;
    else if (s < -1) s = -1;
    dest[i] = s < 0 ? (s * 0x8000) | 0 : (s * 0x7fff) | 0;
  }
  return len === dest.length ? dest : dest.subarray(0, len);
}

/**
 * Low-RAM streaming MP3 encoder:
 * - Dynamically loads @breezystack/lamejs only when needed.
 * - Reuses two small 36 KB Int16Array scratch buffers instead of duplicating full-song PCM arrays in RAM.
 */
export async function encodeAudioBufferToMp3(
  audioBuffer: AudioBuffer,
  options: Mp3EncodeOptions = {}
): Promise<{ blob: Blob; url: string; size: number; duration: number }> {
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  const kbps = options.kbps ?? 192;
  const numChannels = Math.min(2, Math.max(1, audioBuffer.numberOfChannels));
  const sampleRate = audioBuffer.sampleRate;

  const leftFloat = audioBuffer.getChannelData(0);
  const rightFloat = numChannels > 1 ? audioBuffer.getChannelData(1) : null;

  const encoder = new Mp3Encoder(numChannels, sampleRate, kbps);
  const mp3Chunks: Uint8Array[] = [createId3v2BrandTag()];

  // Multiple of 1152 (MPEG-1 Layer III frame size) -> 18,432 samples (~36 KB reusable scratch RAM)
  const chunkSize = 1152 * 16;
  const leftScratch = new Int16Array(chunkSize);
  const rightScratch = rightFloat ? new Int16Array(chunkSize) : null;

  const totalSamples = leftFloat.length;
  let processed = 0;
  let iter = 0;

  while (processed < totalSamples) {
    const end = Math.min(processed + chunkSize, totalSamples);
    const leftSlice = fill16BitChunk(leftFloat, processed, end, leftScratch);
    const rightSlice =
      rightFloat && rightScratch
        ? fill16BitChunk(rightFloat, processed, end, rightScratch)
        : undefined;

    const encoded =
      numChannels === 2 && rightSlice
        ? encoder.encodeBuffer(leftSlice, rightSlice)
        : encoder.encodeBuffer(leftSlice);

    if (encoded.length > 0) {
      mp3Chunks.push(new Uint8Array(encoded));
    }

    processed = end;
    iter++;

    if (options.onProgress && iter % 2 === 0) {
      options.onProgress(Math.min(99, Math.round((processed / totalSamples) * 100)));
    }

    if (iter % 6 === 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }

  const tail = encoder.flush();
  if (tail.length > 0) {
    mp3Chunks.push(new Uint8Array(tail));
  }

  options.onProgress?.(100);

  const blob = new Blob(mp3Chunks as BlobPart[], { type: 'audio/mpeg' });
  mp3Chunks.length = 0;

  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size,
    duration: audioBuffer.duration
  };
}
