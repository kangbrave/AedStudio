// Low-RAM Image Processing Engine using Object URLs, safe megapixel bounds, rolling line buffers, and immediate Canvas cleanup

import { stampCanvasWatermark, CanvasWatermarkOptions } from './brandWatermark';

const MAX_SAFE_DIMENSION = 4096; // Caps peak canvas RGBA buffer to safe bounds on mobile & low-RAM laptops

export async function fileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal memuat gambar'));
    };
    img.src = url;
  });
}

function getSafeDimensions(width: number, height: number): { width: number; height: number } {
  if (width <= MAX_SAFE_DIMENSION && height <= MAX_SAFE_DIMENSION) {
    return { width: Math.max(1, width), height: Math.max(1, height) };
  }
  const scale = MAX_SAFE_DIMENSION / Math.max(width, height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

function releaseCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number = 0.92,
  watermarkOpts?: CanvasWatermarkOptions & { skip?: boolean }
): Promise<Blob> {
  if (!watermarkOpts?.skip) {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      stampCanvasWatermark(ctx, canvas.width, canvas.height, watermarkOpts);
      ctx.restore();
    }
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gagal mengekspor kanvas'));
    }, mimeType, quality);
  });
}

export async function compressImage(file: File, quality: number, targetMime?: string): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');
    ctx.drawImage(img, 0, 0, width, height);
    const mime = targetMime || (file.type === 'image/png' ? 'image/webp' : file.type || 'image/jpeg');
    const blob = await canvasToBlob(canvas, mime, quality);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

export async function convertImage(file: File, format: 'jpg' | 'png' | 'webp' | 'bmp'): Promise<{ blob: Blob; url: string; size: number; filename: string }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    if (format === 'jpg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);

    const mimeMap: Record<string, string> = {
      jpg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      bmp: 'image/bmp'
    };

    const mime = mimeMap[format] || 'image/jpeg';
    const blob = await canvasToBlob(canvas, mime, 0.92);
    const baseName = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
    return {
      blob,
      url: URL.createObjectURL(blob),
      size: blob.size,
      filename: `${baseName}.${format}`
    };
  } finally {
    releaseCanvas(canvas);
  }
}

export async function resizeImage(file: File, targetWidth: number, targetHeight: number): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const safe = getSafeDimensions(Math.max(1, targetWidth), Math.max(1, targetHeight));
  const canvas = document.createElement('canvas');
  canvas.width = safe.width;
  canvas.height = safe.height;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, safe.width, safe.height);

    const mime = file.type || 'image/jpeg';
    const blob = await canvasToBlob(canvas, mime, 0.92);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

export async function cropImage(file: File, sx: number, sy: number, sw: number, sh: number): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const safe = getSafeDimensions(Math.max(1, sw), Math.max(1, sh));
  const canvas = document.createElement('canvas');
  canvas.width = safe.width;
  canvas.height = safe.height;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, safe.width, safe.height);
    const mime = file.type || 'image/png';
    const blob = await canvasToBlob(canvas, mime, 0.94);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

export async function applyFilters(file: File, filters: {
  brightness: number;
  contrast: number;
  saturation: number;
  sepia: number;
  blur: number;
}): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.filter = `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturation}%) sepia(${filters.sepia}%) blur(${filters.blur}px)`;
    ctx.drawImage(img, 0, 0, width, height);

    const mime = file.type || 'image/jpeg';
    const blob = await canvasToBlob(canvas, mime, 0.92);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

export async function makeGrayscale(file: File): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.filter = 'grayscale(100%) contrast(108%)';
    ctx.drawImage(img, 0, 0, width, height);

    const mime = file.type || 'image/jpeg';
    const blob = await canvasToBlob(canvas, mime, 0.92);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

export async function rotateAndFlip(file: File, angleDegrees: number, flipH: boolean, flipV: boolean): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  const rad = (angleDegrees * Math.PI) / 180;
  const isRightAngle = Math.abs(angleDegrees % 180) === 90;
  canvas.width = isRightAngle ? height : width;
  canvas.height = isRightAngle ? width : height;

  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(rad);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(img, -width / 2, -height / 2, width, height);

    const mime = file.type || 'image/png';
    const blob = await canvasToBlob(canvas, mime, 0.94);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

