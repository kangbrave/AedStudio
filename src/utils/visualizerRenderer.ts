import {
  VisualizerPreset,
  STATIC_BACKDROPS,
  StaticBackdropId,
  MotionLoopId,
  ParticleOverlayMode
} from '../data/visualizerPresets';
import { stampCanvasWatermark } from './brandWatermark';

export interface RenderVisualizerOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  timeSec: number;
  progressRatio: number; // 0..1
  freqData: Uint8Array;
  timeData: Uint8Array;
  preset: VisualizerPreset;
  // Background settings ("Video Diam" vs "Video Gerak")
  bgMode: 'static' | 'motion';
  staticImage: HTMLImageElement | null;
  staticBackdropId: StaticBackdropId;
  motionVideo: HTMLVideoElement | null;
  motionLoopId: MotionLoopId;
  bgDim: number; // 0..0.9
  bgBlur: number; // 0..20
  kenBurns: boolean;
  // User customization overrides
  sensitivity: number; // 0.5..2.5
  glowMultiplier: number; // 0..2
  bassShake: boolean;
  showCenterEmblem: boolean;
  titleText: string;
  subtitleText: string;
  customPrimaryColor?: string | null;
}

/**
 * Generates an upbeat 16-second loopable stereo electronic synth/bass track as a WAV File
 * so users can immediately test all 240+ visualizers without needing to upload an MP3 first.
 */
export function createDemoSynthBeatFile(): File {
  const sampleRate = 22050;
  const durationSec = 8;
  const numSamples = sampleRate * durationSec;
  const numChannels = 1;
  const bytesPerSample = 2;
  const dataSize = numSamples * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const bpm = 120;
  const beatDur = 60 / bpm;
  const bassNotes = [55.0, 55.0, 65.41, 73.42, 49.0, 49.0, 65.41, 82.41];
  const arpNotes = [220, 261.63, 329.63, 440, 329.63, 261.63, 392.0, 329.63];

  let offset = 44;
  let noiseSeed = 1234567;
  const nextNoise = () => {
    noiseSeed = (noiseSeed * 16807) % 2147483647;
    return noiseSeed / 1073741823.5 - 1;
  };

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const beatPos = (t % beatDur) / beatDur;
    const barBeat = Math.floor(t / beatDur);
    const sixteenthPos = (t % (beatDur / 4)) / (beatDur / 4);
    const sixteenthIdx = Math.floor(t / (beatDur / 4));

    const kickEnv = Math.exp(-beatPos * 9.5);
    const kickFreq = 46 + 115 * Math.exp(-beatPos * 26);
    const kick = Math.sin(2 * Math.PI * kickFreq * (t % beatDur)) * kickEnv * 0.65;

    let snare = 0;
    if (barBeat % 2 === 1) {
      const snareEnv = Math.exp(-beatPos * 14);
      snare = (nextNoise() * 0.7 + Math.sin(2 * Math.PI * 185 * t) * 0.3) * snareEnv * 0.36;
    }

    const hatEnv = Math.exp(-sixteenthPos * (sixteenthIdx % 2 === 1 ? 16 : 32));
    const hat = nextNoise() * hatEnv * (sixteenthIdx % 2 === 1 ? 0.14 : 0.06);

    const bassFreq = bassNotes[Math.floor(barBeat / 2) % bassNotes.length];
    const sidechain = 0.25 + 0.75 * Math.min(1, beatPos * 2.2);
    const rawSaw = ((t * bassFreq) % 1) * 2 - 1;
    const bass = (Math.sin(2 * Math.PI * bassFreq * t) * 0.65 + rawSaw * 0.25) * sidechain * 0.32;

    const arpFreq = arpNotes[sixteenthIdx % arpNotes.length] * (barBeat % 8 >= 4 ? 1.5 : 1);
    const arpEnv = Math.exp(-sixteenthPos * 4.5) * sidechain;
    const arp = Math.sin(2 * Math.PI * arpFreq * t) * arpEnv * 0.2;

    const mono = Math.max(-0.98, Math.min(0.98, kick + snare + hat + bass + arp));
    view.setInt16(offset, (mono * 32767) | 0, true);
    offset += 2;
  }

  return new File([buffer], 'Aed_Studio_Cyber_Beat_Demo.wav', { type: 'audio/wav' });
}

function drawCoverMedia(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  mediaW: number,
  mediaH: number,
  canvasW: number,
  canvasH: number,
  scaleExtra = 1
) {
  if (!mediaW || !mediaH) return;
  const scale = Math.max(canvasW / mediaW, canvasH / mediaH) * scaleExtra;
  const drawW = mediaW * scale;
  const drawH = mediaH * scale;
  const dx = (canvasW - drawW) / 2;
  const dy = (canvasH - drawH) / 2;
  ctx.drawImage(media, dx, dy, drawW, drawH);
}

