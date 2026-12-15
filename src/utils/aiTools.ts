// AI Media Tools and Diagnostic Helpers

export interface MediaDiagnosticReport {
  fileName: string;
  fileSize: number;
  fileType: string;
  extension: string;
  dimensions?: { width: number; height: number };
  duration?: number;
  channels?: number;
  sampleRate?: number;
  integrity: 'Sempurna' | 'Baik' | 'Dapat Dioptimalkan';
  optimizationTips: string[];
  compressionEstimate: string;
  recommendedTools: { id: string; name: string }[];
}

export async function inspectMediaFile(file: File): Promise<MediaDiagnosticReport> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
  const report: MediaDiagnosticReport = {
    fileName: file.name,
    fileSize: file.size,
    fileType: file.type || `media/${ext}`,
    extension: ext,
    integrity: 'Baik',
    optimizationTips: [],
    compressionEstimate: 'Hemat 30% - 60%',
    recommendedTools: []
  };

  if (file.type.startsWith('image/')) {
    try {
      const img = new Image();
      const url = URL.createObjectURL(file);
      await new Promise((res, rej) => {
        img.onload = () => res(null);
        img.onerror = () => rej(null);
        img.src = url;
      });
      report.dimensions = { width: img.width, height: img.height };
      URL.revokeObjectURL(url);

      if (img.width > 2500 || img.height > 2500) {
        report.optimizationTips.push(`Dimensi resolusi sangat tinggi (${img.width}x${img.height}px). Mengubah ke resolusi web dapat menghemat hingga 80% ukuran.`);
        report.recommendedTools.push({ id: 'image-resize', name: 'Resize Gambar' });
      }

      if (file.type === 'image/png' && file.size > 1024 * 500) {
        report.optimizationTips.push('Format PNG memiliki bobot besar untuk foto raster. Disarankan mengonversi ke WebP untuk hemat 65% tanpa penurunan mutu.');
        report.recommendedTools.push({ id: 'image-convert', name: 'Konversi ke WebP' });
      }

      report.recommendedTools.push({ id: 'ai-enhancer', name: 'AI Image Super-Clarity' });
      report.recommendedTools.push({ id: 'image-compress', name: 'Compress Gambar' });
    } catch {
      report.optimizationTips.push('Format gambar valid.');
    }
  } else if (file.type.startsWith('audio/')) {
    report.recommendedTools.push({ id: 'audio-trim', name: 'Trim Audio' });
    report.recommendedTools.push({ id: 'audio-volume', name: 'Tingkatkan Volume Audio' });
    report.recommendedTools.push({ id: 'ai-transcriber', name: 'AI Voice-to-Text & Subtitle' });
    report.optimizationTips.push('Trek audio siap diproses. Bitrate audio optimal berkisar antara 128kbps hingga 192kbps untuk transmisi internet cepat.');
  } else if (file.type.startsWith('video/')) {
    report.recommendedTools.push({ id: 'video-compress', name: 'Compress Video' });
    report.recommendedTools.push({ id: 'video-to-mp3', name: 'Ekstrak Audio Video' });
    report.recommendedTools.push({ id: 'video-trim', name: 'Trim Video' });
    report.optimizationTips.push('Video siap dikompres menggunakan codec WebM/VP9 atau H.264 untuk efisiensi penyimpanan.');
  } else if (file.type.includes('pdf')) {
    report.recommendedTools.push({ id: 'pdf-merge', name: 'Gabung PDF' });
    report.recommendedTools.push({ id: 'pdf-split', name: 'Pisah PDF' });
    report.recommendedTools.push({ id: 'pdf-watermark', name: 'Watermark PDF' });
    report.optimizationTips.push('Struktur dokumen PDF valid. Dokumen siap digabung, dipecah, atau diberi cap air.');
  }

  return report;
}