export async function addWatermark(file: File, options: {
  text: string;
  color: string;
  opacity: number;
  fontSize: number;
  position: 'center' | 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
}): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.drawImage(img, 0, 0, width, height);

    const scaledFontSize = Math.max(16, Math.round((width / 1000) * options.fontSize));
    ctx.font = `600 ${scaledFontSize}px 'Outfit', sans-serif`;
    ctx.fillStyle = options.color;
    ctx.globalAlpha = options.opacity;

    const metrics = ctx.measureText(options.text);
    const textWidth = metrics.width;
    const margin = scaledFontSize * 1.2;

    let x = canvas.width / 2 - textWidth / 2;
    let y = canvas.height / 2;

    if (options.position === 'bottom-right') {
      x = canvas.width - textWidth - margin;
      y = canvas.height - margin;
    } else if (options.position === 'bottom-left') {
      x = margin;
      y = canvas.height - margin;
    } else if (options.position === 'top-right') {
      x = canvas.width - textWidth - margin;
      y = margin + scaledFontSize;
    } else if (options.position === 'top-left') {
      x = margin;
      y = margin + scaledFontSize;
    }

    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 4;
    ctx.fillText(options.text, x, y);

    const mime = file.type || 'image/jpeg';
    const brandPos = options.position === 'bottom-right' ? 'top-right' : 'bottom-right';
    const blob = await canvasToBlob(canvas, mime, 0.94, { position: brandPos });
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

// Low-RAM AI Super-Clarity Restoration using 2-row rolling scanline buffer (~32 KB instead of full 64 MB image clone!)
export async function aiSuperClarityEnhance(file: File, sharpness: number = 65, clarity: number = 20): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.drawImage(img, 0, 0, width, height);

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const stride = width * 4;
    const amount = (sharpness / 100) * 1.5;
    const clarityMix = clarity / 200;

    if (height >= 3 && width >= 3) {
      const prevRow = new Uint8ClampedArray(stride);
      const currRow = new Uint8ClampedArray(stride);
      prevRow.set(data.subarray(0, stride));
      currRow.set(data.subarray(stride, stride * 2));

      for (let y = 1; y < height - 1; y++) {
        const nextRowOffset = (y + 1) * stride;
        const writeRowOffset = y * stride;

        for (let x = 1; x < width - 1; x++) {
          const px = x * 4;
          for (let c = 0; c < 3; c++) {
            const top = prevRow[px + c];
            const bottom = data[nextRowOffset + px + c];
            const left = currRow[px - 4 + c];
            const right = currRow[px + 4 + c];
            const center = currRow[px + c];

            const laplacian = 4 * center - (top + bottom + left + right);
            let enhanced = center + laplacian * amount;

            if (clarity > 0) {
              const norm = Math.min(1, Math.max(0, enhanced / 255));
              const sCurve = norm < 0.5 ? 2 * norm * norm : 1 - 2 * (1 - norm) * (1 - norm);
              enhanced = enhanced * (1 - clarityMix) + sCurve * 255 * clarityMix;
            }

            data[writeRowOffset + px + c] = enhanced < 0 ? 0 : enhanced > 255 ? 255 : enhanced;
          }
        }

        prevRow.set(currRow);
        currRow.set(data.subarray(nextRowOffset, nextRowOffset + stride));
      }
    }

    ctx.putImageData(imgData, 0, 0);
    const blob = await canvasToBlob(canvas, 'image/png', 0.95);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

// AI Magic Background Remover (in-place alpha matte)
export async function aiRemoveBackground(file: File, tolerance: number = 30, sampleCorner: 'top-left' | 'top-right' | 'edges' = 'top-left'): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.drawImage(img, 0, 0, width, height);

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    let refR = data[0];
    let refG = data[1];
    let refB = data[2];

    if (sampleCorner === 'top-right') {
      const idx = (width - 1) * 4;
      refR = data[idx];
      refG = data[idx + 1];
      refB = data[idx + 2];
    }

    const thresholdSq = (tolerance * 2.55) ** 2;
    const featherRange = 25 * 2.55;
    const featherSq = featherRange ** 2;

    for (let i = 0; i < data.length; i += 4) {
      const dr = data[i] - refR;
      const dg = data[i + 1] - refG;
      const db = data[i + 2] - refB;
      const distSq = dr * dr + dg * dg + db * db;

      if (distSq < thresholdSq) {
        data[i + 3] = 0;
      } else if (distSq < thresholdSq + featherSq) {
        const alphaFactor = Math.sqrt(distSq - thresholdSq) / featherRange;
        data[i + 3] = Math.round(data[i + 3] * Math.min(1, Math.max(0, alphaFactor)));
      }
    }

    ctx.putImageData(imgData, 0, 0);
    const blob = await canvasToBlob(canvas, 'image/png', 0.95, { transparentBgOnly: true });
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

