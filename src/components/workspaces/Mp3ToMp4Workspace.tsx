import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, Image as ImageIcon, Music, Film, 
  Download, RefreshCw, Check, AlertCircle, Play, Pause, 
  Sliders
} from 'lucide-react';
import { ProcessingState, ToolItem } from '../../types';
import { createMp4FromImageAndAudio } from '../../utils/videoProcessor';
import { createSampleFile } from '../../utils/aiTools';

interface Mp3ToMp4WorkspaceProps {
  tool?: ToolItem;
  onReset?: () => void;
}

export const Mp3ToMp4Workspace: React.FC<Mp3ToMp4WorkspaceProps> = ({ tool }) => {
  const presets = tool?.presetParams || {};
  // Two required upload files
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);

  // Previews
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string>('');
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string>('');
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);

  // Options
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '1:1' | '9:16'>(
    (presets.aspectRatio as '16:9' | '1:1' | '9:16') || '16:9'
  );
  const [visualizer, setVisualizer] = useState<'waves' | 'circle' | 'clean'>(
    (presets.visualizer as 'waves' | 'circle' | 'clean') || 'waves'
  );
  const [durationMode, setDurationMode] = useState<'full' | '15s' | '30s' | '60s'>(
    (presets.durationMode as 'full' | '15s' | '30s' | '60s') || 'full'
  );
  const [customTitle, setCustomTitle] = useState<string>('');

  // Processing state
  const [procState, setProcState] = useState<ProcessingState>({
    isProcessing: false,
    progress: 0,
    statusText: '',
    error: null,
    resultUrl: null,
    resultFilename: null,
    resultSize: null
  });

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlsRef = useRef<{ img: string; aud: string; out: string }>({ img: '', aud: '', out: '' });

  useEffect(() => {
    return () => {
      const u = urlsRef.current;
      if (u.img) URL.revokeObjectURL(u.img);
      if (u.aud) URL.revokeObjectURL(u.aud);
      if (u.out) URL.revokeObjectURL(u.out);
    };
  }, []);

  // Handle image upload
  const handleImageSelected = (file: File) => {
    setImageFile(file);
    if (urlsRef.current.img) URL.revokeObjectURL(urlsRef.current.img);
    const url = URL.createObjectURL(file);
    urlsRef.current.img = url;
    setImagePreviewUrl(url);
  };

  // Handle audio upload
  const handleAudioSelected = (file: File) => {
    setAudioFile(file);
    if (urlsRef.current.aud) URL.revokeObjectURL(urlsRef.current.aud);
    const url = URL.createObjectURL(file);
    urlsRef.current.aud = url;
    setAudioPreviewUrl(url);
    if (!customTitle) {
      setCustomTitle(file.name.replace(/\.[^/.]+$/, ''));
    }

    const probe = document.createElement('audio');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      setAudioDuration(probe.duration || 0);
      probe.removeAttribute('src');
      probe.load();
    };
    probe.src = url;
  };

  // Quick load samples
  const handleLoadSampleImage = async () => {
    const sample = await createSampleFile('image');
    handleImageSelected(sample);
  };

  const handleLoadSampleAudio = async () => {
    const sample = await createSampleFile('audio');
    handleAudioSelected(sample);
  };

  const toggleAudioPreview = () => {
    if (!audioRef.current) return;
    if (isPlayingAudio) {
      audioRef.current.pause();
      setIsPlayingAudio(false);
    } else {
      audioRef.current.play();
      setIsPlayingAudio(true);
    }
  };

  // Execute MP3 to MP4 creation
  const handleGenerateMp4 = async () => {
    if (!imageFile) {
      setProcState(prev => ({ ...prev, error: 'Silakan klik tombol 1 untuk upload gambar terlebih dahulu.' }));
      return;
    }
    if (!audioFile) {
      setProcState(prev => ({ ...prev, error: 'Silakan klik tombol 2 untuk upload file MP3 terlebih dahulu.' }));
      return;
    }

    try {
      if (urlsRef.current.out) {
        URL.revokeObjectURL(urlsRef.current.out);
        urlsRef.current.out = '';
      }
      setProcState({
        isProcessing: true,
        progress: 0,
        statusText: 'Menyiapkan render video MP4...',
        error: null,
        resultUrl: null,
        resultFilename: null,
        resultSize: null
      });

      // Stop audio preview if playing
      if (audioRef.current) {
        audioRef.current.pause();
        setIsPlayingAudio(false);
      }

      let maxDur: number | undefined = undefined;
      if (durationMode === '15s') maxDur = 15;
      else if (durationMode === '30s') maxDur = 30;
      else if (durationMode === '60s') maxDur = 60;

      const res = await createMp4FromImageAndAudio(imageFile, audioFile, {
        aspectRatio,
        visualizer,
        maxDuration: maxDur,
        titleText: customTitle || audioFile.name.replace(/\.[^/.]+$/, ''),
        onProgress: (p) => {
          setProcState(prev => ({
            ...prev,
            progress: p,
            statusText: `Merender frame video MP4 (${p}%)...`
          }));
        }
      });

      const baseName = audioFile.name.replace(/\.[^/.]+$/, '');
      const filename = `${baseName}_video.${res.extension}`;
      urlsRef.current.out = res.url;

      setProcState({
        isProcessing: false,
        progress: 100,
        statusText: 'Video MP4 universal berhasil dibuat!',
        error: null,
        resultUrl: res.url,
        resultFilename: filename,
        resultSize: res.size
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Gagal membuat video MP4';
      setProcState(prev => ({
        ...prev,
        isProcessing: false,
        error: errMsg
      }));
    }
  };

  const formatKB = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatSecs = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = Math.floor(s % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <div className="space-y-6">
      {/* Hidden file inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleImageSelected(e.target.files[0]);
          }
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleAudioSelected(e.target.files[0]);
          }
        }}
      />

      {audioPreviewUrl && (
        <audio
          ref={audioRef}
          src={audioPreviewUrl}
          preload="metadata"
          onEnded={() => setIsPlayingAudio(false)}
        />
      )}

      {/* Two Explicit Upload Buttons (Button 1: Upload Gambar, Button 2: Upload MP3) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* BUTTON 1: UPLOAD GAMBAR */}
        <div
          onClick={() => imageInputRef.current?.click()}
          className={`relative p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between min-h-[170px] ${
            imageFile
              ? 'border-indigo-500/60 bg-[#0f172a] shadow-lg shadow-indigo-500/10'
              : 'border-dashed border-white/20 bg-[#0b1120]/70 hover:border-indigo-400 hover:bg-[#111c33]/70'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
                imageFile ? 'bg-indigo-600 text-white' : 'bg-white/10 text-indigo-300'
              }`}>
                1
              </div>
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-indigo-400" />
                  <span>Upload Gambar Cover</span>
                </h4>
                <p className="text-xs text-slate-400">
                  {imageFile ? imageFile.name : 'Pilih foto cover (JPG, PNG, WebP)'}
                </p>
              </div>
            </div>

            {imageFile ? (
              <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <Check className="w-3.5 h-3.5" />
              </span>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLoadSampleImage();
                }}
                className="text-[11px] text-indigo-400 hover:text-white underline cursor-pointer"
              >
                Gunakan Sampel
              </button>
            )}
          </div>

          {/* Thumbnail / Action bar */}
          {imagePreviewUrl ? (
            <div className="mt-3 flex items-center justify-between pt-3 border-t border-white/10">
              <div className="flex items-center gap-2.5">
                <img
                  src={imagePreviewUrl}
                  alt="Cover Thumbnail"
                  className="w-12 h-12 rounded-lg object-cover border border-white/10"
                />
                <span className="text-xs font-mono tabular-nums text-slate-300">
                  {formatKB(imageFile?.size || 0)}
                </span>
              </div>
              <span className="text-xs text-indigo-400 hover:text-white font-medium">
                Ganti Gambar
              </span>
            </div>
          ) : (
            <div className="mt-4 py-2 px-3 bg-white/5 rounded-xl text-center text-xs text-slate-300 flex items-center justify-center gap-2">
              <Upload className="w-3.5 h-3.5 text-indigo-400" />
              <span>Klik di sini untuk unggah gambar</span>
            </div>
          )}
        </div>

        {/* BUTTON 2: UPLOAD MP3 */}
        <div
          onClick={() => audioInputRef.current?.click()}
          className={`relative p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between min-h-[170px] ${
            audioFile
              ? 'border-indigo-500/60 bg-[#0f172a] shadow-lg shadow-indigo-500/10'
              : 'border-dashed border-white/20 bg-[#0b1120]/70 hover:border-indigo-400 hover:bg-[#111c33]/70'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
                audioFile ? 'bg-indigo-600 text-white' : 'bg-white/10 text-indigo-300'
              }`}>
                2
              </div>
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Music className="w-4 h-4 text-sky-400" />
                  <span>Upload Audio MP3</span>
                </h4>
                <p className="text-xs text-slate-400 truncate max-w-[200px]">
                  {audioFile ? audioFile.name : 'Pilih trek audio (MP3, WAV, M4A)'}
                </p>
              </div>
            </div>

            {audioFile ? (
              <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <Check className="w-3.5 h-3.5" />
              </span>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLoadSampleAudio();
                }}
                className="text-[11px] text-indigo-400 hover:text-white underline cursor-pointer"
              >
                Gunakan Sampel
              </button>
            )}
          </div>

          {/* Audio info & preview play button */}
          {audioFile ? (
            <div className="mt-3 flex items-center justify-between pt-3 border-t border-white/10">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleAudioPreview();
                  }}
                  className="w-8 h-8 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center cursor-pointer shadow-md"
                >
                  {isPlayingAudio ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                </button>
                <div className="text-xs font-mono tabular-nums text-slate-300">
                  {formatKB(audioFile.size)} {audioDuration > 0 && `· ${formatSecs(audioDuration)}`}
                </div>
              </div>
              <span className="text-xs text-indigo-400 hover:text-white font-medium">
                Ganti Audio
              </span>
            </div>
          ) : (
            <div className="mt-4 py-2 px-3 bg-white/5 rounded-xl text-center text-xs text-slate-300 flex items-center justify-center gap-2">
              <Upload className="w-3.5 h-3.5 text-sky-400" />
              <span>Klik di sini untuk unggah MP3</span>
            </div>
          )}
        </div>
      </div>

      {/* Video Generation Options */}
      <div className="bg-[#0f172a] border border-white/10 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-white/10">
          <Sliders className="w-4 h-4 text-indigo-400" />
          <h4 className="text-sm font-semibold text-white">Pengaturan Video MP4</h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Aspect Ratio */}
          <div>
            <label className="text-xs text-slate-300 block mb-1.5 font-medium">Rasio Layar Video</label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: '16:9', label: '16:9', desc: 'YouTube / PC' },
                { id: '1:1', label: '1:1', desc: 'Instagram' },
                { id: '9:16', label: '9:16', desc: 'TikTok / Story' }
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAspectRatio(opt.id as any)}
                  className={`p-2 text-center rounded-lg border text-xs font-semibold transition-all ${
                    aspectRatio === opt.id
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                      : 'bg-[#111827] text-slate-300 border-white/10 hover:border-white/20'
                  }`}
                >
                  <div>{opt.label}</div>
                  <div className="text-[9px] text-slate-400 font-normal mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Visualizer Style */}
          <div>
            <label className="text-xs text-slate-300 block mb-1.5 font-medium">Visualisator Musik</label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'waves', label: 'Waveform' },
                { id: 'circle', label: 'Halo Neon' },
                { id: 'clean', label: 'Foto Bersih' }
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVisualizer(opt.id as typeof visualizer)}
                  className={`p-2 text-center rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                    visualizer === opt.id
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                      : 'bg-[#111827] text-slate-300 border-white/10 hover:border-white/20'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Duration option */}
          <div>
            <label className="text-xs text-slate-300 block mb-1.5 font-medium">Durasi Cuplikan Video</label>
            <div className="grid grid-cols-4 gap-1">
              {[
                { id: 'full', label: 'Penuh' },
                { id: '15s', label: '15s' },
                { id: '30s', label: '30s' },
                { id: '60s', label: '60s' }
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDurationMode(opt.id as any)}
                  className={`py-2 text-center rounded-lg border text-xs font-semibold transition-all ${
                    durationMode === opt.id
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                      : 'bg-[#111827] text-slate-300 border-white/10 hover:border-white/20'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Track Title display */}
        <div>
          <label className="text-xs text-slate-300 block mb-1 font-medium">Judul Lagu / Teks Tampilan</label>
          <input
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Ketik judul lagu yang ingin dicetak pada video..."
            className="w-full px-3.5 py-2 bg-[#111827] border border-white/10 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Action Button: Konversi ke MP4 */}
        <div className="pt-2 border-t border-white/10">
          {!procState.resultUrl ? (
            <button
              onClick={handleGenerateMp4}
              disabled={procState.isProcessing || !imageFile || !audioFile}
              className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 disabled:from-slate-700 disabled:to-slate-800 text-white font-bold text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              {procState.isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-white" />
                  <span>{procState.statusText || 'Sedang Membuat Video MP4...'}</span>
                </>
              ) : (
                <>
                  <Film className="w-4 h-4 text-indigo-200" />
                  <span>Konversi Gambar + MP3 Menjadi Video MP4 Sekarang</span>
                </>
              )}
            </button>
          ) : null}

          {procState.error && (
            <div className="mt-3 p-3 bg-rose-950/40 border border-rose-800/30 rounded-xl text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{procState.error}</span>
            </div>
          )}
        </div>
      </div>

      {/* HASIL VIDEO MP4 */}
      {procState.resultUrl && (
        <div className="p-6 bg-gradient-to-b from-[#0c152a] to-[#01040d] border border-cyan-500/30 rounded-2xl space-y-4 shadow-2xl animate-in fade-in zoom-in-95">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <Check className="w-4 h-4" />
              </span>
              <div>
                <h4 className="text-sm font-bold text-white">Video MP4 Siap Ditonton & Diunduh!</h4>
                <p className="text-xs text-slate-400">
                  {procState.resultFilename} · <span className="font-mono text-emerald-400 font-semibold">{formatKB(procState.resultSize || 0)}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Video Player */}
          <div className="rounded-xl overflow-hidden bg-black border border-white/10 flex justify-center max-h-[380px]">
            <video
              src={procState.resultUrl}
              preload="metadata"
              controls
              playsInline
              className="max-h-[380px] w-auto max-w-full"
            />
          </div>

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <a
              href={procState.resultUrl}
              download={procState.resultFilename || 'audio_video.mp4'}
              className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Video MP4 (.mp4)</span>
            </a>

            <button
              onClick={() => {
                if (urlsRef.current.out) {
                  URL.revokeObjectURL(urlsRef.current.out);
                  urlsRef.current.out = '';
                }
                setProcState(prev => ({ ...prev, resultUrl: null }));
              }}
              className="py-3 px-5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Ubah Pengaturan / Buat Ulang
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