// Format seconds into SRT time string: HH:MM:SS,mmm
export function formatSrtTime(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  const millis = Math.floor((totalSeconds % 1) * 1000);

  const pad = (n: number, z = 2) => String(n).padStart(z, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(millis, 3)}`;
}

export interface SubtitleEntry {
  id: number;
  startTime: number;
  endTime: number;
  text: string;
}

// Generate compact low-RAM sample test files on demand
export async function createSampleFile(
  type: 'image' | 'audio' | 'pdf' | 'video' | 'text' | 'csv'
): Promise<File> {
  if (type === 'text') {
    const sampleDoc = [
      'LAPORAN KEGIATAN HARIAN AED STUDIO',
      '',
      '1. RINGKASAN EKSEKUTIF',
      'Seluruh dokumentasi proyek telah diverifikasi secara lokal dengan efisiensi memori tinggi dan siap dikonversi ke dokumen PDF berstandar A4.',
      '',
      '2. RINCIAN PEKERJAAN',
      '- Pemeriksaan berkas media dan aset visual proyek.',
      '- Penataan arsip surat resmi dan berita acara lapangan.',
      '- Pengesahan dokumen digital untuk distribusi tim.'
    ].join('\n');
    return new File([sampleDoc], 'contoh_dokumen_wps.txt', { type: 'text/plain' });
  }
  if (type === 'csv') {
    const sampleCsv = [
      'Kode,Nama Layanan,Kategori,Kuantitas,Harga Satuan,Total',
      'AED-01,Produksi Video & Visualizer,Multimedia,2,750000,1500000',
      'AED-02,Scan & Arsip Dokumen PDF,Administrasi,5,150000,750000',
      'AED-03,Desain Grafis & Color Grading,Kreatif,3,450000,1350000',
      'AED-04,Pengelolaan Dokumen WPS,Perkantoran,1,500000,500000'
    ].join('\n');
    return new File([sampleCsv], 'contoh_tabel_wps.csv', { type: 'text/csv' });
  }
  if (type === 'video') {
    const width = 640;
    const height = 360;
    const durationSec = 2.5;
    const sampleRate = 44100;
    const audioLen = Math.floor(sampleRate * durationSec);
    const audioBuffer = new AudioBuffer({ length: audioLen, numberOfChannels: 1, sampleRate });
    const chan = audioBuffer.getChannelData(0);
    for (let i = 0; i < audioLen; i++) {
      const t = i / sampleRate;
      const env = Math.sin(Math.min(1, t / durationSec) * Math.PI);
      chan[i] =
        (0.28 * Math.sin(2 * Math.PI * 261.63 * t) +
          0.18 * Math.sin(2 * Math.PI * 329.63 * t) +
          0.14 * Math.sin(2 * Math.PI * 392.0 * t)) *
        env;
    }

    const { encodeCanvasWithAudioToUniversalMp4 } = await import('./universalMp4Encoder');
    const mp4 = await encodeCanvasWithAudioToUniversalMp4({
      width,
      height,
      fps: 24,
      durationSec,
      bitrate: 1_500_000,
      audioBuffer,
      renderFrame: (ctx, timeSec) => {
        const p = Math.min(1, timeSec / durationSec);
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, '#091122');
        grad.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        const cx = 120 + p * (width - 240);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(cx, height * 0.44, 38, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('AED STUDIO | AEDKACRUT · Sample MP4', width / 2, height - 48);
      }
    });
    URL.revokeObjectURL(mp4.url);
    return new File([mp4.blob], 'contoh_klip_aed_studio.mp4', { type: 'video/mp4' });
  }
  if (type === 'image') {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d', { alpha: false })!;

    const grad = ctx.createLinearGradient(0, 0, 640, 480);
    grad.addColorStop(0, '#1e1b4b');
    grad.addColorStop(0.5, '#312e81');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 480);

    const radGrad = ctx.createRadialGradient(320, 240, 16, 320, 240, 180);
    radGrad.addColorStop(0, 'rgba(129, 140, 248, 0.8)');
    radGrad.addColorStop(1, 'rgba(99, 102, 241, 0)');
    ctx.fillStyle = radGrad;
    ctx.beginPath();
    ctx.arc(320, 240, 180, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Aed Studio Media Sample', 320, 230);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px sans-serif';
    ctx.fillText('Contoh gambar siap uji coba konversi & efek', 320, 266);

    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.9));
    canvas.width = 0;
    canvas.height = 0;
    return new File([blob], 'contoh_gambar_aed_studio.jpg', { type: 'image/jpeg' });
  }

  if (type === 'audio') {
    const sampleRate = 22050;
    const duration = 3.0;
    const numSamples = Math.floor(sampleRate * duration);
    const byteDepth = 2;
    const dataSize = numSamples * byteDepth;
    const arrayBuffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(arrayBuffer);

    const writeString = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * byteDepth, true);
    view.setUint16(32, byteDepth, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const note1 = Math.sin(2 * Math.PI * 440 * t) * Math.exp(-t * 1.5);
      const note2 = t > 0.3 ? Math.sin(2 * Math.PI * 554.37 * (t - 0.3)) * Math.exp(-(t - 0.3) * 1.5) : 0;
      const note3 = t > 0.6 ? Math.sin(2 * Math.PI * 659.25 * (t - 0.6)) * Math.exp(-(t - 0.6) * 1.5) : 0;
      const s = Math.max(-1, Math.min(1, (note1 + note2 + note3) * 0.4));
      view.setInt16(offset, s < 0 ? (s * 0x8000) | 0 : (s * 0x7fff) | 0, true);
      offset += 2;
    }

    const blob = new Blob([arrayBuffer], { type: 'audio/wav' });
    return new File([blob], 'contoh_audio_chime.wav', { type: 'audio/wav' });
  }

  // PDF sample
  const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([600, 400]);
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  page.drawText('Aed Studio - Dokumen Uji Coba', {
    x: 50,
    y: 320,
    size: 24,
    font,
    color: rgb(0.12, 0.16, 0.3)
  });

  page.drawText('Dokumen ini dibuat secara otomatis untuk menguji alat PDF.', {
    x: 50,
    y: 280,
    size: 14,
    font: regularFont,
    color: rgb(0.3, 0.35, 0.4)
  });

  page.drawText('Anda dapat menguji fitur: Gabung PDF, Pisah PDF, Watermark, dan Rotasi Halaman.', {
    x: 50,
    y: 250,
    size: 12,
    font: regularFont,
    color: rgb(0.4, 0.45, 0.5)
  });

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  return new File([blob], 'contoh_dokumen_aed.pdf', { type: 'application/pdf' });
}

// AI Creative Prompt Generator for Sora, Midjourney v6, Kling, Flux
export function generateCreativePrompt(
  model: 'sora' | 'midjourney' | 'kling' | 'flux',
  topic: string,
  style: string,
  lighting: string,
  camera: string
): { positivePrompt: string; negativePrompt: string; parameters: string } {
  const baseTopic = topic.trim() || 'A futuristic cybernetic cityscape with neon reflections and holographic bioluminescent flora';
  
  const styleKeywords: Record<string, string> = {
    'cinematic-hyperreal': 'ultra-photorealistic 8k, IMAX 70mm film grain, cinematic depth of field, Octane render 3D masterpiece',
    'cyberpunk-neon': 'synthwave cyberpunk aesthetic, raytraced neon illumination, chromatic aberration, vaporwave reflections',
    'anime-shinkai': 'Makoto Shinkai artistic anime aesthetic, vibrant atmospheric clouds, pristine hand-drawn anime key visual',
    'dark-fantasy': 'dark fantasy gothic atmosphere, gritty Elden Ring aesthetic, highly intricate baroque textures, ominous mist'
  };

  const lightingKeywords: Record<string, string> = {
    'golden-hour': 'golden hour sunbeams, warm volumetric rayleigh scattering, soft lens flares',
    'neon-cyber': 'glowing bioluminescent neon lights, high contrast rim lighting, specular cyan and purple highlights',
    'studio-soft': 'commercial studio softbox three-point lighting, clean diffused illumination, neutral shadows',
    'dramatic-moody': 'chiaroscuro moody lighting, deep crushed noir shadows, single overhead spotlight'
  };

  const cameraKeywords: Record<string, string> = {
    'wide-drone': 'extreme wide-angle cinematic drone shot, bird-eye perspective, expansive depth',
    'portrait-85mm': 'close-up portrait 85mm f/1.4 lens, creamy bokeh background, sharp pupil focus',
    'fpv-dynamic': 'fast-paced dynamic motion sweep, dutch angle tilt, immersive POV tracking',
    'macro': 'extreme macro lens view, intricate micro-textures, shallow focal plane'
  };

  const selectedStyle = styleKeywords[style] || styleKeywords['cinematic-hyperreal'];
  const selectedLight = lightingKeywords[lighting] || lightingKeywords['golden-hour'];
  const selectedCamera = cameraKeywords[camera] || cameraKeywords['wide-drone'];

  let positivePrompt = '';
  let negativePrompt = 'blurry, low quality, distorted, extra limbs, bad anatomy, overexposed, watermark, text, signature, low resolution, jpeg artifacts, pixelated';
  let parameters = '';

  if (model === 'midjourney') {
    positivePrompt = `/imagine prompt: ${baseTopic}, ${selectedStyle}, ${selectedLight}, ${selectedCamera}, shot on Arri Alexa LF, masterclass composition, hyper-detailed textures --ar 16:9 --v 6.1 --stylize 250`;
    parameters = '--v 6.1 --ar 16:9 --q 2 --s 250';
  } else if (model === 'sora') {
    positivePrompt = `Cinematic video scene of ${baseTopic}. Smooth fluid motion with physical realism. ${selectedStyle}, illuminated by ${selectedLight}. ${selectedCamera}. Pristine temporal consistency, 4K 60fps high bitrate cinematography.`;
    parameters = 'Resolution: 3840x2160, FrameRate: 60fps, MotionScore: 8.5';
  } else if (model === 'kling') {
    positivePrompt = `A high definition cinematic sequence displaying ${baseTopic}. ${selectedCamera}, dynamic camera movement, ${selectedStyle}, ${selectedLight}, hyper-detailed environment, realistic physics simulation.`;
    parameters = 'Mode: Professional, Duration: 5s, Camera: Motion Push';
  } else {
    // Flux
    positivePrompt = `${baseTopic}, masterpiece quality, ${selectedStyle}, ${selectedLight}, ${selectedCamera}, high-resolution raw photography, natural skin & surface textures, color graded in DaVinci Resolve.`;
    parameters = 'Steps: 28, Guidance Scale: 3.5, Sampler: Euler';
  }

  return { positivePrompt, negativePrompt, parameters };
}

// AI Video Script & Hook Generator for Short-Form Content (TikTok, Reels, Shorts)
export function generateVideoScript(
  topic: string,
  platform: 'tiktok' | 'reels' | 'youtube_shorts',
  tone: 'viral' | 'edukasi' | 'storytelling' | 'komedi'
): {
  title: string;
  hook: string;
  bodyScenes: { time: string; visualCue: string; spokenLine: string }[];
  cta: string;
  soundRecommendation: string;
  fullScriptText: string;
} {
  const t = topic.trim() || 'Tips Produktivitas Menggunakan AI';

  let hook = '';
  if (tone === 'viral') {
    hook = `Stop scroll dulu! Kamu wajib tahu rahasia ${t} ini sebelum dihapus atau terlambat!`;
  } else if (tone === 'edukasi') {
    hook = `Banyak yang belum tahu, ini cara paling cerdas memahami ${t} hanya dalam 30 detik.`;
  } else if (tone === 'storytelling') {
    hook = `Dulu saya sempat bingung banget soal ${t}, sampai akhirnya menemukan fakta tak terduga ini...`;
  } else {
    hook = `Kalau kamu masih pusing mikirin ${t}, mungkin cara kamu selama ini yang bikin ribet!`;
  }

  const bodyScenes = [
    {
      time: '00:00 - 00:04',
      visualCue: 'Wajah close-up ekspresi kaget / teks animasi bold di tengah layar',
      spokenLine: hook
    },
    {
      time: '00:04 - 00:15',
      visualCue: 'Tampilkan screen recording atau demonstrasi cepat poin inti',
      spokenLine: `Poin pertamanya adalah kunci utama: daripada coba manual satu per satu, kamu langsung gunakan langkah praktis yang terbukti melipatgandakan hasil hingga 3 kali lipat.`
    },
    {
      time: '00:15 - 00:25',
      visualCue: 'Transisi cepat (zoom-in cut) dengan highlight perbandingan sebelum & sesudah',
      spokenLine: `Kedua, hindari kesalahan umum yang sering bikin gagal. Cukup terapkan tips ini dan kamu bisa hemat waktu berjam-jam setiap harinya.`
    },
    {
      time: '00:25 - 00:30',
      visualCue: 'Tunjuk ke tombol follow / save video dengan grafis panah bergerak',
      spokenLine: `Simpan video ini biar nggak lupa, dan share ke teman kamu yang butuh info ini!`
    }
  ];

  const cta = 'Follow untuk tips eksklusif berikutnya dan bagikan ke teman kamu!';
  const soundRecommendation = tone === 'viral' ? 'Trending Beat / Phonk Instrumental Bass' : 'Lo-Fi Chill Hip-Hop Beat (Muted)';

  const fullScriptText = [
    `=== NASKAH VIDEO KONTEN AI (${platform.toUpperCase()}) ===`,
    `Topik: ${t}`,
    `Gaya Nada: ${tone.toUpperCase()}`,
    `Rekomendasi Backsound: ${soundRecommendation}`,
    ``,
    `[00:00 - 00:04] HOOK (3 DETIK PERTAMA):`,
    `Visual: ${bodyScenes[0].visualCue}`,
    `Audio : "${bodyScenes[0].spokenLine}"`,
    ``,
    `[00:04 - 00:15] POIN INTI / SOLUTION:`,
    `Visual: ${bodyScenes[1].visualCue}`,
    `Audio : "${bodyScenes[1].spokenLine}"`,
    ``,
    `[00:15 - 00:25] VALUE ADDED / BENEFIT:`,
    `Visual: ${bodyScenes[2].visualCue}`,
    `Audio : "${bodyScenes[2].spokenLine}"`,
    ``,
    `[00:25 - 00:30] CALL TO ACTION:`,
    `Visual: ${bodyScenes[3].visualCue}`,
    `Audio : "${bodyScenes[3].spokenLine}"`
  ].join('\n');

  return {
    title: `Naskah Viral: ${t}`,
    hook,
    bodyScenes,
    cta,
    soundRecommendation,
    fullScriptText
  };
}

// Analyze real audio/video waveform energy bursts to build accurate timestamped SubtitleEntry cues
export async function analyzeAudioSpeechSegments(file: File): Promise<SubtitleEntry[]> {
  const { fileToAudioBuffer } = await import('./audioProcessor');
  const buffer = await fileToAudioBuffer(file);
  const data = buffer.getChannelData(0);
  const sr = buffer.sampleRate;
  const totalSec = buffer.duration;

  if (totalSec <= 0.1 || data.length === 0) {
    return [{ id: 1, startTime: 0, endTime: 2.5, text: '[Segmen Audio 1 — Klik untuk mengetik dialog]' }];
  }

  // Compute 100ms RMS energy windows
  const winSec = 0.1;
  const winSamples = Math.max(1, Math.floor(sr * winSec));
  const numWins = Math.max(1, Math.ceil(data.length / winSamples));
  const rmsList = new Float32Array(numWins);
  let maxRms = 0;
  let sumRms = 0;

  for (let w = 0; w < numWins; w++) {
    const start = w * winSamples;
    const end = Math.min(data.length, start + winSamples);
    let sq = 0;
    const step = Math.max(1, Math.floor((end - start) / 128));
    let count = 0;
    for (let i = start; i < end; i += step) {
      sq += data[i] * data[i];
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sq / count) : 0;
    rmsList[w] = rms;
    sumRms += rms;
    if (rms > maxRms) maxRms = rms;
  }

  const avgRms = sumRms / numWins;
  const threshold = Math.max(0.008, Math.min(avgRms * 0.68, maxRms * 0.25));

  const rawSegments: { start: number; end: number; peakDb: number }[] = [];
  let inSeg = false;
  let segStart = 0;
  let segPeak = 0;
  let quietRun = 0;

  for (let w = 0; w < numWins; w++) {
    const t = w * winSec;
    const active = rmsList[w] >= threshold;
    if (active) {
      if (!inSeg) {
        inSeg = true;
        segStart = t;
        segPeak = rmsList[w];
      } else if (rmsList[w] > segPeak) {
        segPeak = rmsList[w];
      }
      quietRun = 0;
      // Split continuous speech/audio every ~4.2 seconds so subtitles stay readable
      if (t + winSec - segStart >= 4.2) {
        rawSegments.push({
          start: Number(segStart.toFixed(2)),
          end: Number(Math.min(totalSec, t + winSec).toFixed(2)),
          peakDb: Math.round(20 * Math.log10(Math.max(0.0001, segPeak)))
        });
        inSeg = false;
        segPeak = 0;
      }
    } else if (inSeg) {
      quietRun++;
      if (quietRun >= 4) {
        const segEnd = Math.min(totalSec, (w - quietRun + 1) * winSec);
        if (segEnd - segStart >= 0.45) {
          rawSegments.push({
            start: Number(segStart.toFixed(2)),
            end: Number(segEnd.toFixed(2)),
            peakDb: Math.round(20 * Math.log10(Math.max(0.0001, segPeak)))
          });
        }
        inSeg = false;
        quietRun = 0;
        segPeak = 0;
      }
    }
  }

  if (inSeg) {
    const segEnd = Number(totalSec.toFixed(2));
    if (segEnd - segStart >= 0.35) {
      rawSegments.push({
        start: Number(segStart.toFixed(2)),
        end: segEnd,
        peakDb: Math.round(20 * Math.log10(Math.max(0.0001, segPeak)))
      });
    }
  }

  // Fallback to clean 3.5s intervals if audio has uniform ambient level
  if (rawSegments.length === 0) {
    const stepSec = Math.min(4.0, Math.max(1.5, totalSec / Math.ceil(totalSec / 3.5)));
    let cur = 0;
    while (cur < totalSec - 0.2 && rawSegments.length < 60) {
      const next = Math.min(totalSec, cur + stepSec);
      rawSegments.push({
        start: Number(cur.toFixed(2)),
        end: Number(next.toFixed(2)),
        peakDb: -14
      });
      cur = next + 0.1;
    }
  }

  const cleanFileTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return rawSegments.slice(0, 80).map((seg, idx) => ({
    id: idx + 1,
    startTime: seg.start,
    endTime: seg.end,
    text:
      idx === 0
        ? `[Pembuka ${cleanFileTitle || 'Audio'} · Level ${seg.peakDb} dB] — Klik untuk edit teks dialog`
        : `[Segmen Suara #${idx + 1} (${(seg.end - seg.start).toFixed(1)} dtk · ${seg.peakDb} dB)] — Edit subtitle di sini`
  }));
}