function renderProceduralMotionBackdrop(
  ctx: CanvasRenderingContext2D,
  loopId: MotionLoopId,
  w: number,
  h: number,
  t: number,
  bass: number,
  primary: string,
  secondary: string
) {
  // Base dark gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#01040d');
  baseGrad.addColorStop(0.55, '#060d24');
  baseGrad.addColorStop(1, '#020510');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  if (loopId === 'cyber-grid') {
    const horizonY = h * 0.52;
    // Glowing sun/orb on horizon
    const sunR = Math.min(w, h) * (0.16 + bass * 0.03);
    const sunGrad = ctx.createRadialGradient(w / 2, horizonY, 0, w / 2, horizonY, sunR * 1.8);
    sunGrad.addColorStop(0, primary);
    sunGrad.addColorStop(0.45, secondary);
    sunGrad.addColorStop(1, 'transparent');
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w / 2, horizonY, sunR * 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Perspective moving floor lines
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 1.4;
    const numV = 18;
    for (let i = -numV; i <= numV; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * (w * 0.015), horizonY);
      ctx.lineTo(w / 2 + i * (w * 0.14), h);
      ctx.stroke();
    }
    const speed = (t * 0.85) % 1;
    for (let j = 0; j < 12; j++) {
      const p = ((j + speed) / 12) ** 2.1;
      const y = horizonY + p * (h - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (loopId === 'star-warp') {
    const cx = w / 2;
    const cy = h / 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 95; i++) {
      const angle = (i * 137.5 * Math.PI) / 180;
      const z = ((i * 0.07 + t * (0.45 + bass * 0.35)) % 1);
      const r1 = z * z * Math.max(w, h) * 0.65;
      const r2 = r1 + (8 + z * 35 * (1 + bass));
      ctx.strokeStyle = i % 3 === 0 ? primary : i % 3 === 1 ? secondary : '#e2e8f0';
      ctx.globalAlpha = Math.min(0.85, z * 1.1);
      ctx.lineWidth = 1 + z * 2.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
      ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
      ctx.stroke();
    }
  } else if (loopId === 'bokeh-drift') {
    for (let i = 0; i < 26; i++) {
      const x = ((Math.sin(i * 12.7 + t * 0.25) * 0.5 + 0.5) * w);
      const y = ((1 - ((i * 0.13 + t * 0.08) % 1)) * (h + 120)) - 60;
      const r = (18 + (i % 5) * 16) * (1 + bass * 0.25);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, i % 2 === 0 ? primary : secondary);
      g.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (loopId === 'matrix-rain') {
    const cols = 38;
    const colW = w / cols;
    ctx.fillStyle = primary;
    for (let c = 0; c < cols; c++) {
      const speed = 0.22 + (c % 5) * 0.07;
      const headY = ((t * speed + c * 0.31) % 1.25) * h;
      for (let k = 0; k < 10; k++) {
        const y = headY - k * 18;
        if (y < 0 || y > h) continue;
        ctx.globalAlpha = (1 - k / 10) * 0.35;
        ctx.fillRect(c * colW + colW * 0.3, y, 4, 12);
      }
    }
  } else if (loopId === 'aurora-sky') {
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      const baseY = h * (0.28 + layer * 0.14);
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 24) {
        const wave =
          Math.sin(x * 0.004 + t * (0.8 + layer * 0.3)) * (45 + bass * 40) +
          Math.cos(x * 0.009 - t * 0.5) * 25;
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, baseY - 80, 0, h);
      g.addColorStop(0, layer % 2 === 0 ? primary : secondary);
      g.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = g;
      ctx.fill();
    }
  } else if (loopId === 'plasma-wave') {
    for (let i = 0; i < 4; i++) {
      const cx = w * (0.5 + 0.32 * Math.sin(t * (0.4 + i * 0.15) + i * 1.7));
      const cy = h * (0.5 + 0.32 * Math.cos(t * (0.35 + i * 0.12) + i * 2.1));
      const rad = Math.max(w, h) * (0.38 + bass * 0.08);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, i % 2 === 0 ? primary : secondary);
      g.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }
  ctx.restore();
}

