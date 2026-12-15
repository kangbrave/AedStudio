import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, Pause, Download, RefreshCw, Scissors, Volume2, 
  RotateCcw, Sparkles, Plus, Trash2, FileAudio
} from 'lucide-react';
import { ToolItem, ProcessingState } from '../../types';
import { 
  trimAudio, changeAudioVolume, reverseAudio, mergeAudioFiles, 
  compressAudio, convertAudio, extractWaveformData,
  adjustAudioSpeedAndPitch, applyAudioEqualizer, applyAudioFade, adjustAudioChannels,
  applyAudioLofiAndRadio, normalizeAndTrimSilenceAudio
} from '../../utils/audioProcessor';

interface AudioWorkspaceProps {
  tool: ToolItem;
  file: File;
  onResetFile: () => void;
}

export const AudioToolWorkspace: React.FC<AudioWorkspaceProps> = ({ tool, file, onResetFile }) => {
  const engineId = tool.engineId || tool.id;
  const presets = tool.presetParams || {};

  const [audioUrl, setAudioUrl] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [wavePeaks, setWavePeaks] = useState<number[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const resultUrlRef = useRef<string>('');

  // Settings
  const [trimStart, setTrimStart] = useState<number>(0);
  const [trimEnd, setTrimEnd] = useState<number>(5);
  const [volumeGain, setVolumeGain] = useState<number>(
    typeof presets.volumeGain === 'number' ? presets.volumeGain : 1.5
  );
  const [compressLevel, setCompressLevel] = useState<'high' | 'medium' | 'low'>(
    (presets.compressLevel as 'high' | 'medium' | 'low') || 'medium'
  );

  // New audio settings
  const [speedRate, setSpeedRate] = useState<number>(
    typeof presets.speedRate === 'number' ? presets.speedRate : 1.25
  );
  const [bassGain, setBassGain] = useState<number>(
    typeof presets.bassGain === 'number' ? presets.bassGain : 8
  );
  const [midGain, setMidGain] = useState<number>(
    typeof presets.midGain === 'number' ? presets.midGain : 2
  );
  const [trebleGain, setTrebleGain] = useState<number>(
    typeof presets.trebleGain === 'number' ? presets.trebleGain : 4
  );
  const [fadeInSec, setFadeInSec] = useState<number>(
    typeof presets.fadeInSec === 'number' ? presets.fadeInSec : 2
  );
  const [fadeOutSec, setFadeOutSec] = useState<number>(
    typeof presets.fadeOutSec === 'number' ? presets.fadeOutSec : 2
  );
  const [channelMode, setChannelMode] = useState<'mono' | 'pan-left' | 'pan-right' | 'swap'>(
    (presets.channelMode as 'mono' | 'pan-left' | 'pan-right' | 'swap') || 'mono'
  );
  const [convertTargetFmt, setConvertTargetFmt] = useState<'mp3' | 'wav'>(
    (presets.convertTargetFmt as 'mp3' | 'wav') || 'mp3'
  );
  const [convertBitrate, setConvertBitrate] = useState<128 | 192 | 320>(
    (presets.convertBitrate as 128 | 192 | 320) || 192
  );
  const [lofiPreset, setLofiPreset] = useState<'lofi-vinyl' | 'radio-am' | 'walkie-talkie' | 'warm-tape'>(
    (presets.lofiPreset as 'lofi-vinyl' | 'radio-am' | 'walkie-talkie' | 'warm-tape') || 'lofi-vinyl'
  );
  const [vinylCrackle, setVinylCrackle] = useState<number>(
    typeof presets.vinylCrackle === 'number' ? presets.vinylCrackle : 35
  );
  const [targetPeakDb, setTargetPeakDb] = useState<number>(
    typeof presets.targetPeakDb === 'number' ? presets.targetPeakDb : -1.0
  );
  const [trimSilenceAuto, setTrimSilenceAuto] = useState<boolean>(
    presets.trimSilenceAuto !== undefined ? Boolean(presets.trimSilenceAuto) : true
  );

  // Merge list
  const [mergeFiles, setMergeFiles] = useState<File[]>([file]);

  // Processing state
  const [procState, setProcState] = useState<ProcessingState>({
    isProcessing: false,
    progress: 0,
    statusText: '',
    error: null,
    resultUrl: null,
    resultFilename: null,
    resultSize: null,
    originalSize: file.size
  });

  useEffect(() => {
    setMergeFiles([file]);
    const url = URL.createObjectURL(file);
    setAudioUrl(url);

    // Extract waveform
    extractWaveformData(file, 64)
      .then(({ peaks, duration: dur }) => {
        setWavePeaks(peaks);
        setDuration(dur);
        setTrimStart(0);
        setTrimEnd(Math.min(dur, Math.max(1, Math.round(dur * 0.8))));
      })
      .catch(() => {
        // Fallback default waveform
        setWavePeaks(Array(64).fill(0.4));
      });

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    return () => {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = '';
      }
    };
  }, []);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleProcess = async () => {
    try {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = '';
      }
      setProcState(prev => ({ ...prev, isProcessing: true, error: null, resultUrl: null, statusText: 'Memproses trek audio...' }));

      let resUrl = '';
      let resSize = 0;
      let filename = `aed_${file.name.replace(/\.[^/.]+$/, '')}.wav`;

      if (engineId === 'audio-trim') {
        if (trimEnd <= trimStart + 0.1) {
          throw new Error('Waktu selesai potong harus lebih besar dari waktu mulai potong.');
        }
        const res = await trimAudio(file, trimStart, trimEnd);
        resUrl = res.url;
        resSize = res.size;
        filename = `trimmed_${trimStart.toFixed(1)}s-${trimEnd.toFixed(1)}s.wav`;
      } else if (engineId === 'audio-volume') {
        const res = await changeAudioVolume(file, volumeGain);
        resUrl = res.url;
        resSize = res.size;
        filename = `boosted_${Math.round(volumeGain * 100)}pct.wav`;
      } else if (engineId === 'audio-reverse') {
        const res = await reverseAudio(file);
        resUrl = res.url;
        resSize = res.size;
        filename = `reversed_${file.name.replace(/\.[^/.]+$/, '')}.wav`;
      } else if (engineId === 'audio-merge') {
        const res = await mergeAudioFiles(mergeFiles);
        resUrl = res.url;
        resSize = res.size;
        filename = `merged_${mergeFiles.length}_tracks.wav`;
      } else if (engineId === 'audio-compress') {
        const res = await compressAudio(file, compressLevel);
        resUrl = res.url;
        resSize = res.size;
        filename = `compressed_${compressLevel}_${file.name.replace(/\.[^/.]+$/, '')}.mp3`;
      } else if (engineId === 'audio-convert') {
        const res = await convertAudio(file, convertTargetFmt, convertBitrate);
        resUrl = res.url;
        resSize = res.size;
        filename = `converted_${file.name.replace(/\.[^/.]+$/, '')}.${res.ext}`;
      } else if (engineId === 'audio-speed-pitch') {
        const res = await adjustAudioSpeedAndPitch(file, speedRate);
        resUrl = res.url;
        resSize = res.size;
        filename = `tempo_${speedRate}x_${file.name.replace(/\.[^/.]+$/, '')}.wav`;
      } else if (engineId === 'audio-bass-boost') {
        const res = await applyAudioEqualizer(file, bassGain, midGain, trebleGain);
        resUrl = res.url;
        resSize = res.size;
        filename = `eq_boosted_${file.name.replace(/\.[^/.]+$/, '')}.wav`;
      } else if (engineId === 'audio-fade') {
        const res = await applyAudioFade(file, fadeInSec, fadeOutSec);
        resUrl = res.url;
        resSize = res.size;
        filename = `faded_in${fadeInSec}s_out${fadeOutSec}s_${file.name.replace(/\.[^/.]+$/, '')}.wav`;
      } else if (engineId === 'audio-channel') {
        const res = await adjustAudioChannels(file, channelMode);
        resUrl = res.url;
        resSize = res.size;
        filename = `channel_${channelMode}_${file.name.replace(/\.[^/.]+$/, '')}.wav`;
      } else if (engineId === 'audio-lofi-radio') {
        const res = await applyAudioLofiAndRadio(file, lofiPreset, vinylCrackle);
        resUrl = res.url;
        resSize = res.size;
        filename = `${lofiPreset}_${file.name.replace(/\.[^/.]+$/, '')}.wav`;
      } else if (engineId === 'audio-normalizer') {
        const res = await normalizeAndTrimSilenceAudio(file, targetPeakDb, trimSilenceAuto);
        resUrl = res.url;
        resSize = res.size;
        filename = `normalized_${file.name.replace(/\.[^/.]+$/, '')}.wav`;
      }

      resultUrlRef.current = resUrl;
      setProcState({
        isProcessing: false,
        progress: 100,
        statusText: 'Audio siap diunduh!',
        error: null,
        resultUrl: resUrl,
        resultFilename: filename,
        resultSize: resSize,
        originalSize: file.size
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Gagal memproses audio';
      setProcState(prev => ({
        ...prev,
        isProcessing: false,
        error: errMsg
      }));
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const formatKB = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* File info bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-[#0f172a] border border-white/10 rounded-xl text-xs text-slate-300">
        <div className="flex items-center gap-2 truncate max-w-md">
          <FileAudio className="w-4 h-4 text-indigo-400 shrink-0" />
          <span className="font-semibold text-white truncate">{file.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatKB(file.size)}</span>
          {duration > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Durasi {formatTime(duration)}</span>
            </>
          )}
        </div>
        <button
          onClick={onResetFile}
          className="text-xs text-slate-400 hover:text-white underline underline-offset-2 transition-colors whitespace-nowrap"
        >
          Ganti File
        </button>
      </div>

      {/* Audio Visualizer & Player */}
      <div className="bg-[#0b1120] border border-white/10 rounded-2xl p-6 space-y-4">
        <audio
          ref={audioRef}
          src={procState.resultUrl || audioUrl}
          preload="metadata"
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleEnded}
        />

        {/* Waveform graphic */}
        <div className="h-24 w-full flex items-end justify-between gap-1 px-2 bg-[#01040d]/80 rounded-xl py-3 border border-white/5 overflow-hidden">
          {wavePeaks.map((peak, idx) => {
            const currentFraction = duration > 0 ? currentTime / duration : 0;
            const barFraction = idx / wavePeaks.length;
            const isPlayed = barFraction <= currentFraction;

            return (
              <div
                key={idx}
                style={{ height: `${Math.max(12, peak * 100)}%` }}
                className={`w-full rounded-full transition-all duration-75 ${
                  isPlayed ? 'bg-indigo-400 shadow-sm shadow-indigo-400/50' : 'bg-slate-700/60'
                }`}
              />
            );
          })}
        </div>

        {/* Player controls */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={togglePlay}
              className="w-10 h-10 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <div className="text-xs font-mono tabular-nums text-slate-300">
              {formatTime(currentTime)} / {formatTime(duration)}
            </div>
          </div>
          {procState.resultUrl && (
            <span className="text-xs font-medium text-emerald-400">
              Memutar trek hasil modifikasi
            </span>
          )}
        </div>
      </div>

      {/* Settings Grid */}
      <div className="bg-[#0f172a] border border-white/10 rounded-2xl p-5 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-white/10">
          <Volume2 className="w-4 h-4 text-indigo-400" />
          <h4 className="text-sm font-semibold text-white">Parameter {tool.title}</h4>
        </div>

        {/* Trim Controls */}
        {engineId === 'audio-trim' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-slate-300 block mb-1">Mulai Potong (detik)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max={trimEnd}
                  value={trimStart}
                  onChange={(e) => setTrimStart(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-sm text-white font-mono"
                />
              </div>
              <div>
                <label className="text-xs text-slate-300 block mb-1">Selesai Potong (detik)</label>
                <input
                  type="number"
                  step="0.1"
                  min={trimStart}
                  max={duration || 600}
                  value={trimEnd}
                  onChange={(e) => setTrimEnd(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-sm text-white font-mono"
                />
              </div>
            </div>
            <div className="text-xs text-slate-400">
              Durasi potongan terpilih: <span className="font-mono text-indigo-300 font-semibold">{(trimEnd - trimStart).toFixed(1)} detik</span>
            </div>
          </div>
        )}

        {/* Volume Controls */}
        {engineId === 'audio-volume' && (
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs text-slate-300 mb-2">
                <span>Penguatan Suara (Gain)</span>
                <span className="font-mono tabular-nums font-semibold text-indigo-400">
                  {Math.round(volumeGain * 100)}% ({volumeGain > 1 ? `+${((volumeGain - 1) * 100).toFixed(0)}%` : `${((volumeGain - 1) * 100).toFixed(0)}%`})
                </span>
              </div>
              <input
                type="range"
                min="0.2"
                max="3.0"
                step="0.1"
                value={volumeGain}
                onChange={(e) => setVolumeGain(Number(e.target.value))}
                className="w-full accent-indigo-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                <span>20% (Kecil)</span>
                <span>100% (Normal)</span>
                <span>300% (Sangat Keras)</span>
              </div>
            </div>
          </div>
        )}

        {/* Merge Audio Controls */}
        {engineId === 'audio-merge' && (
          <div className="space-y-3">
            <label className="text-xs text-slate-300 block">Daftar Trek yang Digabung ({mergeFiles.length} file)</label>
            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {mergeFiles.map((f, i) => (
                <div key={i} className="flex items-center justify-between p-2 bg-[#111827] border border-white/5 rounded-lg text-xs">
                  <span className="truncate text-white font-medium">{i + 1}. {f.name}</span>
                  {mergeFiles.length > 1 && (
                    <button
                      onClick={() => setMergeFiles(mergeFiles.filter((_, idx) => idx !== i))}
                      className="text-slate-400 hover:text-rose-400 ml-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 rounded-lg hover:bg-indigo-600/30 cursor-pointer transition-colors">
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah File Audio Lain</span>
              <input
                type="file"
                accept="audio/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) {
                    setMergeFiles(prev => [...prev, ...Array.from(e.target.files || [])]);
                  }
                }}
              />
            </label>
          </div>
        )}

        {/* Compress Controls */}
        {engineId === 'audio-compress' && (
          <div className="space-y-3">
            <label className="text-xs text-slate-300 block">Target Optimasi Ukuran</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'low', label: 'Kompresi Maksimal', desc: 'MP3 64 kbps Mono (Paling Hemat)' },
                { id: 'medium', label: 'Standar Seimbang', desc: 'MP3 128 kbps (Rekomendasi)' },
                { id: 'high', label: 'Kualitas Tinggi', desc: 'MP3 192 kbps (Jernih)' }
              ].map(opt => (
                <button
                  key={opt.id}
                  onClick={() => setCompressLevel(opt.id as any)}
                  className={`p-3 text-left rounded-xl border transition-all ${
                    compressLevel === opt.id
                      ? 'bg-indigo-600/20 border-indigo-500 text-white'
                      : 'bg-[#111827] border-white/10 text-slate-300 hover:border-white/20'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Audio Format Converter Controls */}
        {engineId === 'audio-convert' && (
          <div className="space-y-3">
            <label className="text-xs text-slate-300 block">Pilih Format Keluaran Audio</label>
            <div className="grid grid-cols-2 gap-2">
              {(['mp3', 'wav'] as const).map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => setConvertTargetFmt(fmt)}
                  className={`p-3 text-left rounded-xl border transition-all cursor-pointer ${
                    convertTargetFmt === fmt
                      ? 'bg-indigo-600/20 border-indigo-500 text-white'
                      : 'bg-[#111827] border-white/10 text-slate-300 hover:border-white/20'
                  }`}
                >
                  <div className="text-xs font-semibold uppercase">{fmt}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {fmt === 'mp3' ? 'MPEG-1 Layer III universal' : 'PCM Lossless tanpa kompresi'}
                  </div>
                </button>
              ))}
            </div>
            {convertTargetFmt === 'mp3' && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-300">Bitrate MP3</span>
                <div className="flex gap-1.5">
                  {([128, 192, 320] as const).map((b) => (
                    <button
                      key={b}
                      onClick={() => setConvertBitrate(b)}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-mono cursor-pointer ${
                        convertBitrate === b
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {b} kbps
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Speed / Tempo Audio Controls */}
        {engineId === 'audio-speed-pitch' && (
          <div className="space-y-3">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Kecepatan Putar</span>
              <span className="font-mono text-indigo-400 font-semibold">{speedRate}x</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0].map((rate) => (
                <button
                  key={rate}
                  onClick={() => setSpeedRate(rate)}
                  className={`py-2 text-xs font-semibold rounded-lg border transition-all ${
                    speedRate === rate
                      ? 'bg-indigo-600 text-white border-indigo-500'
                      : 'bg-[#111827] text-slate-300 border-white/10 hover:border-white/20'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 3-Band Equalizer & Bass Boost */}
        {engineId === 'audio-bass-boost' && (
          <div className="space-y-4 text-xs">
            <div className="flex gap-2 mb-2">
              {[
                { label: 'Bass Booster', b: 12, m: 1, t: 3 },
                { label: 'Vokal Jernih', b: -2, m: 8, t: 4 },
                { label: 'Treble Crisp', b: 2, m: 3, t: 10 },
                { label: 'Flat', b: 0, m: 0, t: 0 }
              ].map((p) => (
                <button
                  key={p.label}
                  onClick={() => { setBassGain(p.b); setMidGain(p.m); setTrebleGain(p.t); }}
                  className="py-1.5 px-2 bg-[#111827] hover:bg-[#1a2336] text-[11px] font-medium text-indigo-300 border border-indigo-500/30 rounded-lg transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Bass (Low 120Hz)</span>
                <span className="font-mono text-indigo-400">{bassGain > 0 ? `+${bassGain}` : bassGain} dB</span>
              </div>
              <input
                type="range"
                min="-12"
                max="18"
                step="1"
                value={bassGain}
                onChange={(e) => setBassGain(Number(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Vokal / Mid (1kHz)</span>
                <span className="font-mono text-indigo-400">{midGain > 0 ? `+${midGain}` : midGain} dB</span>
              </div>
              <input
                type="range"
                min="-12"
                max="12"
                step="1"
                value={midGain}
                onChange={(e) => setMidGain(Number(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Treble (High 6kHz)</span>
                <span className="font-mono text-indigo-400">{trebleGain > 0 ? `+${trebleGain}` : trebleGain} dB</span>
              </div>
              <input
                type="range"
                min="-12"
                max="14"
                step="1"
                value={trebleGain}
                onChange={(e) => setTrebleGain(Number(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>
          </div>
        )}

        {/* Audio Fade Controls */}
        {engineId === 'audio-fade' && (
          <div className="space-y-4 text-xs">
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Durasi Fade In (Masuk Lembut)</span>
                <span className="font-mono text-indigo-400">{fadeInSec} detik</span>
              </div>
              <input
                type="range"
                min="0"
                max="8"
                step="0.5"
                value={fadeInSec}
                onChange={(e) => setFadeInSec(Number(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Durasi Fade Out (Keluar Menghilang)</span>
                <span className="font-mono text-indigo-400">{fadeOutSec} detik</span>
              </div>
              <input
                type="range"
                min="0"
                max="8"
                step="0.5"
                value={fadeOutSec}
                onChange={(e) => setFadeOutSec(Number(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>
          </div>
        )}

        {/* Audio Channels Mode */}
        {engineId === 'audio-channel' && (
          <div className="space-y-3 text-xs">
            <label className="text-slate-300 block mb-1">Pilih Mode Saluran (Channel)</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'mono', label: 'Konversi ke Mono', desc: 'Gabung kiri & kanan seimbang' },
                { id: 'pan-left', label: 'Fokus Kiri (Left)', desc: 'Mute speaker kanan' },
                { id: 'pan-right', label: 'Fokus Kanan (Right)', desc: 'Mute speaker kiri' },
                { id: 'swap', label: 'Tukar Saluran L/R', desc: 'Balik posisi stereo' }
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setChannelMode(m.id as any)}
                  className={`p-2.5 text-left rounded-xl border transition-all ${
                    channelMode === m.id
                      ? 'bg-indigo-600/20 border-indigo-500 text-white'
                      : 'bg-[#111827] border-white/10 text-slate-300 hover:border-white/20'
                  }`}
                >
                  <div className="font-semibold text-xs">{m.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Audio Lo-Fi Vinyl, Radio AM & Walkie-Talkie */}
        {engineId === 'audio-lofi-radio' && (
          <div className="space-y-4 text-xs">
            <div>
              <label className="text-slate-300 block mb-1.5 font-medium">Karakter Filter Vintage</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'lofi-vinyl', label: 'Lo-Fi Chill Vinyl', desc: 'Hangat + gemeretak piringan hitam' },
                  { id: 'warm-tape', label: 'Warm Cassette Tape', desc: 'Saturasi pita kaset analog' },
                  { id: 'radio-am', label: 'Radio AM Klasik', desc: 'Mid-fokus siaran radio tua' },
                  { id: 'walkie-talkie', label: 'Walkie-Talkie HT', desc: 'Efek komunikasi radio taktis' }
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setLofiPreset(p.id as typeof lofiPreset)}
                    className={`p-2.5 text-left rounded-xl border transition-all cursor-pointer ${
                      lofiPreset === p.id
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-[#111827] border-white/10 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div className="font-semibold text-xs">{p.label}</div>
                    <div className="text-[10px] opacity-80 mt-0.5">{p.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Intensitas Derau Vinyl / Statis</span>
                <span className="font-mono text-indigo-400">{vinylCrackle}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="80"
                value={vinylCrackle}
                onChange={(e) => setVinylCrackle(Number(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>
          </div>
        )}

        {/* Audio Loudness Normalizer & Silence Trimmer */}
        {engineId === 'audio-normalizer' && (
          <div className="space-y-4 text-xs">
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Target Puncak Kenyaringan (Peak Ceiling)</span>
                <span className="font-mono text-indigo-400">{targetPeakDb.toFixed(1)} dBFS</span>
              </div>
              <input
                type="range"
                min="-6"
                max="-0.2"
                step="0.2"
                value={targetPeakDb}
                onChange={(e) => setTargetPeakDb(Number(e.target.value))}
                className="w-full accent-indigo-500"
              />
              <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                <span>-6.0 dB (Podcast Lembut)</span>
                <span>-1.0 dB (Standar Broadcast)</span>
                <span>-0.2 dB (Maksimal)</span>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={trimSilenceAuto}
                onChange={(e) => setTrimSilenceAuto(e.target.checked)}
                className="rounded accent-indigo-500"
              />
              <span>Pangkas otomatis bagian hening di awal &amp; akhir rekaman</span>
            </label>
          </div>
        )}

        {/* Action Button */}
        <div className="pt-2">
          {!procState.resultUrl ? (
            <button
              onClick={handleProcess}
              disabled={procState.isProcessing}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-semibold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              {procState.isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-white" />
                  <span>Memproses Audio...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-indigo-200" />
                  <span>Jalankan {tool.title}</span>
                </>
              )}
            </button>
          ) : (
            <div className="space-y-2">
              <a
                href={procState.resultUrl}
                download={procState.resultFilename || 'aed_audio_output.wav'}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Unduh Audio Hasil ({formatKB(procState.resultSize || 0)})</span>
              </a>
              <button
                onClick={() => setProcState(prev => ({ ...prev, resultUrl: null }))}
                className="w-full py-2 text-xs text-slate-400 hover:text-white transition-colors"
              >
                Sesuaikan Pengaturan Ulang
              </button>
            </div>
          )}

          {procState.error && (
            <p className="mt-3 text-xs text-rose-400 bg-rose-950/40 border border-rose-800/30 p-2.5 rounded-lg">
              {procState.error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