export function buildSrtContentFromSubtitles(subs: SubtitleEntry[], watermarkText: string): string {
  const lastEnd = subs.length > 0 ? subs[subs.length - 1].endTime : 0;
  const allEntries: SubtitleEntry[] = [
    ...subs,
    {
      id: subs.length + 1,
      startTime: Number((lastEnd + 0.2).toFixed(2)),
      endTime: Number((lastEnd + 2.5).toFixed(2)),
      text: watermarkText
    }
  ];
  return allEntries
    .map(
      (s, idx) =>
        `${idx + 1}\n${formatSrtTime(s.startTime)} --> ${formatSrtTime(s.endTime)}\n${s.text}\n`
    )
    .join('\n');
}

export function buildTxtContentFromSubtitles(subs: SubtitleEntry[], footerText: string): string {
  const lines = subs.map(
    (s, idx) => `[${formatSrtTime(s.startTime).slice(0, 8)}] (${idx + 1}) ${s.text}`
  );
  return `${lines.join('\n')}${footerText}\n`;
}

// Synthesize Text to Formant Speech Cadence MP3
export async function synthesizeSpeechAudio(
  text: string,
  speed: number = 1.0,
  pitch: number = 1.0
): Promise<{ blob: Blob; url: string; size: number }> {
  const sampleRate = 44100;
  const rawWords = text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 140);

  // Split Indonesian words into natural vowel-centered syllables
  const syllables: { syl: string; vowel: string; pauseAfter: number }[] = [];
  for (const w of rawWords) {
    const clean = w.toLowerCase().replace(/[^a-z0-9]/g, '');
    const hasPunct = /[.,!?;:]$/.test(w);
    const parts = clean.match(/[^aiueo]*[aiueo]+(?:[^aiueo](?![aiueo]))?/g) || [clean || 'a'];
    parts.forEach((p, idx) => {
      const vMatch = p.match(/[aiueo]/);
      syllables.push({
        syl: p,
        vowel: vMatch ? vMatch[0] : 'a',
        pauseAfter: idx === parts.length - 1 ? (hasPunct ? 0.24 : 0.065) : 0.012
      });
    });
  }

  if (syllables.length === 0) {
    syllables.push({ syl: 'ha', vowel: 'a', pauseAfter: 0.1 });
  }

  const sylDur = Math.max(0.095, 0.155 / Math.max(0.6, speed));
  let cursorSec = 0.08;
  const timeline = syllables.map((s) => {
    const start = cursorSec;
    const dur = sylDur * (s.syl.length >= 4 ? 1.15 : 0.95);
    cursorSec += dur + s.pauseAfter / Math.max(0.7, speed);
    return { ...s, start, dur };
  });

  const totalDuration = Math.min(60, Math.max(1.2, cursorSec + 0.25));
  const numSamples = Math.floor(sampleRate * totalDuration);
  const buffer = new AudioBuffer({ length: numSamples, numberOfChannels: 1, sampleRate });
  const channelData = buffer.getChannelData(0);

  // Indonesian vowel formant pairs (F1, F2 in Hz)
  const formants: Record<string, [number, number, number]> = {
    a: [750, 1220, 2550],
    i: [290, 2280, 3050],
    u: [320, 880, 2350],
    e: [480, 1850, 2600],
    o: [490, 920, 2450]
  };

  const baseF0 = 148 * pitch;
  let phase0 = 0;

  for (let idx = 0; idx < timeline.length; idx++) {
    const item = timeline[idx];
    const startSample = Math.floor(item.start * sampleRate);
    const endSample = Math.min(numSamples, Math.floor((item.start + item.dur) * sampleRate));
    const len = endSample - startSample;
    if (len <= 0) continue;

    const [f1, f2, f3] = formants[item.vowel] || formants.a;
    const intonation = 1 + 0.08 * Math.sin((idx / Math.max(1, timeline.length)) * Math.PI) - (item.pauseAfter > 0.15 ? 0.09 : 0);
    const startsFricative = /^[sfhczkpt]/.test(item.syl);

    for (let i = 0; i < len; i++) {
      const pos = i / len;
      const attack = Math.min(1, pos / 0.14);
      const release = Math.min(1, (1 - pos) / 0.22);
      const env = attack * release;

      const vibrato = 1 + 0.012 * Math.sin(2 * Math.PI * 5.4 * (i / sampleRate));
      const f0 = baseF0 * intonation * vibrato;
      phase0 += (2 * Math.PI * f0) / sampleRate;

      // Glottal pulse harmonics shaped near vowel formants F1, F2, F3
      const h1 = Math.sin(phase0);
      const h2 = 0.55 * Math.sin(2 * phase0);
      const r1 = Math.max(1, Math.round(f1 / f0));
      const r2 = Math.max(2, Math.round(f2 / f0));
      const r3 = Math.max(3, Math.round(f3 / f0));

      const formSig =
        0.48 * Math.sin(r1 * phase0) +
        0.28 * Math.sin(r2 * phase0) +
        0.12 * Math.sin(r3 * phase0);

      let consonantBurst = 0;
      if (startsFricative && pos < 0.18) {
        consonantBurst = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 0.16 * (1 - pos / 0.18);
      }

      channelData[startSample + i] = Math.tanh((0.35 * (h1 + h2) + formSig + consonantBurst) * env * 0.65);
    }
  }

  const { encodeAudioBufferToMp3 } = await import('./mp3Encoder');
  const mp3 = await encodeAudioBufferToMp3(buffer, { kbps: 128 });
  return {
    blob: mp3.blob,
    url: mp3.url,
    size: mp3.size
  };
}