function renderParticlesOverlay(
  ctx: CanvasRenderingContext2D,
  mode: ParticleOverlayMode,
  w: number,
  h: number,
  t: number,
  bass: number,
  colorA: string,
  colorB: string
) {
  if (mode === 'none') return;
  ctx.save();
  const count = mode === 'bokeh-orbs' ? 28 : 56;

  for (let i = 0; i < count; i++) {
    const color = i % 2 === 0 ? colorA : colorB;
    if (mode === 'stardust') {
      const x = ((i * 97.3 + Math.sin(t * 0.7 + i) * 28) % w + w) % w;
      const y = ((i * 53.1 - t * (18 + (i % 4) * 8)) % h + h) % h;
      const r = (1.2 + (i % 3) * 1.1) * (1 + bass * 0.6);
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 3 + i);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'rising-embers') {
      const x = ((i * 71.7 + Math.sin(t * 1.5 + i) * 35) % w + w) % w;
      const prog = ((t * (0.14 + (i % 5) * 0.04) + i * 0.09) % 1);
      const y = h - prog * h;
      const r = (1.5 + (1 - prog) * 3) * (1 + bass * 0.5);
      ctx.globalAlpha = (1 - prog) * 0.75;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'bokeh-orbs') {
      const x = ((i * 113.5 + Math.cos(t * 0.4 + i) * 45) % w + w) % w;
      const y = ((i * 89.2 + Math.sin(t * 0.35 + i) * 45) % h + h) % h;
      const r = (8 + (i % 5) * 7) * (1 + bass * 0.35);
      ctx.globalAlpha = 0.14 + bass * 0.1;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'cyber-bits') {
      const x = ((i * 83.9) % w);
      const y = ((i * 67.3 - t * (35 + (i % 3) * 20)) % h + h) % h;
      const s = 3 + (i % 3) * 2;
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x, y, s, s);
    } else if (mode === 'warp-streaks') {
      const cx = w / 2;
      const cy = h / 2;
      const ang = (i / count) * Math.PI * 2 + t * 0.12;
      const p = ((t * 0.55 + i * 0.07) % 1);
      const r1 = p * Math.min(w, h) * 0.55;
      const r2 = r1 + 10 + bass * 26;
      ctx.globalAlpha = p * 0.65;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function renderVisualizerFrame(opts: RenderVisualizerOptions): void {
  const {
    ctx,
    width: w,
    height: h,
    timeSec: t,
    progressRatio,
    freqData,
    timeData,
    preset,
    bgMode,
    staticImage,
    staticBackdropId,
    motionVideo,
    motionLoopId,
    bgDim,
    bgBlur,
    kenBurns,
    sensitivity,
    glowMultiplier,
    bassShake,
    showCenterEmblem,
    titleText,
    subtitleText,
    customPrimaryColor
  } = opts;

  const primary = customPrimaryColor || preset.palette.primary;
  const secondary = preset.palette.secondary;
  const accent = preset.palette.accent;

  // Compute sub-bass, mid, and high energy (0..1)
  let bassSum = 0;
  const bassBins = Math.min(12, freqData.length);
  for (let i = 0; i < bassBins; i++) bassSum += freqData[i];
  const bassEnergy = Math.min(1.4, ((bassSum / Math.max(1, bassBins)) / 255) * sensitivity * preset.bassPunch);

  let midSum = 0;
  for (let i = 12; i < Math.min(64, freqData.length); i++) midSum += freqData[i];
  const midEnergy = Math.min(1.3, ((midSum / 52) / 255) * sensitivity);

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Optional camera beat shake
  if (bassShake && bassEnergy > 0.55) {
    const shakeAmt = (bassEnergy - 0.55) * 14;
    const sx = Math.sin(t * 53) * shakeAmt;
    const sy = Math.cos(t * 47) * shakeAmt;
    ctx.translate(sx, sy);
  }

  // =========================================================
  // LAYER 1: BACKGROUND ("Video Diam" OR "Video Gerak")
  // =========================================================
  ctx.save();
  if (bgBlur > 0) {
    ctx.filter = `blur(${bgBlur}px)`;
  }

  if (bgMode === 'static') {
    if (staticImage && staticImage.complete && staticImage.naturalWidth > 0) {
      const kbScale = kenBurns ? 1.06 + Math.sin(t * 0.25) * 0.04 + bassEnergy * 0.03 : 1.02 + bassEnergy * 0.02;
      drawCoverMedia(ctx, staticImage, staticImage.naturalWidth, staticImage.naturalHeight, w, h, kbScale);
    } else {
      const backdrop = STATIC_BACKDROPS.find((b) => b.id === staticBackdropId) || STATIC_BACKDROPS[0];
      const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.72);
      grad.addColorStop(0, backdrop.colors[1]);
      grad.addColorStop(0.65, backdrop.colors[0]);
      grad.addColorStop(1, backdrop.colors[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
  } else {
    // Motion Video Mode
    if (motionVideo && motionVideo.readyState >= 2 && motionVideo.videoWidth > 0) {
      const vScale = 1.02 + bassEnergy * 0.025;
      drawCoverMedia(ctx, motionVideo, motionVideo.videoWidth, motionVideo.videoHeight, w, h, vScale);
    } else {
      renderProceduralMotionBackdrop(ctx, motionLoopId, w, h, t, bassEnergy, primary, secondary);
    }
  }
  ctx.restore();

  // Dimming vignette overlay for crisp visualizer contrast
  if (bgDim > 0) {
    ctx.fillStyle = `rgba(1, 4, 13, ${bgDim})`;
    ctx.fillRect(-20, -20, w + 40, h + 40);
  }

  // =========================================================
  // LAYER 2: ATMOSPHERIC PARTICLES
  // =========================================================
  renderParticlesOverlay(ctx, preset.particleMode, w, h, t, bassEnergy, primary, secondary);

  // =========================================================
  // LAYER 3: 16 CORE AUDIO-REACTIVE VISUALIZER ENGINES
  // =========================================================
  const cx = w / 2;
  const cy = h / 2;
  const minDim = Math.min(w, h);
  const baseRadius = minDim * (0.17 + bassEnergy * 0.035);

  ctx.save();
  if (glowMultiplier > 0) {
    ctx.shadowColor = customPrimaryColor || preset.palette.glow;
    ctx.shadowBlur = preset.glowStrength * glowMultiplier;
  }

  const sampleFreq = (normIdx: number): number => {
    const clamped = Math.max(0, Math.min(0.999, normIdx));
    const bin = Math.floor(clamped * Math.min(freqData.length * 0.68, 180));
    return Math.min(1.35, (freqData[bin] / 255) * sensitivity);
  };

  switch (preset.engine) {
    case 'radial-bars': {
      const count = preset.barCount;
      const rot = t * preset.rotationSpeed;
      ctx.lineCap = preset.variantStyle === 2 ? 'butt' : 'round';
      for (let i = 0; i < count; i++) {
        const symPos = ((i * preset.symmetry) % count) / count;
        const mirrorPos = symPos > 0.5 ? 1 - symPos : symPos;
        const val = sampleFreq(mirrorPos * 1.6);
        const angle = (i / count) * Math.PI * 2 + rot;
        const barLen = Math.max(4, val * minDim * 0.22);

        const rStart = preset.variantStyle === 1 ? baseRadius - barLen * 0.28 : baseRadius;
        const rEnd = baseRadius + barLen;

        const grad = ctx.createLinearGradient(
          cx + Math.cos(angle) * rStart,
          cy + Math.sin(angle) * rStart,
          cx + Math.cos(angle) * rEnd,
          cy + Math.sin(angle) * rEnd
        );
        grad.addColorStop(0, primary);
        grad.addColorStop(1, val > 0.7 ? accent : secondary);

        ctx.strokeStyle = grad;
        ctx.lineWidth = preset.thickness * (minDim / 720);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * rStart, cy + Math.sin(angle) * rStart);
        ctx.lineTo(cx + Math.cos(angle) * rEnd, cy + Math.sin(angle) * rEnd);
        ctx.stroke();

        // Floating peak dots on variant 2
        if (preset.variantStyle === 2 && val > 0.15) {
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(angle) * (rEnd + 7), cy + Math.sin(angle) * (rEnd + 7), 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'neon-ring-wave': {
      const points = preset.barCount;
      const rings = preset.variantStyle + 2; // 2..4 harmonic rings
      for (let rIdx = 0; rIdx < rings; rIdx++) {
        ctx.beginPath();
        const rot = t * preset.rotationSpeed * (rIdx % 2 === 0 ? 1 : -1.3);
        for (let i = 0; i <= points; i++) {
          const idx = i % points;
          const symPos = ((idx * preset.symmetry) % points) / points;
          const mirrorPos = symPos > 0.5 ? 1 - symPos : symPos;
          const val = sampleFreq(mirrorPos * 1.5);
          const ang = (idx / points) * Math.PI * 2 + rot;
          const rad =
            baseRadius * (0.92 + rIdx * 0.14) +
            val * minDim * (0.15 - rIdx * 0.025) +
            Math.sin(ang * 6 + t * 4) * 5;
          const px = cx + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = rIdx === 0 ? primary : rIdx === 1 ? secondary : accent;
        ctx.lineWidth = (preset.thickness + (rIdx === 0 ? 1.2 : 0)) * (minDim / 720);
        ctx.stroke();
      }
      break;
    }

    case 'trap-bass-shock': {
      // Shockwave outer rings on heavy bass
      for (let s = 1; s <= 3; s++) {
        const pulseR = baseRadius * (1 + s * 0.22 * bassEnergy) + ((t * 90 + s * 45) % (minDim * 0.25));
        ctx.globalAlpha = Math.max(0.08, (1 - pulseR / (minDim * 0.55)) * 0.5 * bassEnergy);
        ctx.strokeStyle = s % 2 === 0 ? secondary : primary;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Aggressive spiky polygon spectrum
      const spikes = preset.barCount;
      ctx.beginPath();
      for (let i = 0; i <= spikes; i++) {
        const idx = i % spikes;
        const mirror = Math.abs((idx / spikes) * 2 - 1);
        const val = sampleFreq(1 - mirror);
        const ang = (idx / spikes) * Math.PI * 2 - Math.PI / 2 + t * preset.rotationSpeed;
        const spikeBoost = idx % 2 === 0 ? val * minDim * 0.24 : val * minDim * 0.08;
        const r = baseRadius * (1 + bassEnergy * 0.18) + spikeBoost;
        const x = cx + Math.cos(ang) * r;
        const y = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      const fillG = ctx.createRadialGradient(cx, cy, baseRadius * 0.7, cx, cy, baseRadius * 2.1);
      fillG.addColorStop(0, primary);
      fillG.addColorStop(0.65, secondary);
      fillG.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = fillG;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5 * (minDim / 720);
      ctx.stroke();
      break;
    }

    case 'seismic-pulse-orb': {
      const rings = 6 + preset.variantStyle * 2;
      for (let r = rings; r >= 1; r--) {
        const bandVal = sampleFreq(r / rings);
        const radius = (r / rings) * minDim * 0.42 * (0.75 + bandVal * 0.45);
        ctx.beginPath();
        for (let a = 0; a <= 72; a++) {
          const ang = (a / 72) * Math.PI * 2 + t * preset.rotationSpeed * (r % 2 === 0 ? 1 : -1);
          const wobble = Math.sin(ang * preset.symmetry * 2 + t * 5) * bandVal * 16;
          const px = cx + Math.cos(ang) * (radius + wobble);
          const py = cy + Math.sin(ang) * (radius + wobble);
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = r % 2 === 0 ? primary : secondary;
        ctx.globalAlpha = 0.35 + (1 - r / rings) * 0.6;
        ctx.lineWidth = (1.5 + bandVal * 3) * (minDim / 720);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'dual-mirror-eq': {
      const bars = preset.barCount;
      const usableW = w * 0.84;
      const startX = (w - usableW) / 2;
      const barStep = usableW / bars;
      const barW = Math.max(2, barStep * 0.66);
      const baseY = preset.variantStyle === 0 ? h * 0.78 : cy;

      for (let i = 0; i < bars; i++) {
        const norm = preset.symmetry === 2 ? Math.abs((i / (bars - 1)) * 2 - 1) : i / bars;
        const val = sampleFreq(preset.symmetry === 2 ? norm : norm * 0.85);
        const bh = Math.max(4, val * h * (preset.variantStyle === 0 ? 0.46 : 0.32));
        const x = startX + i * barStep;

        const grad = ctx.createLinearGradient(x, baseY - bh, x, baseY + bh);
        grad.addColorStop(0, accent);
        grad.addColorStop(0.5, primary);
        grad.addColorStop(1, secondary);
        ctx.fillStyle = grad;

        // Top bar
        ctx.beginPath();
        ctx.roundRect(x, baseY - bh, barW, bh, 3);
        ctx.fill();

        // Mirror bottom reflection
        if (preset.variantStyle !== 0) {
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.roundRect(x, baseY + 3, barW, bh * 0.85, 3);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else {
          ctx.globalAlpha = 0.22;
          ctx.fillRect(x, baseY + 4, barW, bh * 0.3);
          ctx.globalAlpha = 1;
        }
      }
      break;
    }

    case 'led-matrix-retro': {
      const cols = preset.barCount;
      const rows = 18;
      const usableW = w * 0.84;
      const startX = (w - usableW) / 2;
      const colW = usableW / cols;
      const brickW = Math.max(3, colW * 0.72);
      const totalH = h * 0.52;
      const bottomY = h * 0.8;
      const rowH = totalH / rows;
      const brickH = Math.max(3, rowH * 0.68);

      for (let c = 0; c < cols; c++) {
        const norm = preset.symmetry === 2 ? Math.abs((c / (cols - 1)) * 2 - 1) : c / cols;
        const val = sampleFreq(norm * 0.9);
        const activeRows = Math.min(rows, Math.round(val * rows));
        const x = startX + c * colW;

        for (let r = 0; r < activeRows; r++) {
          const y = bottomY - (r + 1) * rowH;
          if (r > rows * 0.78) ctx.fillStyle = accent;
          else if (r > rows * 0.45) ctx.fillStyle = secondary;
          else ctx.fillStyle = primary;
          ctx.fillRect(x, y, brickW, brickH);
        }
      }
      break;
    }

    case 'oscilloscope-pro': {
      const layers = preset.symmetry; // 1..3
      for (let l = 0; l < layers; l++) {
        ctx.beginPath();
        const sliceW = (w * 0.88) / timeData.length;
        const startX = w * 0.06;
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          const phase = Math.sin(i * 0.05 + t * 4 + l * 1.4) * (l * 12 * midEnergy);
          const y = cy + v * h * 0.28 * sensitivity + phase;
          const x = startX + i * sliceW;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = l === 0 ? primary : l === 1 ? secondary : accent;
        ctx.lineWidth = (preset.thickness + (l === 0 ? 1.2 : 0)) * (minDim / 720);
        ctx.stroke();
      }
      break;
    }

    case 'aurora-ribbons': {
      const ribbons = 4;
      for (let r = 0; r < ribbons; r++) {
        ctx.beginPath();
        const segs = 64;
        for (let i = 0; i <= segs; i++) {
          const norm = i / segs;
          const val = sampleFreq(Math.abs(norm * 2 - 1) * 0.85);
          const x = norm * w;
          const wave =
            Math.sin(norm * Math.PI * (3 + r) + t * (2 + r * 0.5)) * (h * 0.06 + val * h * 0.16);
          const y = cy + (r - 1.5) * 26 + wave;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = r % 2 === 0 ? primary : r === 1 ? secondary : accent;
        ctx.lineWidth = (preset.thickness + 1) * (minDim / 720);
        ctx.stroke();
      }
      break;
    }

    case 'cyber-horizon-3d': {
      const horizonY = h * 0.56;
      // Audio reactive mountain silhouette along the horizon
      ctx.beginPath();
      ctx.moveTo(w * 0.05, horizonY);
      const pts = preset.barCount;
      for (let i = 0; i <= pts; i++) {
        const norm = i / pts;
        const mirror = Math.abs(norm * 2 - 1);
        const val = sampleFreq((1 - mirror) * 0.9);
        const x = w * 0.05 + norm * (w * 0.9);
        const y = horizonY - val * h * 0.28;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w * 0.95, horizonY);
      ctx.closePath();

      const mGrad = ctx.createLinearGradient(0, horizonY - h * 0.3, 0, horizonY);
      mGrad.addColorStop(0, accent);
      mGrad.addColorStop(0.55, primary);
      mGrad.addColorStop(1, 'rgba(6, 12, 29, 0.2)');
      ctx.fillStyle = mGrad;
      ctx.fill();
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // 3D grid floor reacting to bass
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 1.5;
      for (let i = -12; i <= 12; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * (w * 0.02), horizonY);
        ctx.lineTo(cx + i * (w * 0.12), h * 0.92);
        ctx.stroke();
      }
      const scroll = (t * (1.2 + bassEnergy * 0.8)) % 1;
      for (let r = 0; r < 8; r++) {
        const p = ((r + scroll) / 8) ** 2;
        const y = horizonY + p * (h * 0.36);
        ctx.beginPath();
        ctx.moveTo(w * (0.5 - 0.45 * (0.3 + p * 0.7)), y);
        ctx.lineTo(w * (0.5 + 0.45 * (0.3 + p * 0.7)), y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'diamond-prism': {
      const sides = preset.symmetry; // 4, 6, 8
      const layers = 9;
      for (let l = 1; l <= layers; l++) {
        const val = sampleFreq((l / layers) * 0.85);
        const r = (l / layers) * minDim * 0.42 * (0.82 + val * 0.38);
        const rot = t * preset.rotationSpeed + l * 0.14 * (preset.variantStyle === 1 ? -1 : 1);
        ctx.beginPath();
        for (let s = 0; s <= sides; s++) {
          const ang = (s / sides) * Math.PI * 2 + rot;
          const x = cx + Math.cos(ang) * r;
          const y = cy + Math.sin(ang) * r;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = l % 3 === 0 ? accent : l % 2 === 0 ? secondary : primary;
        ctx.lineWidth = (1.6 + val * 2.5) * (minDim / 720);
        ctx.stroke();
      }
      break;
    }

    case 'mandala-kaleido': {
      const folds = preset.symmetry; // 6, 8, 12
      const rot = t * preset.rotationSpeed;
      for (let f = 0; f < folds; f++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((f / folds) * Math.PI * 2 + rot);

        ctx.beginPath();
        const steps = 28;
        for (let s = 0; s <= steps; s++) {
          const p = s / steps;
          const val = sampleFreq(p * 0.85);
          const r = minDim * 0.06 + p * minDim * 0.34 * (0.65 + val * 0.55);
          const spread = Math.sin(p * Math.PI) * (0.28 + val * 0.32);
          const x = Math.cos(spread) * r;
          const y = Math.sin(spread) * r;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let s = steps; s >= 0; s--) {
          const p = s / steps;
          const val = sampleFreq(p * 0.85);
          const r = minDim * 0.06 + p * minDim * 0.34 * (0.65 + val * 0.55);
          const spread = -Math.sin(p * Math.PI) * (0.28 + val * 0.32);
          ctx.lineTo(Math.cos(spread) * r, Math.sin(spread) * r);
        }
        ctx.closePath();
        ctx.strokeStyle = f % 2 === 0 ? primary : secondary;
        ctx.lineWidth = preset.thickness * 0.85 * (minDim / 720);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'dna-double-helix': {
      const nodes = preset.barCount;
      const spanW = w * 0.82;
      const startX = (w - spanW) / 2;
      for (let i = 0; i < nodes; i++) {
        const p = i / (nodes - 1);
        const val = sampleFreq(Math.abs(p * 2 - 1) * 0.85);
        const x = startX + p * spanW;
        const phase = p * Math.PI * 5 + t * (2.5 + preset.rotationSpeed);
        const amp = (h * 0.1 + val * h * 0.16);
        const y1 = cy + Math.sin(phase) * amp;
        const y2 = cy - Math.sin(phase) * amp;

        // Connecting rung
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y1);
        ctx.lineTo(x, y2);
        ctx.stroke();

        // Strand orbs
        ctx.globalAlpha = 1;
        const orbR = (3.5 + val * 5.5) * (minDim / 720);
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.arc(x, y1, orbR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(x, y2, orbR, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'galaxy-vortex': {
      const arms = preset.symmetry; // 3, 4, 6
      const dotsPerArm = Math.floor(preset.barCount / arms);
      for (let a = 0; a < arms; a++) {
        const armOffset = (a / arms) * Math.PI * 2;
        for (let d = 1; d <= dotsPerArm; d++) {
          const p = d / dotsPerArm;
          const val = sampleFreq((1 - p) * 0.9);
          const spiralAng = armOffset + p * 4.6 - t * preset.rotationSpeed;
          const rad = minDim * 0.04 + p * minDim * 0.42 * (0.85 + bassEnergy * 0.2);
          const x = cx + Math.cos(spiralAng) * rad;
          const y = cy + Math.sin(spiralAng) * rad;
          const dotR = (1.8 + val * 6.5) * (minDim / 720);

          ctx.fillStyle = d % 3 === 0 ? accent : d % 2 === 0 ? primary : secondary;
          ctx.globalAlpha = 0.45 + val * 0.55;
          ctx.beginPath();
          ctx.arc(x, y, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'laser-club-beams': {
      const beams = preset.barCount;
      const originY = preset.variantStyle === 1 ? 0 : h;
      for (let b = 0; b < beams; b++) {
        const p = b / (beams - 1);
        const val = sampleFreq(Math.abs(p * 2 - 1) * 0.9);
        const srcX = w * (0.15 + p * 0.7);
        const sway = Math.sin(t * (1.8 + preset.rotationSpeed) + b * 0.55) * w * 0.25;
        const targetX = cx + (p - 0.5) * w * 1.15 + sway;
        const targetY = preset.variantStyle === 1 ? h : 0;

        const lGrad = ctx.createLinearGradient(srcX, originY, targetX, targetY);
        lGrad.addColorStop(0, b % 2 === 0 ? primary : secondary);
        lGrad.addColorStop(1, 'transparent');

        ctx.globalAlpha = 0.15 + val * 0.65;
        ctx.strokeStyle = lGrad;
        ctx.lineWidth = (1.5 + val * 6) * (minDim / 720);
        ctx.beginPath();
        ctx.moveTo(srcX, originY);
        ctx.lineTo(targetX, targetY);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'fountain-sparks': {
      const streams = preset.barCount;
      for (let i = 0; i < streams; i++) {
        const p = i / streams;
        const val = sampleFreq(Math.abs(p * 2 - 1) * 0.85);
        const ang = (i / streams) * Math.PI * 2 + t * preset.rotationSpeed;
        const dist = baseRadius + val * minDim * 0.27;
        const x = cx + Math.cos(ang) * dist;
        const y = cy + Math.sin(ang) * dist;

        ctx.fillStyle = val > 0.65 ? accent : i % 2 === 0 ? primary : secondary;
        ctx.beginPath();
        ctx.arc(x, y, (2.2 + val * 4.5) * (minDim / 720), 0, Math.PI * 2);
        ctx.fill();

        // Inner tail
        ctx.globalAlpha = 0.4;
        ctx.strokeStyle = primary;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * baseRadius, cy + Math.sin(ang) * baseRadius);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      break;
    }

    case 'vinyl-hud-deck': {
      const rot = t * preset.rotationSpeed;
      // Outer HUD telemetry arcs
      for (let arc = 0; arc < 4; arc++) {
        const val = sampleFreq(arc * 0.22);
        const r = baseRadius * (1.28 + arc * 0.18);
        const startA = rot * (arc % 2 === 0 ? 1 : -1.4) + arc;
        const spanA = Math.PI * (0.45 + val * 0.85);
        ctx.strokeStyle = arc % 2 === 0 ? primary : secondary;
        ctx.lineWidth = (2.5 + val * 4) * (minDim / 720);
        ctx.beginPath();
        ctx.arc(cx, cy, r, startA, startA + spanA);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, r, startA + Math.PI, startA + Math.PI + spanA);
        ctx.stroke();
      }

      // Fine radial ticks
      const ticks = preset.barCount;
      for (let i = 0; i < ticks; i++) {
        const val = sampleFreq((i % (ticks / 2)) / (ticks / 2));
        const a = (i / ticks) * Math.PI * 2 + rot * 0.5;
        const r1 = baseRadius * 1.06;
        const r2 = r1 + 5 + val * minDim * 0.09;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();

  // =========================================================
  // LAYER 4: CENTER EMBLEM DISC & TEXT HUD OVERLAY
  // =========================================================
  const isCircularFamily =
    preset.engine === 'radial-bars' ||
    preset.engine === 'neon-ring-wave' ||
    preset.engine === 'trap-bass-shock' ||
    preset.engine === 'fountain-sparks' ||
    preset.engine === 'vinyl-hud-deck';

  if (showCenterEmblem && isCircularFamily) {
    const discR = baseRadius * 0.88;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, discR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (staticImage && staticImage.complete && staticImage.naturalWidth > 0) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.35);
      ctx.drawImage(staticImage, -discR, -discR, discR * 2, discR * 2);
      ctx.restore();
      ctx.fillStyle = 'rgba(1, 4, 13, 0.35)';
      ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
    } else {
      const dGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, discR);
      dGrad.addColorStop(0, '#0a1633');
      dGrad.addColorStop(1, '#01040d');
      ctx.fillStyle = dGrad;
      ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
    }
    ctx.restore();

    // Crisp glowing rim around center disc
    ctx.save();
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.5 * (minDim / 720);
    ctx.beginPath();
    ctx.arc(cx, cy, discR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Song Title & Artist Typography Overlay
  if (titleText.trim() || subtitleText.trim()) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 12;

    const textBaseY = h * 0.885;
    if (titleText.trim()) {
      const titleFontPx = Math.max(18, Math.round(minDim * 0.042));
      ctx.font = `800 ${titleFontPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(titleText.trim(), cx, textBaseY);
    }
    if (subtitleText.trim()) {
      const subFontPx = Math.max(11, Math.round(minDim * 0.021));
      ctx.font = `600 ${subFontPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(241, 245, 249, 0.78)';
      ctx.fillText(subtitleText.trim(), cx, textBaseY + Math.max(18, minDim * 0.034));
    }
    ctx.restore();
  }

  // Subtle Progress Bar at Bottom Edge
  if (progressRatio > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, h - 4, w, 4);
    const pGrad = ctx.createLinearGradient(0, 0, w, 0);
    pGrad.addColorStop(0, primary);
    pGrad.addColorStop(1, secondary);
    ctx.fillStyle = pGrad;
    ctx.fillRect(0, h - 4, w * Math.min(1, progressRatio), 4);
    ctx.restore();
  }

  // Universal Brand Watermark ("AED STUDIO | AEDKACRUT")
  stampCanvasWatermark(ctx, w, h, { position: 'bottom-right', offsetBottom: 6 });

  ctx.restore();
}