// AI Neural Cinematic Color Grading Presets (in-place RGBA grading)
export async function aiCinematicColorGrade(file: File, preset: 'cyberpunk' | 'teal-orange' | 'golden-hour' | 'moody-noir' | 'nordic'): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.drawImage(img, 0, 0, width, height);

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      if (preset === 'cyberpunk') {
        const lum = r * 0.299 + g * 0.587 + b * 0.114;
        if (lum > 128) {
          r = Math.min(255, r * 1.15 + 20);
          b = Math.min(255, b * 1.25 + 30);
        } else {
          g = Math.min(255, g * 1.1 + 10);
          b = Math.min(255, b * 1.35 + 25);
          r = Math.max(0, r * 0.85);
        }
      } else if (preset === 'teal-orange') {
        const lum = r * 0.299 + g * 0.587 + b * 0.114;
        if (lum > 120) {
          r = Math.min(255, r * 1.2 + 15);
          g = Math.min(255, g * 1.05 + 5);
          b = Math.max(0, b * 0.8);
        } else {
          r = Math.max(0, r * 0.75);
          g = Math.min(255, g * 1.1 + 10);
          b = Math.min(255, b * 1.3 + 20);
        }
      } else if (preset === 'golden-hour') {
        r = Math.min(255, r * 1.2 + 25);
        g = Math.min(255, g * 1.08 + 12);
        b = Math.max(0, b * 0.85);
      } else if (preset === 'moody-noir') {
        const lum = r * 0.3 + g * 0.59 + b * 0.11;
        r = Math.min(255, lum * 1.1);
        g = Math.min(255, lum * 1.05);
        b = Math.min(255, lum * 0.95);
        const sCurve = (c: number) => (c < 128 ? (c * c) / 128 : 255 - ((255 - c) * (255 - c)) / 128);
        r = sCurve(r);
        g = sCurve(g);
        b = sCurve(b);
      } else if (preset === 'nordic') {
        r = Math.max(0, r * 0.92);
        g = Math.min(255, g * 1.02);
        b = Math.min(255, b * 1.15 + 10);
      }

      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    }

    ctx.putImageData(imgData, 0, 0);
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

export async function applyBlurAndVignette(
  file: File,
  blurPx: number,
  vignetteAmount: number
): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    if (blurPx > 0) {
      ctx.filter = `blur(${blurPx}px)`;
    }
    ctx.drawImage(img, 0, 0, width, height);
    ctx.filter = 'none';

    if (vignetteAmount > 0) {
      const radius = Math.max(width, height) * 0.75;
      const gradient = ctx.createRadialGradient(
        width / 2,
        height / 2,
        radius * (1 - vignetteAmount * 0.5),
        width / 2,
        height / 2,
        radius
      );
      gradient.addColorStop(0, 'rgba(0,0,0,0)');
      gradient.addColorStop(1, `rgba(0,0,0,${Math.min(0.9, vignetteAmount * 0.9)})`);

      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    }

    const mime = file.type || 'image/jpeg';
    const blob = await canvasToBlob(canvas, mime, 0.92);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

export async function applyBorderAndFrame(
  file: File,
  style: 'polaroid' | 'classic' | 'neon' | 'rounded',
  borderWidth: number = 30,
  borderColor: string = '#ffffff'
): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');

  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    if (style === 'polaroid') {
      const sidePad = borderWidth;
      const topPad = borderWidth;
      const bottomPad = borderWidth * 3.5;
      canvas.width = width + sidePad * 2;
      canvas.height = height + topPad + bottomPad;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(sidePad - 2, topPad - 2, width + 4, height + 4);

      ctx.drawImage(img, sidePad, topPad, width, height);
    } else if (style === 'classic') {
      canvas.width = width + borderWidth * 2;
      canvas.height = height + borderWidth * 2;

      ctx.fillStyle = borderColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, borderWidth, borderWidth, width, height);
    } else if (style === 'neon') {
      const pad = borderWidth * 1.5;
      canvas.width = width + pad * 2;
      canvas.height = height + pad * 2;

      ctx.fillStyle = '#0a0d16';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.shadowColor = borderColor;
      ctx.shadowBlur = borderWidth * 1.2;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = Math.max(4, borderWidth * 0.3);
      ctx.strokeRect(pad, pad, width, height);
      ctx.restore();

      ctx.drawImage(img, pad, pad, width, height);
    } else {
      canvas.width = width + borderWidth * 2;
      canvas.height = height + borderWidth * 2;

      ctx.fillStyle = borderColor;
      ctx.beginPath();
      ctx.roundRect(0, 0, canvas.width, canvas.height, 24);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(borderWidth, borderWidth, width, height, 16);
      ctx.clip();
      ctx.drawImage(img, borderWidth, borderWidth, width, height);
      ctx.restore();
    }

    const blob = await canvasToBlob(canvas, 'image/png', 0.92);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