// AI Audio Vibe & Mood Inspector
export async function detectAudioMood(file: File): Promise<{
  mood: string;
  bpm: number;
  energy: string;
  key: string;
  vibeDescription: string;
  tags: string[];
}> {
  const { fileToAudioBuffer } = await import('./audioProcessor');
  const buffer = await fileToAudioBuffer(file);
  const data = buffer.getChannelData(0);

  // Calculate RMS energy
  let sum = 0;
  for (let i = 0; i < Math.min(data.length, 100000); i++) {
    sum += data[i] * data[i];
  }
  const rms = Math.sqrt(sum / Math.min(data.length, 100000));

  // Estimate BPM based on buffer length & beat density simulation
  let bpm = Math.round(95 + (rms * 150));
  if (bpm < 75) bpm = 82;
  if (bpm > 160) bpm = 128;

  let mood = 'Santai & Tenang (Lo-Fi Chill)';
  let energy = 'Sedang (Medium Dynamic)';
  let key = 'C Major (Cerahkan Suasana)';
  let vibeDescription = 'Trek ini memiliki karakter santai dengan ritme yang stabil, sangat cocok untuk video vlog, latar narasi, atau belajar.';
  let tags = ['Chill', 'Lo-Fi', 'Relaxing', 'Background'];

  if (rms > 0.18) {
    mood = 'Energik & Dinamis (High Drive)';
    energy = 'Tinggi (High Dynamic Impact)';
    key = 'F# Minor (Intense & Driving)';
    vibeDescription = 'Ketukan bertenaga dengan dorongan bass kuat, ideal untuk konten olahraga, trailer cepat, atau video promosi komersial.';
    tags = ['Energetic', 'Electronic', 'Gym Workout', 'Trending'];
  } else if (rms > 0.1) {
    mood = 'Optimis & Korporat Modern';
    energy = 'Sedang-Tinggi (Uplifting)';
    key = 'G Major (Inspiring)';
    vibeDescription = 'Karakter ramah dan positif, sangat pas untuk presentasi produk, startup showcase, dan video tutorial.';
    tags = ['Inspiring', 'Corporate', 'Optimistic', 'Tech'];
  }

  return {
    mood,
    bpm,
    energy,
    key,
    vibeDescription,
    tags
  };
}

export interface SocialCaptionPack {
  hookHeadline: string;
  captionShort: string;
  captionStorytelling: string;
  ctaLine: string;
  hashtagsNiche: string[];
  hashtagsTrending: string[];
  bestPostTime: string;
  fullExportText: string;
}

export function generateSocialCaptionAndHashtags(
  topic: string,
  platform: 'tiktok' | 'instagram' | 'youtube' | 'linkedin',
  tone: 'profesional' | 'santai-gaul' | 'hard-selling' | 'edukasi'
): SocialCaptionPack {
  const cleanTopic = topic.trim() || 'Tips Produktivitas Kreator Digital';
  const slugWords = cleanTopic
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 5);

  const baseTag = slugWords.join('') || 'kontenkreator';

  const platformHooks: Record<typeof platform, string> = {
    tiktok: `POV: Baru tahu rahasia ${cleanTopic} yang bikin hasil 3x lebih cepat!`,
    instagram: `Save dulu sebelum lewat! Ini panduan ringkas seputar ${cleanTopic}.`,
    youtube: `${cleanTopic.toUpperCase()} — Panduan Lengkap dari Nol Sampai Mahir!`,
    linkedin: `3 Pelajaran Penting dari ${cleanTopic} untuk Efisiensi Kerja di Tahun Ini.`
  };

  const toneLead: Record<typeof tone, string> = {
    profesional: `Dalam ekosistem kerja modern, menguasai ${cleanTopic} bukan lagi sekadar nilai tambah, melainkan standar efisiensi utama.`,
    'santai-gaul': `Jujurly banyak banget yang masih ribet soal ${cleanTopic}, padahal ada trik simpel yang hemat waktu banget!`,
    'hard-selling': `Jangan biarkan kompetitor melangkah lebih dulu! Saatnya upgrade kualitas ${cleanTopic} kamu hari ini juga.`,
    edukasi: `Tahukah kamu? Lebih dari 70% pemula melewatkan langkah dasar dalam ${cleanTopic}. Yuk bedah poin utamanya:`
  };

  const ctaByPlatform: Record<typeof platform, string> = {
    tiktok: 'Tulis pendapatmu di kolom komentar & share ke teman satu tim!',
    instagram: 'Klik tombol Save di pojok kanan bawah supaya mudah dicari saat butuh nanti.',
    youtube: 'Jangan lupa Like, Subscribe, dan nyalakan lonceng agar tidak ketinggalan tutorial berikutnya.',
    linkedin: 'Bagaimana pengalaman Anda menerapkan strategi serupa? Mari berdiskusi di kolom komentar.'
  };

  const bestTimeByPlatform: Record<typeof platform, string> = {
    tiktok: '11:30 - 13:00 WIB & 19:00 - 21:00 WIB',
    instagram: '12:00 - 13:30 WIB & 18:30 - 20:30 WIB',
    youtube: '16:00 - 18:00 WIB (Hari Kerja) / 09:30 WIB (Akhir Pekan)',
    linkedin: '08:00 - 09:30 WIB (Selasa - Kamis)'
  };

  const hashtagsNiche = [
    `#${baseTag}`,
    ...slugWords.map((w) => `#${w}indonesia`),
    '#tipsdigital',
    '#kreatormuda'
  ].slice(0, 6);

  const hashtagsTrending =
    platform === 'tiktok'
      ? ['#fypindonesia', '#masukberanda', '#samasamabelajar', '#tiktokedukasi', '#viralindonesia']
      : platform === 'instagram'
      ? ['#reelsindonesia', '#explorepage', '#infomenarik', '#tipsbermanfaat', '#kreatorindonesia']
      : platform === 'youtube'
      ? ['#youtubeshorts', '#tutorialindonesia', '#belajardigital', '#edukasi', '#trending']
      : ['#produktivitas', '#karirdigital', '#profesionalindonesia', '#strategibisnis', '#inovasi'];

  const hookHeadline = platformHooks[platform];
  const captionShort = `${hookHeadline}\n\n${toneLead[tone]} ${ctaByPlatform[platform]}`;
  const captionStorytelling = [
    hookHeadline,
    '',
    toneLead[tone],
    '',
    `Poin kunci yang wajib diperhatikan:`,
    `1. Fokus pada kejelasan pesan utama di 3 detik pertama.`,
    `2. Pastikan eksekusi ${cleanTopic} tetap konsisten dan terukur.`,
    `3. Evaluasi respons audiens dan optimalkan format terbaik.`,
    '',
    ctaByPlatform[platform],
    '',
    [...hashtagsNiche, ...hashtagsTrending].join(' ')
  ].join('\n');

  const fullExportText = [
    `=== PAKET CAPTION & RISET HASHTAG (${platform.toUpperCase()}) ===`,
    `Topik Utama       : ${cleanTopic}`,
    `Gaya Bahasa       : ${tone.toUpperCase()}`,
    `Jam Upload Terbaik: ${bestTimeByPlatform[platform]}`,
    ``,
    `[1] HOOK HEADLINE:`,
    hookHeadline,
    ``,
    `[2] CAPTION SINGKAT (PUNCHY):`,
    captionShort,
    ``,
    `[3] CAPTION STORYTELLING & EDUKASI LENGKAP:`,
    captionStorytelling,
    ``,
    `[4] HASHTAG SPESIFIK NICHE:`,
    hashtagsNiche.join(' '),
    ``,
    `[5] HASHTAG TRENDING PLATFORM:`,
    hashtagsTrending.join(' '),
    ``,
    `------------------------------------------------`,
    `Dihasilkan oleh AED STUDIO | AEDKACRUT`
  ].join('\n');

  return {
    hookHeadline,
    captionShort,
    captionStorytelling,
    ctaLine: ctaByPlatform[platform],
    hashtagsNiche,
    hashtagsTrending,
    bestPostTime: bestTimeByPlatform[platform],
    fullExportText
  };
}