export async function applyDuotone(
  file: File,
  preset: 'cyberpunk' | 'sunset' | 'spotify' | 'warm-gold'
): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.drawImage(img, 0, 0, width, height);
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    const colors: Record<string, [[number, number, number], [number, number, number]]> = {
      cyberpunk: [[18, 5, 52], [0, 240, 255]],
      sunset: [[64, 12, 60], [255, 170, 0]],
      spotify: [[15, 23, 42], [30, 215, 96]],
      'warm-gold': [[24, 18, 43], [245, 197, 66]]
    };

    const [dark, light] = colors[preset] || colors['cyberpunk'];

    for (let i = 0; i < data.length; i += 4) {
      const lum = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
      data[i] = Math.round(dark[0] * (1 - lum) + light[0] * lum);
      data[i + 1] = Math.round(dark[1] * (1 - lum) + light[1] * lum);
      data[i + 2] = Math.round(dark[2] * (1 - lum) + light[2] * lum);
    }

    ctx.putImageData(imgData, 0, 0);
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

export async function cleanImageMetadata(
  file: File
): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.drawImage(img, 0, 0, width, height);
    const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const blob = await canvasToBlob(canvas, mime, 0.94);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

export interface ImageTimemarkOptions {
  template: 'pro-badge' | 'classic-cam' | 'project-bar';
  timeStr: string;
  dateStr: string;
  addressStr?: string;
  coordsStr?: string;
  locationStr?: string;
  noteStr: string;
  accentColor: string;
  position: 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';
}

function wrapTimemarkLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number = 2
): string[] {
  const clean = text.trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = w;
        if (lines.length >= maxLines - 1) {
          // Fit remaining words into last allowed line
          const idx = words.indexOf(w);
          const rest = words.slice(idx).join(' ');
          let trimmed = rest;
          while (trimmed.length > 8 && ctx.measureText(trimmed + '…').width > maxWidth) {
            trimmed = trimmed.slice(0, -2).trim();
          }
          current = trimmed.length < rest.length ? `${trimmed}…` : trimmed;
          break;
        }
      } else {
        current = w;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * Image Timemark / Camera Timestamp Engine (Field Attendance, Project Proof, Delivery Timestamp)
 * Renders complete street location FIRST (e.g. "Jl. Bebedahan, Malangbong, Garut 44188"),
 * followed immediately underneath by GPS coordinates ("GPS: -7.056840, 108.086420").
 */
export async function applyImageTimemark(
  file: File,
  opts: ImageTimemarkOptions
): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.drawImage(img, 0, 0, width, height);

    const minDim = Math.min(width, height);
    const margin = Math.max(16, Math.round(minDim * 0.032));
    const timeText = opts.timeStr.trim() || '19:57 WIB';
    const dateText = opts.dateStr.trim() || 'Senin, 26 Okt 2026';
    const fullAddress = (opts.addressStr ?? opts.locationStr ?? '').trim();
    const rawCoords = (opts.coordsStr ?? '').trim();
    const gpsDisplay = rawCoords
      ? rawCoords.toUpperCase().startsWith('GPS')
        ? rawCoords
        : `GPS: ${rawCoords}`
      : '';
    const noteText = opts.noteStr.trim();
    const accent = opts.accentColor || '#f59e0b';

    if (opts.template === 'project-bar') {
      const subFont = Math.max(11, Math.round(minDim * 0.022));
      const smallMonoFont = Math.max(10, Math.round(subFont * 0.9));
      const bigFont = Math.max(20, Math.round(subFont * 1.85));

      ctx.save();
      ctx.font = `800 ${bigFont}px 'JetBrains Mono', monospace`;
      const timeW = ctx.measureText(timeText).width;
      ctx.font = `700 ${subFont}px 'Plus Jakarta Sans', sans-serif`;
      const dateW = ctx.measureText(dateText).width;
      const leftColW = Math.max(timeW, dateW);

      const dividerX = margin + leftColW + Math.max(20, Math.round(minDim * 0.03));
      const infoX = dividerX + Math.max(14, Math.round(minDim * 0.022));
      const maxInfoW = Math.max(120, width - infoX - margin);

      ctx.font = `600 ${subFont}px 'Plus Jakarta Sans', sans-serif`;
      const addrLines = fullAddress ? wrapTimemarkLines(ctx, fullAddress, maxInfoW, 2) : [];
      const noteLines = noteText ? wrapTimemarkLines(ctx, noteText, maxInfoW, 1) : [];

      const rightLineCount = noteLines.length + addrLines.length + (gpsDisplay ? 1 : 0);
      const lineStep = subFont + 5;
      const neededRightH = rightLineCount * lineStep + 24;
      const barH = Math.max(84, Math.round(height * 0.14), neededRightH);
      const barY = opts.position.startsWith('top') ? 0 : height - barH;

      ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
      ctx.fillRect(0, barY, width, barH);

      ctx.fillStyle = accent;
      ctx.fillRect(0, opts.position.startsWith('top') ? barH - 4 : barY, width, 4);

      const leftBlockH = bigFont + 6 + subFont;
      const leftTopY = barY + Math.max(10, Math.round((barH - leftBlockH) / 2));

      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${bigFont}px 'JetBrains Mono', monospace`;
      ctx.textBaseline = 'top';
      ctx.fillText(timeText, margin, leftTopY);

      ctx.fillStyle = accent;
      ctx.font = `700 ${subFont}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(dateText, margin, leftTopY + bigFont + 6);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(dividerX, barY + 14, 2, barH - 28);

      let rY = barY + Math.max(12, Math.round((barH - rightLineCount * lineStep) / 2));
      if (noteLines.length > 0) {
        ctx.fillStyle = accent;
        ctx.font = `700 ${subFont}px 'Plus Jakarta Sans', sans-serif`;
        ctx.fillText(noteLines[0], infoX, rY);
        rY += lineStep;
      }
      for (const ln of addrLines) {
        ctx.fillStyle = '#f8fafc';
        ctx.font = `600 ${subFont}px 'Plus Jakarta Sans', sans-serif`;
        ctx.fillText(ln, infoX, rY);
        rY += lineStep;
      }
      if (gpsDisplay) {
        ctx.fillStyle = '#7dd3fc';
        ctx.font = `600 ${smallMonoFont}px 'JetBrains Mono', monospace`;
        ctx.fillText(gpsDisplay, infoX, rY);
      }
      ctx.restore();

      const brandPos = opts.position.startsWith('top') ? 'bottom-right' : 'top-right';
      const blob = await canvasToBlob(canvas, 'image/jpeg', 0.93, { position: brandPos });
      return { blob, url: URL.createObjectURL(blob), size: blob.size };
    }

    if (opts.template === 'classic-cam') {
      const clockSize = Math.max(18, Math.round(minDim * 0.042));
      const detailSize = Math.max(12, Math.round(minDim * 0.023));
      const gpsSize = Math.max(11, Math.round(minDim * 0.02));
      const maxTextW = Math.max(160, width - margin * 2);

      ctx.save();
      ctx.font = `600 ${detailSize}px 'Plus Jakarta Sans', sans-serif`;
      const addrLines = fullAddress ? wrapTimemarkLines(ctx, fullAddress, maxTextW, 2) : [];
      const noteLines = noteText ? wrapTimemarkLines(ctx, noteText, maxTextW, 1) : [];

      interface CamRow {
        text: string;
        font: string;
        color: string;
        step: number;
      }
      const rows: CamRow[] = [
        {
          text: `${dateText}  ${timeText}`,
          font: `800 ${clockSize}px 'JetBrains Mono', monospace`,
          color: accent,
          step: detailSize + 8
        }
      ];
      for (const ln of addrLines) {
        rows.push({
          text: ln,
          font: `600 ${detailSize}px 'Plus Jakarta Sans', sans-serif`,
          color: '#ffffff',
          step: detailSize + 6
        });
      }
      if (gpsDisplay) {
        rows.push({
          text: gpsDisplay,
          font: `600 ${gpsSize}px 'JetBrains Mono', monospace`,
          color: '#bae6fd',
          step: detailSize + 6
        });
      }
      for (const ln of noteLines) {
        rows.push({
          text: ln,
          font: `600 ${detailSize}px 'Plus Jakarta Sans', sans-serif`,
          color: '#fde68a',
          step: detailSize + 6
        });
      }

      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 2;

      const isRight = opts.position.endsWith('right');
      const isTop = opts.position.startsWith('top');
      ctx.textAlign = isRight ? 'right' : 'left';
      const anchorX = isRight ? width - margin : margin;

      const totalBlockH =
        clockSize + rows.slice(1).reduce((acc, r) => acc + r.step, 0);
      let curY = isTop ? margin + clockSize : height - margin - totalBlockH + clockSize;

      rows.forEach((r) => {
        ctx.font = r.font;
        ctx.fillStyle = r.color;
        ctx.fillText(r.text, anchorX, curY);
        curY += r.step;
      });
      ctx.restore();

      const brandPos = opts.position === 'bottom-right' ? 'bottom-left' : 'bottom-right';
      const blob = await canvasToBlob(canvas, 'image/jpeg', 0.93, { position: brandPos });
      return { blob, url: URL.createObjectURL(blob), size: blob.size };
    }

    // Default: "pro-badge" (Modern Indonesian Field Timemark Card: Complete Address -> GPS Coordinates -> Note)
    const timeFont = Math.max(24, Math.round(minDim * 0.054));
    const metaFont = Math.max(12, Math.round(minDim * 0.022));
    const gpsFont = Math.max(11, Math.round(minDim * 0.0195));
    const smallFont = Math.max(10, Math.round(minDim * 0.018));
    const pad = Math.max(12, Math.round(minDim * 0.022));
    const barW = Math.max(5, Math.round(minDim * 0.008));
    const maxCardW = Math.max(200, Math.min(width - margin * 2, Math.round(width * 0.86)));
    const maxInnerTextW = Math.max(140, maxCardW - barW - pad * 2.2);

    ctx.save();
    ctx.font = `800 ${timeFont}px 'JetBrains Mono', monospace`;
    const timeW = ctx.measureText(timeText).width;

    const verLabel = 'TIMEMARK VERIFIED';
    ctx.font = `700 ${smallFont}px 'JetBrains Mono', monospace`;
    const verW = ctx.measureText(verLabel).width;

    ctx.font = `700 ${metaFont}px 'Plus Jakarta Sans', sans-serif`;
    const dateW = ctx.measureText(dateText).width;

    ctx.font = `600 ${metaFont}px 'Plus Jakarta Sans', sans-serif`;
    const addrLines = fullAddress ? wrapTimemarkLines(ctx, fullAddress, maxInnerTextW, 2) : [];
    const maxAddrW = addrLines.reduce((m, ln) => Math.max(m, ctx.measureText(ln).width), 0);

    ctx.font = `600 ${gpsFont}px 'JetBrains Mono', monospace`;
    const gpsLines = gpsDisplay ? wrapTimemarkLines(ctx, gpsDisplay, maxInnerTextW, 1) : [];
    const gpsW = gpsLines.length > 0 ? ctx.measureText(gpsLines[0]).width : 0;

    ctx.font = `600 ${metaFont}px 'Plus Jakarta Sans', sans-serif`;
    const noteLines = noteText ? wrapTimemarkLines(ctx, noteText, maxInnerTextW, 1) : [];
    const noteW = noteLines.length > 0 ? ctx.measureText(noteLines[0]).width : 0;

    const widestContent = Math.max(timeW + 12 + verW, dateW, maxAddrW, gpsW, noteW);
    const cardW = Math.min(maxCardW, Math.ceil(widestContent + barW + pad * 2.2));

    const lineGap = metaFont + 6;
    const gpsGap = gpsFont + 6;
    const cardH =
      pad * 2 +
      timeFont +
      lineGap + // date
      addrLines.length * lineGap +
      gpsLines.length * gpsGap +
      noteLines.length * lineGap;

    const isRight = opts.position.endsWith('right');
    const isTop = opts.position.startsWith('top');
    const cardX = isRight ? width - margin - cardW : margin;
    const cardY = isTop ? margin : height - margin - cardH;

    // Translucent dark slate card
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(cardX, cardY, cardW, cardH, 10);
    } else {
      ctx.rect(cardX, cardY, cardW, cardH);
    }
    ctx.fill();

    // Left vertical Timemark accent bar
    ctx.fillStyle = accent;
    ctx.fillRect(cardX, cardY + 8, barW, cardH - 16);

    const innerX = cardX + barW + pad;
    let cursorY = cardY + pad + timeFont * 0.84;

    // 1. Large Time + Verified Label
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${timeFont}px 'JetBrains Mono', monospace`;
    ctx.fillText(timeText, innerX, cursorY);

    ctx.font = `700 ${smallFont}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = accent;
    ctx.fillText(verLabel, innerX + timeW + 12, cursorY - timeFont * 0.34);

    // 2. Date
    cursorY += lineGap;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `700 ${metaFont}px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillText(dateText, innerX, cursorY);

    // 3. Complete Street Address FIRST (e.g. Jl. Bebedahan, Malangbong, Garut 44188)
    for (const ln of addrLines) {
      cursorY += lineGap;
      ctx.fillStyle = '#ffffff';
      ctx.font = `600 ${metaFont}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(ln, innerX, cursorY);
    }

    // 4. GPS Coordinates underneath Complete Address
    for (const gln of gpsLines) {
      cursorY += gpsGap;
      ctx.fillStyle = '#7dd3fc';
      ctx.font = `600 ${gpsFont}px 'JetBrains Mono', monospace`;
      ctx.fillText(gln, innerX, cursorY);
    }

    // 5. Optional Officer / Project Note
    for (const nln of noteLines) {
      cursorY += lineGap;
      ctx.fillStyle = accent;
      ctx.font = `600 ${metaFont}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(nln, innerX, cursorY);
    }

    ctx.restore();

    const brandPos = opts.position === 'bottom-right' ? 'top-right' : 'bottom-right';
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.93, { position: brandPos });
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

/**
 * Studio Pas Foto Resmi Indonesia (2x3, 3x4, 4x6 cm @ 300 DPI)
 * Ultra-lightweight canvas (< 1.5 MB RGBA) with optional background replacement (Merah / Biru / Putih).
 */
export async function createPasFotoStudio(
  file: File,
  sizePreset: '2x3' | '3x4' | '4x6',
  bgColorMode: 'merah' | 'biru' | 'putih' | 'asli',
  tolerance: number = 30
): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const dimsMap: Record<'2x3' | '3x4' | '4x6', [number, number]> = {
    '2x3': [255, 354],
    '3x4': [354, 472],
    '4x6': [472, 709]
  };
  const [outW, outH] = dimsMap[sizePreset];
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  // Smart portrait center-top crop so head & shoulders stay centered
  const targetRatio = outW / outH;
  let cropW = srcW;
  let cropH = srcH;
  let cropX = 0;
  let cropY = 0;

  if (srcW / srcH > targetRatio) {
    cropW = Math.round(srcH * targetRatio);
    cropX = Math.round((srcW - cropW) / 2);
  } else {
    cropH = Math.round(srcW / targetRatio);
    cropY = Math.round((srcH - cropH) * 0.18);
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;

  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: bgColorMode !== 'asli' });
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, outW, outH);

    if (bgColorMode !== 'asli') {
      const targetRgb: Record<'merah' | 'biru' | 'putih', [number, number, number]> = {
        merah: [219, 21, 20],
        biru: [0, 84, 166],
        putih: [255, 255, 255]
      };
      const [tr, tg, tb] = targetRgb[bgColorMode];
      const imgData = ctx.getImageData(0, 0, outW, outH);
      const d = imgData.data;

      // Average top-left & top-right corner background sample
      const idxTR = (outW - 1) * 4;
      const refR = Math.round((d[0] + d[idxTR]) * 0.5);
      const refG = Math.round((d[1] + d[idxTR + 1]) * 0.5);
      const refB = Math.round((d[2] + d[idxTR + 2]) * 0.5);

      const threshSq = (tolerance * 2.55) ** 2;
      const featherRange = 20 * 2.55;
      const featherSq = featherRange ** 2;

      for (let i = 0; i < d.length; i += 4) {
        const dr = d[i] - refR;
        const dg = d[i + 1] - refG;
        const db = d[i + 2] - refB;
        const distSq = dr * dr + dg * dg + db * db;

        if (distSq < threshSq) {
          d[i] = tr;
          d[i + 1] = tg;
          d[i + 2] = tb;
        } else if (distSq < threshSq + featherSq) {
          const mix = Math.min(1, Math.max(0, Math.sqrt(distSq - threshSq) / featherRange));
          d[i] = Math.round(tr * (1 - mix) + d[i] * mix);
          d[i + 1] = Math.round(tg * (1 - mix) + d[i + 1] * mix);
          d[i + 2] = Math.round(tb * (1 - mix) + d[i + 2] * mix);
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }

    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.95, { position: 'bottom-right' });
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

/**
 * Sensor Privasi Foto (Pixelate Mosaic / Blur / Black Bar) untuk NIK KTP, Plat Nomor, Wajah, Kartu.
 * Uses a tiny downsampled mosaic tile canvas so RAM overhead is < 32 KB!
 */
export async function applyPrivacyPixelateCensor(
  file: File,
  opts: {
    regionX: number; // 0..100 (%)
    regionY: number; // 0..100 (%)
    regionW: number; // 5..100 (%)
    regionH: number; // 5..100 (%)
    mode: 'pixelate' | 'blur' | 'black-bar';
    strength: number; // 8..40
  }
): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const { width, height } = getSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  const tileCanvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');
    ctx.drawImage(img, 0, 0, width, height);

    const rx = Math.round((Math.max(0, Math.min(95, opts.regionX)) / 100) * width);
    const ry = Math.round((Math.max(0, Math.min(95, opts.regionY)) / 100) * height);
    const rw = Math.max(8, Math.min(width - rx, Math.round((opts.regionW / 100) * width)));
    const rh = Math.max(8, Math.min(height - ry, Math.round((opts.regionH / 100) * height)));

    if (opts.mode === 'black-bar') {
      ctx.fillStyle = '#020617';
      ctx.fillRect(rx, ry, rw, rh);
    } else if (opts.mode === 'blur') {
      ctx.save();
      ctx.beginPath();
      ctx.rect(rx, ry, rw, rh);
      ctx.clip();
      ctx.filter = `blur(${Math.max(6, opts.strength)}px)`;
      ctx.drawImage(img, 0, 0, width, height);
      ctx.restore();
    } else {
      // Fast hardware-nearest-neighbor pixelate using tiny tileCanvas
      const blockSize = Math.max(6, opts.strength);
      const smallW = Math.max(2, Math.round(rw / blockSize));
      const smallH = Math.max(2, Math.round(rh / blockSize));
      tileCanvas.width = smallW;
      tileCanvas.height = smallH;
      const tCtx = tileCanvas.getContext('2d');
      if (tCtx) {
        tCtx.imageSmoothingEnabled = false;
        tCtx.drawImage(canvas, rx, ry, rw, rh, 0, 0, smallW, smallH);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tileCanvas, 0, 0, smallW, smallH, rx, ry, rw, rh);
        ctx.restore();
      }
    }

    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.93);
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(tileCanvas);
    releaseCanvas(canvas);
  }
}

/**
 * AI Smart Thumbnail & Social Cover Maker (YouTube 16:9, TikTok/Reels 9:16, Feed 1:1)
 */
export async function createAiSmartThumbnail(
  file: File,
  opts: {
    aspect: '16:9' | '9:16' | '1:1';
    headline: string;
    badgeText: string;
    accentColor: string;
  }
): Promise<{ blob: Blob; url: string; size: number }> {
  const img = await fileToImage(file);
  const canvasW = opts.aspect === '16:9' ? 1280 : opts.aspect === '9:16' ? 720 : 1080;
  const canvasH = opts.aspect === '16:9' ? 720 : opts.aspect === '9:16' ? 1280 : 1080;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;

  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const coverScale = Math.max(canvasW / srcW, canvasH / srcH);
    const drawW = Math.round(srcW * coverScale);
    const drawH = Math.round(srcH * coverScale);
    const drawX = Math.round((canvasW - drawW) / 2);
    const drawY = Math.round((canvasH - drawH) / 2);

    ctx.save();
    ctx.filter = 'contrast(114%) saturate(118%)';
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();

    // Cinematic bottom readability gradient
    const grad = ctx.createLinearGradient(0, canvasH * 0.35, 0, canvasH);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0)');
    grad.addColorStop(0.65, 'rgba(2, 6, 23, 0.65)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0.92)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);

    const pad = Math.round(Math.min(canvasW, canvasH) * 0.065);
    const accent = opts.accentColor || '#f59e0b';
    const headline = (opts.headline || 'JUDUL KONTEN VIRAL').trim().toUpperCase();
    const badge = (opts.badgeText || 'WAJIB TONTON').trim().toUpperCase();

    // Wrap headline into max 3 punchy lines
    const fontSize = Math.round(Math.min(canvasW, canvasH) * (opts.aspect === '16:9' ? 0.095 : 0.078));
    ctx.font = `800 ${fontSize}px 'Outfit', system-ui, sans-serif`;
    const maxTextW = canvasW - pad * 2;
    const words = headline.split(/\s+/);
    const lines: string[] = [];
    let current = '';

    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width <= maxTextW) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
    const finalLines = lines.slice(0, 3);

    const lineStep = Math.round(fontSize * 1.12);
    const blockBottomY = canvasH - pad - 28;
    const firstLineY = blockBottomY - (finalLines.length - 1) * lineStep;

    // Draw Accent Badge above headline
    if (badge) {
      const badgeFont = Math.max(16, Math.round(fontSize * 0.34));
      ctx.font = `800 ${badgeFont}px 'Plus Jakarta Sans', sans-serif`;
      const bw = ctx.measureText(badge).width + badgeFont * 1.4;
      const bh = badgeFont * 1.75;
      const by = firstLineY - fontSize - bh * 0.55;

      ctx.fillStyle = accent;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(pad, by, bw, bh, 8);
      } else {
        ctx.rect(pad, by, bw, bh);
      }
      ctx.fill();

      ctx.fillStyle = '#020617';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, pad + badgeFont * 0.7, by + bh / 2 + 1);
    }

    // Draw High-Contrast Outlined Headline
    ctx.font = `800 ${fontSize}px 'Outfit', system-ui, sans-serif`;
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(6, Math.round(fontSize * 0.14));
    ctx.strokeStyle = '#020617';
    ctx.fillStyle = '#ffffff';

    finalLines.forEach((ln, idx) => {
      const y = firstLineY + idx * lineStep;
      ctx.strokeText(ln, pad, y);
      if (idx === finalLines.length - 1 && finalLines.length > 1) {
        ctx.fillStyle = accent;
      }
      ctx.fillText(ln, pad, y);
    });

    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.93, { position: 'top-right', highContrastBox: true });
    return { blob, url: URL.createObjectURL(blob), size: blob.size };
  } finally {
    releaseCanvas(canvas);
  }
}