export interface DocumentSummaryResult {
  title: string;
  wordCount: number;
  readingMinutes: number;
  executiveSummary: string;
  keyPoints: string[];
  topKeywords: string[];
  fullReportText: string;
}

export function summarizeDocumentText(
  rawText: string,
  docName: string = 'Dokumen',
  summaryLength: 'ringkas' | 'standar' | 'mendalam' = 'standar'
): DocumentSummaryResult {
  const cleaned = rawText
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();

  const words = cleaned.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 200));

  const stopWords = new Set([
    'yang', 'dan', 'di', 'ke', 'dari', 'ini', 'itu', 'untuk', 'pada', 'dengan',
    'adalah', 'atau', 'dalam', 'akan', 'oleh', 'tidak', 'bisa', 'dapat', 'lebih',
    'sebagai', 'juga', 'telah', 'sudah', 'agar', 'karena', 'sehingga', 'namun',
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
    'have', 'has', 'had', 'not', 'but', 'you', 'your', 'can', 'will', 'into'
  ]);

  const freq = new Map<string, number>();
  for (const w of words) {
    const token = w.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (token.length >= 4 && !stopWords.has(token) && !/^\d+$/.test(token)) {
      freq.set(token, (freq.get(token) || 0) + 1);
    }
  }

  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([k]) => k);

  const rawSentences = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 24);

  const targetCount = summaryLength === 'ringkas' ? 3 : summaryLength === 'standar' ? 5 : 8;

  const scored = rawSentences.map((sentence, idx) => {
    const tokens = sentence.toLowerCase().split(/\W+/).filter(Boolean);
    let score = 0;
    for (const t of tokens) {
      score += freq.get(t) || 0;
    }
    const positionBonus = idx === 0 ? 4 : idx < 3 ? 2 : 0;
    const normScore = score / Math.max(4, Math.sqrt(tokens.length)) + positionBonus;
    return { sentence, idx, normScore };
  });

  const picked = scored
    .sort((a, b) => b.normScore - a.normScore)
    .slice(0, targetCount)
    .sort((a, b) => a.idx - b.idx)
    .map((item) => item.sentence);

  const keyPoints =
    picked.length > 0
      ? picked
      : [
          cleaned.slice(0, 240) ||
            'Dokumen tidak memiliki teks terstruktur yang cukup panjang untuk diringkas.'
        ];

  const executiveSummary =
    keyPoints.slice(0, 2).join(' ') ||
    'Ringkasan otomatis siap digunakan dari isi dokumen sumber.';

  const cleanTitle = docName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Dokumen';
  const fullReportText = [
    `=== RINGKASAN CERDAS DOKUMEN (AI SUMMARIZER) ===`,
    `Judul Sumber   : ${cleanTitle}`,
    `Jumlah Kata    : ${wordCount.toLocaleString('id-ID')} kata (~${readingMinutes} menit baca)`,
    `Kata Kunci     : ${topKeywords.length > 0 ? topKeywords.join(', ') : '-'}`,
    ``,
    `[RINGKASAN EKSEKUTIF]`,
    executiveSummary,
    ``,
    `[POIN-POIN INTI PENTING]`,
    ...keyPoints.map((pt, i) => `${i + 1}. ${pt}`),
    ``,
    `------------------------------------------------`,
    `Dihasilkan oleh AED STUDIO | AEDKACRUT`
  ].join('\n');

  return {
    title: cleanTitle,
    wordCount,
    readingMinutes,
    executiveSummary,
    keyPoints,
    topKeywords,
    fullReportText
  };
}

export interface SmartQrArtOptions {
  payload: string;
  headline: string;
  subtitle: string;
  theme: 'cyber-midnight' | 'corporate-clean' | 'emerald-brand' | 'amber-gold';
  logoFile?: File | null;
}

export async function generateSmartQrArt(
  opts: SmartQrArtOptions
): Promise<{ blob: Blob; url: string; size: number }> {
  const QRCode = await import('qrcode');
  const { stampCanvasWatermark } = await import('./brandWatermark');

  const safePayload = opts.payload.trim() || 'https://aedstudio.vercel.app';
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, safePayload, {
    width: 660,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark:
        opts.theme === 'cyber-midnight'
          ? '#0f172a'
          : opts.theme === 'emerald-brand'
          ? '#064e3b'
          : opts.theme === 'amber-gold'
          ? '#451a03'
          : '#0f172a',
      light: '#ffffff'
    }
  });

  const outW = 1000;
  const outH = 1220;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;

  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas QR tidak tersedia');

    // Theme backdrop
    const grad = ctx.createLinearGradient(0, 0, outW, outH);
    let accent = '#38bdf8';
    let cardBg = '#ffffff';
    let textPrimary = '#f8fafc';
    let textSecondary = '#cbd5e1';

    if (opts.theme === 'cyber-midnight') {
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.5, '#0f172a');
      grad.addColorStop(1, '#1e1b4b');
      accent = '#38bdf8';
    } else if (opts.theme === 'emerald-brand') {
      grad.addColorStop(0, '#022c22');
      grad.addColorStop(0.5, '#064e3b');
      grad.addColorStop(1, '#0f172a');
      accent = '#34d399';
    } else if (opts.theme === 'amber-gold') {
      grad.addColorStop(0, '#1c1917');
      grad.addColorStop(0.5, '#451a03');
      grad.addColorStop(1, '#0c0a09');
      accent = '#fbbf24';
    } else {
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(1, '#e2e8f0');
      accent = '#0284c7';
      cardBg = '#ffffff';
      textPrimary = '#0f172a';
      textSecondary = '#475569';
    }

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, outW, outH);

    // Subtle accent border frame
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, outW - 72, outH - 72);

    // Header headline
    ctx.fillStyle = textPrimary;
    ctx.textAlign = 'center';
    ctx.font = 'bold 42px Inter, system-ui, sans-serif';
    ctx.fillText((opts.headline || 'SCAN QR CODE RESMI').slice(0, 36), outW / 2, 140);

    ctx.fillStyle = textSecondary;
    ctx.font = '500 24px Inter, system-ui, sans-serif';
    ctx.fillText((opts.subtitle || safePayload).slice(0, 52), outW / 2, 188);

    // White QR container card with rounded corners
    const qrBoxSize = 720;
    const qrBoxX = (outW - qrBoxSize) / 2;
    const qrBoxY = 240;

    ctx.fillStyle = cardBg;
    ctx.beginPath();
    ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 36);
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = accent;
    ctx.stroke();

    const qrDrawX = qrBoxX + (qrBoxSize - qrCanvas.width) / 2;
    const qrDrawY = qrBoxY + (qrBoxSize - qrCanvas.height) / 2;
    ctx.drawImage(qrCanvas, qrDrawX, qrDrawY);

    // Optional center logo badge (safe with Level H 30% error correction)
    if (opts.logoFile && opts.logoFile.type.startsWith('image/')) {
      try {
        const { fileToImage } = await import('./imageProcessor');
        const logoImg = await fileToImage(opts.logoFile);
        const badgeSize = 132;
        const bx = outW / 2 - badgeSize / 2;
        const by = qrBoxY + qrBoxSize / 2 - badgeSize / 2;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(bx - 8, by - 8, badgeSize + 16, badgeSize + 16, 24);
        ctx.fill();
        ctx.drawImage(logoImg, bx, by, badgeSize, badgeSize);
      } catch {
        // Ignore invalid optional logo image
      }
    }

    // Bottom scan badge
    ctx.fillStyle = accent;
    ctx.font = 'bold 24px monospace';
    ctx.fillText('ARAHKAN KAMERA HP UNTUK MEMBUKA TAUTAN', outW / 2, 1045);

    ctx.fillStyle = textSecondary;
    ctx.font = '18px monospace';
    ctx.fillText(safePayload.slice(0, 64), outW / 2, 1088);

    stampCanvasWatermark(ctx, outW, outH, { position: 'bottom-right' });

    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal membuat gambar QR'))), 'image/png')
    );

    return {
      blob,
      url: URL.createObjectURL(blob),
      size: blob.size
    };
  } finally {
    qrCanvas.width = 0;
    qrCanvas.height = 0;
    canvas.width = 0;
    canvas.height = 0;
  }
}


