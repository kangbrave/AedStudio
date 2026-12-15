import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, Wand2, Palette, Mic, ScanLine, Volume2, Square,
  Download, RefreshCw, Check, ArrowRight, Zap, Info, ShieldCheck, FileCheck
} from 'lucide-react';
import { ToolItem, ProcessingState } from '../../types';
import { 
  aiSuperClarityEnhance, aiRemoveBackground, aiCinematicColorGrade, createAiSmartThumbnail 
} from '../../utils/imageProcessor';
import { 
  inspectMediaFile, MediaDiagnosticReport, SubtitleEntry, formatSrtTime,
  analyzeAudioSpeechSegments, buildSrtContentFromSubtitles, buildTxtContentFromSubtitles,
  generateCreativePrompt, generateVideoScript, synthesizeSpeechAudio, detectAudioMood,
  generateSocialCaptionAndHashtags, SocialCaptionPack,
  summarizeDocumentText, DocumentSummaryResult, generateSmartQrArt
} from '../../utils/aiTools';
import { extractTextFromDocxOrTextFile, convertPdfToWpsWord } from '../../utils/wpsAdobeProcessor';
import { BRAND_TEXT_FOOTER, BRAND_WATERMARK_TEXT } from '../../utils/brandWatermark';

interface AiWorkspaceProps {
  tool: ToolItem;
  file: File;
  onResetFile: () => void;
  onNavigateToTool: (toolId: string) => void;
}

export const AiToolWorkspace: React.FC<AiWorkspaceProps> = ({ 
  tool, 
  file, 
  onResetFile, 
  onNavigateToTool 
}) => {
  const engineId = tool.engineId || tool.id;
  const presets = tool.presetParams || {};

  const [originalUrl, setOriginalUrl] = useState<string>('');
  
  // Enhancer options
  const [sharpness, setSharpness] = useState<number>(
    presets.sharpness !== undefined ? Number(presets.sharpness) : 70
  );
  const [clarity, setClarity] = useState<number>(
    presets.clarity !== undefined ? Number(presets.clarity) : 35
  );

  // BG Remover options
  const [bgTolerance, setBgTolerance] = useState<number>(
    presets.bgTolerance !== undefined ? Number(presets.bgTolerance) : 28
  );

  // Cinematic preset
  const [colorPreset, setColorPreset] = useState<'cyberpunk' | 'teal-orange' | 'golden-hour' | 'moody-noir' | 'nordic'>(
    (presets.colorPreset as 'cyberpunk' | 'teal-orange' | 'golden-hour' | 'moody-noir' | 'nordic') || 'cyberpunk'
  );

  // Diagnostic report state
  const [diagnosticReport, setDiagnosticReport] = useState<MediaDiagnosticReport | null>(null);

  // Transcriber state
  const [subtitles, setSubtitles] = useState<SubtitleEntry[]>([]);
  const [txtTranscriptUrl, setTxtTranscriptUrl] = useState<string>('');
  const txtTranscriptUrlRef = useRef<string>('');

  // AI Prompt Generator state
  const [aiModel, setAiModel] = useState<'sora' | 'midjourney' | 'kling' | 'flux'>(
    (presets.aiModel as 'sora' | 'midjourney' | 'kling' | 'flux') || 'midjourney'
  );
  const [promptTopic, setPromptTopic] = useState<string>(
    (presets.promptTopic as string) || 'Mobil terbang futuristik di atas kota metropolitan neon hujan malam'
  );
  const [promptStyle, setPromptStyle] = useState<string>(
    (presets.promptStyle as string) || 'cinematic-hyperreal'
  );
  const [promptLighting, setPromptLighting] = useState<string>(
    (presets.promptLighting as string) || 'neon-cyber'
  );
  const [promptCamera, setPromptCamera] = useState<string>(
    (presets.promptCamera as string) || 'wide-drone'
  );
  const [generatedPromptData, setGeneratedPromptData] = useState<{ positivePrompt: string; negativePrompt: string; parameters: string } | null>(null);

  // AI Script Writer state
  const [scriptTopic, setScriptTopic] = useState<string>(
    (presets.scriptTopic as string) || '5 Trik Rahasia Edit Video yang Bikin Kontenmu Viral'
  );
  const [scriptPlatform, setScriptPlatform] = useState<'tiktok' | 'reels' | 'youtube_shorts'>(
    (presets.scriptPlatform as 'tiktok' | 'reels' | 'youtube_shorts') || 'tiktok'
  );
  const [scriptTone, setScriptTone] = useState<'viral' | 'edukasi' | 'storytelling' | 'komedi'>(
    (presets.scriptTone as 'viral' | 'edukasi' | 'storytelling' | 'komedi') || 'viral'
  );
  const [generatedScript, setGeneratedScript] = useState<ReturnType<typeof generateVideoScript> | null>(null);

  // AI Voiceover state
  const [voiceText, setVoiceText] = useState<string>(
    (presets.voiceText as string) || 'Halo, selamat datang di Aed Studio! Platform pengolah media modern bertenaga kecerdasan buatan.'
  );
  const [voiceRate, setVoiceRate] = useState<number>(
    presets.voiceRate !== undefined ? Number(presets.voiceRate) : 1.0
  );
  const [voicePitch, setVoicePitch] = useState<number>(
    presets.voicePitch !== undefined ? Number(presets.voicePitch) : 1.0
  );
  const [isSpeakingLive, setIsSpeakingLive] = useState<boolean>(false);

  // AI Audio Mood state
  const [audioMoodReport, setAudioMoodReport] = useState<Awaited<ReturnType<typeof detectAudioMood>> | null>(null);

  // AI Smart Thumbnail state
  const [thumbAspect, setThumbAspect] = useState<'16:9' | '9:16' | '1:1'>(
    (presets.thumbAspect as '16:9' | '9:16' | '1:1') || '16:9'
  );
  const [thumbHeadline, setThumbHeadline] = useState<string>('RAHASIA EDIT CEPAT & HEMAT RAM');
  const [thumbBadge, setThumbBadge] = useState<string>(
    (presets.thumbBadge as string) || 'TUTORIAL BARU'
  );
  const [thumbAccent, setThumbAccent] = useState<string>('#f59e0b');

  // AI Social Caption & Hashtag state
  const [capTopic, setCapTopic] = useState<string>(
    (presets.capTopic as string) || 'Strategi Membuat Konten Konsisten Tanpa Burnout'
  );
  const [capPlatform, setCapPlatform] = useState<'tiktok' | 'instagram' | 'youtube' | 'linkedin'>(
    (presets.capPlatform as 'tiktok' | 'instagram' | 'youtube' | 'linkedin') || 'tiktok'
  );
  const [capTone, setCapTone] = useState<'profesional' | 'santai-gaul' | 'hard-selling' | 'edukasi'>(
    (presets.capTone as 'profesional' | 'santai-gaul' | 'hard-selling' | 'edukasi') || 'santai-gaul'
  );
  const [captionPack, setCaptionPack] = useState<SocialCaptionPack | null>(null);

  // AI Document Summarizer state
  const [docInputText, setDocInputText] = useState<string>('');
  const [summaryLength, setSummaryLength] = useState<'ringkas' | 'standar' | 'mendalam'>(
    (presets.summaryLength as 'ringkas' | 'standar' | 'mendalam') || 'standar'
  );
  const [docSummaryResult, setDocSummaryResult] = useState<DocumentSummaryResult | null>(null);

  // AI Smart QR & Link Art Studio state
  const [qrPayload, setQrPayload] = useState<string>('https://aedstudio.vercel.app');
  const [qrHeadline, setQrHeadline] = useState<string>(
    (presets.qrHeadline as string) || 'SCAN QR CODE RESMI'
  );
  const [qrSubtitle, setQrSubtitle] = useState<string>(
    (presets.qrSubtitle as string) || 'Kunjungi portal resmi kami'
  );
  const [qrTheme, setQrTheme] = useState<'cyber-midnight' | 'corporate-clean' | 'emerald-brand' | 'amber-gold'>(
    (presets.qrTheme as 'cyber-midnight' | 'corporate-clean' | 'emerald-brand' | 'amber-gold') || 'cyber-midnight'
  );
  const [qrLogoFile, setQrLogoFile] = useState<File | null>(null);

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

  const resultUrlRef = useRef<string>('');

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setOriginalUrl(url);

    if (engineId === 'ai-media-inspector') {
      inspectMediaFile(file).then(report => setDiagnosticReport(report));
    } else if (engineId === 'ai-doc-summarizer' && file.name !== 'template_dokumen.txt') {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (ext === 'pdf' || file.type.includes('pdf')) {
        convertPdfToWpsWord(file)
          .then((res) => setDocInputText(res.extractedText))
          .catch(() => {});
      } else {
        extractTextFromDocxOrTextFile(file)
          .then((txt) => setDocInputText(txt))
          .catch(() => {});
      }
    } else if (engineId === 'ai-qr-generator' && file.type.startsWith('image/')) {
      setQrLogoFile(file);
    }

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file, engineId]);

  useEffect(() => {
    return () => {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = '';
      }
      if (txtTranscriptUrlRef.current) {
        URL.revokeObjectURL(txtTranscriptUrlRef.current);
        txtTranscriptUrlRef.current = '';
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const refreshSubtitleExportUrls = (updatedSubs: SubtitleEntry[]) => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
    }
    if (txtTranscriptUrlRef.current) {
      URL.revokeObjectURL(txtTranscriptUrlRef.current);
    }
    const srtContent = buildSrtContentFromSubtitles(updatedSubs, BRAND_WATERMARK_TEXT);
    const txtContent = buildTxtContentFromSubtitles(updatedSubs, BRAND_TEXT_FOOTER);
    const srtBlob = new Blob([srtContent], { type: 'text/plain;charset=utf-8' });
    const txtBlob = new Blob([txtContent], { type: 'text/plain;charset=utf-8' });
    const srtUrl = URL.createObjectURL(srtBlob);
    const txtUrl = URL.createObjectURL(txtBlob);
    resultUrlRef.current = srtUrl;
    txtTranscriptUrlRef.current = txtUrl;
    setTxtTranscriptUrl(txtUrl);
    setProcState((prev) => ({
      ...prev,
      resultUrl: srtUrl,
      resultSize: srtBlob.size,
      resultFilename: `subtitle_${file.name.replace(/\.[^/.]+$/, '')}.srt`
    }));
  };

  const handleSubtitleTextChange = (id: number, newText: string) => {
    const next = subtitles.map((s) => (s.id === id ? { ...s, text: newText } : s));
    setSubtitles(next);
    refreshSubtitleExportUrls(next);
  };

  const handleToggleLiveSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeakingLive) {
      window.speechSynthesis.cancel();
      setIsSpeakingLive(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(voiceText.trim() || 'Halo, selamat datang di Aed Studio.');
    utter.lang = 'id-ID';
    utter.rate = voiceRate;
    utter.pitch = voicePitch;
    const voices = window.speechSynthesis.getVoices();
    const indoVoice = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
    if (indoVoice) utter.voice = indoVoice;
    utter.onend = () => setIsSpeakingLive(false);
    utter.onerror = () => setIsSpeakingLive(false);
    setIsSpeakingLive(true);
    window.speechSynthesis.speak(utter);
  };

  const handleProcessAi = async () => {
    try {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = '';
      }
      setProcState(prev => ({ ...prev, isProcessing: true, error: null, resultUrl: null, statusText: 'Menjalankan AI Processing...' }));

      let resUrl = '';
      let resSize = 0;
      let filename = `ai_enhanced_${file.name}`;

      if (engineId === 'ai-enhancer') {
        const res = await aiSuperClarityEnhance(file, sharpness, clarity);
        resUrl = res.url;
        resSize = res.size;
        filename = `ai_super_clarity_${file.name.replace(/\.[^/.]+$/, '')}.png`;
      } else if (engineId === 'ai-bg-remover') {
        const res = await aiRemoveBackground(file, bgTolerance);
        resUrl = res.url;
        resSize = res.size;
        filename = `ai_nobg_${file.name.replace(/\.[^/.]+$/, '')}.png`;
      } else if (engineId === 'ai-color-grade') {
        const res = await aiCinematicColorGrade(file, colorPreset);
        resUrl = res.url;
        resSize = res.size;
        filename = `ai_cinematic_${colorPreset}_${file.name.replace(/\.[^/.]+$/, '')}.jpg`;
      } else if (engineId === 'ai-transcriber') {
        const detectedSubs = await analyzeAudioSpeechSegments(file);
        setSubtitles(detectedSubs);

        if (txtTranscriptUrlRef.current) {
          URL.revokeObjectURL(txtTranscriptUrlRef.current);
        }
        const srtContent = buildSrtContentFromSubtitles(detectedSubs, BRAND_WATERMARK_TEXT);
        const txtContent = buildTxtContentFromSubtitles(detectedSubs, BRAND_TEXT_FOOTER);
        const srtBlob = new Blob([srtContent], { type: 'text/plain;charset=utf-8' });
        const txtBlob = new Blob([txtContent], { type: 'text/plain;charset=utf-8' });

        resUrl = URL.createObjectURL(srtBlob);
        resSize = srtBlob.size;
        filename = `subtitle_${file.name.replace(/\.[^/.]+$/, '')}.srt`;

        const tUrl = URL.createObjectURL(txtBlob);
        txtTranscriptUrlRef.current = tUrl;
        setTxtTranscriptUrl(tUrl);
      } else if (engineId === 'ai-prompt-generator') {
        const promptRes = generateCreativePrompt(aiModel, promptTopic, promptStyle, promptLighting, promptCamera);
        setGeneratedPromptData(promptRes);
        const textBlob = new Blob([
          `=== AI PROMPT CREATOR (${aiModel.toUpperCase()}) ===\n\n`,
          `Positive Prompt:\n${promptRes.positivePrompt}\n\n`,
          `Negative Prompt:\n${promptRes.negativePrompt}\n\n`,
          `Recommended Settings:\n${promptRes.parameters}${BRAND_TEXT_FOOTER}\n`
        ], { type: 'text/plain;charset=utf-8' });
        resUrl = URL.createObjectURL(textBlob);
        resSize = textBlob.size;
        filename = `ai_prompt_${aiModel}_${Date.now()}.txt`;
      } else if (engineId === 'ai-script-writer') {
        const scriptRes = generateVideoScript(scriptTopic, scriptPlatform, scriptTone);
        setGeneratedScript(scriptRes);
        const scriptBlob = new Blob([`${scriptRes.fullScriptText}${BRAND_TEXT_FOOTER}\n`], { type: 'text/plain;charset=utf-8' });
        resUrl = URL.createObjectURL(scriptBlob);
        resSize = scriptBlob.size;
        filename = `naskah_konten_${scriptPlatform}_${Date.now()}.txt`;
      } else if (engineId === 'ai-voiceover-studio') {
        const voiceRes = await synthesizeSpeechAudio(voiceText, voiceRate, voicePitch);
        resUrl = voiceRes.url;
        resSize = voiceRes.size;
        filename = `voiceover_ai_${Date.now()}.mp3`;
      } else if (engineId === 'ai-music-mood') {
        const moodRes = await detectAudioMood(file);
        setAudioMoodReport(moodRes);
        const moodText = [
          `=== LAPORAN AI SOUND & MOOD DETECTOR ===`,
          `File Audio: ${file.name}`,
          `Kategori Mood: ${moodRes.mood}`,
          `Estimasi BPM: ${moodRes.bpm} BPM`,
          `Tingkat Energi: ${moodRes.energy}`,
          `Tangga Nada Kunci: ${moodRes.key}`,
          `Deskripsi Vibe: ${moodRes.vibeDescription}`,
          `Tags: ${moodRes.tags.join(', ')}`,
          BRAND_TEXT_FOOTER
        ].join('\n');
        const textBlob = new Blob([moodText], { type: 'text/plain;charset=utf-8' });
        resUrl = URL.createObjectURL(textBlob);
        resSize = textBlob.size;
        filename = `ai_mood_report_${file.name.replace(/\.[^/.]+$/, '')}.txt`;
      } else if (engineId === 'ai-smart-thumbnail') {
        const res = await createAiSmartThumbnail(file, {
          aspect: thumbAspect,
          headline: thumbHeadline,
          badgeText: thumbBadge,
          accentColor: thumbAccent
        });
        resUrl = res.url;
        resSize = res.size;
        filename = `ai_thumbnail_${thumbAspect.replace(':', 'x')}_${file.name.replace(/\.[^/.]+$/, '')}.jpg`;
      } else if (engineId === 'ai-caption-hashtag') {
        const pack = generateSocialCaptionAndHashtags(capTopic, capPlatform, capTone);
        setCaptionPack(pack);
        const txtBlob = new Blob([pack.fullExportText], { type: 'text/plain;charset=utf-8' });
        resUrl = URL.createObjectURL(txtBlob);
        resSize = txtBlob.size;
        filename = `ai_caption_${capPlatform}_${Date.now()}.txt`;
      } else if (engineId === 'ai-doc-summarizer') {
        let sourceText = docInputText.trim();
        if (!sourceText && file.name !== 'template_dokumen.txt') {
          const ext = (file.name.split('.').pop() || '').toLowerCase();
          if (ext === 'pdf' || file.type.includes('pdf')) {
            const parsedPdf = await convertPdfToWpsWord(file);
            sourceText = parsedPdf.extractedText;
          } else {
            sourceText = await extractTextFromDocxOrTextFile(file);
          }
          setDocInputText(sourceText);
        }
        if (!sourceText) {
          throw new Error('Silakan ketik/tempel naskah dokumen atau unggah file PDF/DOCX/TXT terlebih dahulu.');
        }
        const sumRes = summarizeDocumentText(sourceText, file.name, summaryLength);
        setDocSummaryResult(sumRes);
        const txtBlob = new Blob([sumRes.fullReportText], { type: 'text/plain;charset=utf-8' });
        resUrl = URL.createObjectURL(txtBlob);
        resSize = txtBlob.size;
        filename = `ringkasan_${file.name.replace(/\.[^/.]+$/, '')}.txt`;
      } else if (engineId === 'ai-qr-generator') {
        const qrRes = await generateSmartQrArt({
          payload: qrPayload,
          headline: qrHeadline,
          subtitle: qrSubtitle,
          theme: qrTheme,
          logoFile: qrLogoFile
        });
        resUrl = qrRes.url;
        resSize = qrRes.size;
        filename = `qr_studio_${qrTheme}_${Date.now()}.png`;
      }

      resultUrlRef.current = resUrl;
      setProcState({
        isProcessing: false,
        progress: 100,
        statusText: 'AI Engine selesai!',
        error: null,
        resultUrl: resUrl,
        resultFilename: filename,
        resultSize: resSize,
        originalSize: file.size
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Kegagalan AI Processing';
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

  const isPureGenerator =
    engineId === 'ai-prompt-generator' ||
    engineId === 'ai-script-writer' ||
    engineId === 'ai-voiceover-studio' ||
    engineId === 'ai-caption-hashtag' ||
    engineId === 'ai-qr-generator';

  return (
    <div className="space-y-6">
      {/* File info bar (hidden for pure text/QR generators) */}
      {!isPureGenerator && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-[#0f172a] border border-white/10 rounded-xl text-xs text-slate-300">
          <div className="flex items-center gap-2 truncate max-w-md">
            <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="font-semibold text-white truncate">{file.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{formatKB(file.size)}</span>
          </div>
          <button
            onClick={onResetFile}
            className="text-xs text-slate-400 hover:text-white underline underline-offset-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            Ganti File
          </button>
        </div>
      )}

      {/* AI MEDIA INSPECTOR DIAGNOSTIC VIEW */}
      {engineId === 'ai-media-inspector' && diagnosticReport && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-[#0b1120] border border-white/10 rounded-xl space-y-1">
              <span className="text-[11px] text-slate-400">Tipe Media</span>
              <div className="text-sm font-semibold text-white font-mono">{diagnosticReport.fileType}</div>
            </div>
            <div className="p-4 bg-[#0b1120] border border-white/10 rounded-xl space-y-1">
              <span className="text-[11px] text-slate-400">Integritas Berkas</span>
              <div className="text-sm font-semibold text-emerald-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>{diagnosticReport.integrity}</span>
              </div>
            </div>
            <div className="p-4 bg-[#0b1120] border border-white/10 rounded-xl space-y-1">
              <span className="text-[11px] text-slate-400">Potensi Hemat Ukuran</span>
              <div className="text-sm font-semibold text-sky-400 font-mono">{diagnosticReport.compressionEstimate}</div>
            </div>
          </div>

          <div className="p-5 bg-[#0f172a] border border-white/10 rounded-2xl space-y-4">
            <h4 className="text-sm font-semibold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>Rekomendasi AI Optimasi untuk File Ini</span>
            </h4>
            <div className="space-y-2.5">
              {diagnosticReport.optimizationTips.map((tip, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-300">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 shrink-0" />
                  <span>{tip}</span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-white/10">
              <span className="text-xs text-slate-400 block mb-2">Buka Alat yang Disarankan:</span>
              <div className="flex flex-wrap gap-2">
                {diagnosticReport.recommendedTools.map((rec) => (
                  <button
                    key={rec.id}
                    onClick={() => onNavigateToTool(rec.id)}
                    className="px-3 py-1.5 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all"
                  >
                    <span>{rec.name}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AI TRANSCRIBER VIEW */}
      {engineId === 'ai-transcriber' && (
        <div className="bg-[#0f172a] border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Mic className="w-4 h-4 text-sky-400" />
              <h4 className="text-sm font-semibold text-white">AI Transkripsi & Subtitle Generator</h4>
            </div>
            <span className="text-xs text-slate-400">Format Ekspor: .SRT & .TXT</span>
          </div>

          {originalUrl && (
            <div className="p-3 bg-[#0b1120] border border-white/10 rounded-xl space-y-1.5">
              <span className="text-[11px] text-slate-400 block">Pemutar Referensi Media ({file.name})</span>
              {file.type.startsWith('video/') ? (
                <video src={originalUrl} controls playsInline className="w-full max-h-48 rounded-lg bg-black" />
              ) : (
                <audio src={originalUrl} controls className="w-full h-9" />
              )}
            </div>
          )}

          {subtitles.length === 0 ? (
            <div className="text-center py-6 space-y-3">
              <p className="text-xs text-slate-300 max-w-md mx-auto">
                Memindai gelombang energi vokal asli dari berkas media Anda dan memecah stempel waktu dialog (.SRT & .TXT) secara presisi sesuai durasi asli.
              </p>
              <button
                onClick={handleProcessAi}
                disabled={procState.isProcessing}
                className="py-2.5 px-5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-xl shadow-md transition-all inline-flex items-center gap-2 cursor-pointer"
              >
                {procState.isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    <span>Memindai Gelombang Suara...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4 text-indigo-200" />
                    <span>Deteksi Segmen Suara & Buat Subtitle</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Terdeteksi {subtitles.length} segmen aktif · Klik baris untuk menyunting teks subtitle:</span>
                <button
                  type="button"
                  onClick={handleProcessAi}
                  className="text-indigo-300 hover:text-indigo-200 underline underline-offset-2 cursor-pointer"
                >
                  Pindai Ulang
                </button>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {subtitles.map((sub) => (
                  <div key={sub.id} className="p-3 bg-[#0b1120] border border-white/10 rounded-xl text-xs space-y-1.5">
                    <div className="font-mono text-[10px] text-indigo-300">
                      #{sub.id} · {formatSrtTime(sub.startTime)} ➔ {formatSrtTime(sub.endTime)}
                    </div>
                    <input
                      type="text"
                      value={sub.text}
                      onChange={(e) => handleSubtitleTextChange(sub.id, e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-[#111827] border border-white/10 focus:border-indigo-400 focus:outline-none rounded-lg text-white text-xs"
                    />
                  </div>
                ))}
              </div>

              {procState.resultUrl && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                  <a
                    href={procState.resultUrl}
                    download={procState.resultFilename || 'subtitles.srt'}
                    className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Unduh File .SRT Subtitle</span>
                  </a>
                  {txtTranscriptUrl && (
                    <a
                      href={txtTranscriptUrl}
                      download={`transkrip_${file.name.replace(/\.[^/.]+$/, '')}.txt`}
                      className="py-2.5 px-4 bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Unduh Transkrip .TXT</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* AI IMAGE TOOLS (Enhancer, BG Remover, Color Grade, Smart Thumbnail) */}
      {(engineId === 'ai-enhancer' || engineId === 'ai-bg-remover' || engineId === 'ai-color-grade' || engineId === 'ai-smart-thumbnail') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Visual Preview */}
          <div className="lg:col-span-7 bg-[#0b1120] border border-white/10 rounded-2xl p-4 flex flex-col items-center justify-center min-h-[340px] relative overflow-hidden">
            <div className="absolute top-3 left-3 text-[11px] font-medium text-slate-400 bg-black/60 px-2.5 py-1 rounded-md backdrop-blur">
              {procState.resultUrl ? 'Hasil AI Output' : 'Gambar Asli'}
            </div>

            {/* Checkered pattern background for BG remover transparency verification */}
            <div className={`max-w-full max-h-[380px] flex items-center justify-center rounded-lg overflow-hidden ${
              engineId === 'ai-bg-remover' ? 'bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px]' : ''
            }`}>
              <img
                src={procState.resultUrl || originalUrl}
                alt="AI Preview"
                className="max-h-[360px] max-w-full object-contain rounded-lg shadow-xl"
              />
            </div>

            {procState.resultSize && (
              <div className="mt-3 w-full flex items-center justify-between text-xs pt-2 border-t border-white/10 text-slate-300">
                <span className="font-mono text-emerald-400 font-semibold">
                  Ukuran Output: {formatKB(procState.resultSize)}
                </span>
                <span className="text-indigo-300 text-[11px]">Dipoles AI</span>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="lg:col-span-5 bg-[#0f172a] border border-white/10 rounded-2xl p-5 space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-white/10">
              <Sparkles className="w-4 h-4 text-sky-400" />
              <h4 className="text-sm font-semibold text-white">Efek AI {tool.title}</h4>
            </div>

            {/* Super-Clarity Options */}
            {engineId === 'ai-enhancer' && (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs text-slate-300 mb-1">
                    <span>Ketajaman Mikro (Sharpness)</span>
                    <span className="font-mono text-indigo-400">{sharpness}%</span>
                  </div>
                  <input
                    type="range"
                    min="20"
                    max="100"
                    value={sharpness}
                    onChange={(e) => setSharpness(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-slate-300 mb-1">
                    <span>Restorasi Kejernihan (Clarity S-Curve)</span>
                    <span className="font-mono text-indigo-400">{clarity}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="80"
                    value={clarity}
                    onChange={(e) => setClarity(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>
              </div>
            )}

            {/* BG Remover Options */}
            {engineId === 'ai-bg-remover' && (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs text-slate-300 mb-1">
                    <span>Toleransi Deteksi Tepi</span>
                    <span className="font-mono text-indigo-400">{bgTolerance}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="60"
                    value={bgTolerance}
                    onChange={(e) => setBgTolerance(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Mendeteksi latar belakang secara cerdas dan menghasilkan file PNG transparan beresolusi penuh.
                  </p>
                </div>
              </div>
            )}

            {/* Cinematic Presets */}
            {engineId === 'ai-color-grade' && (
              <div className="space-y-3">
                <label className="text-xs text-slate-300 block">Pilih Gaya Warna Sinematik</label>
                <div className="space-y-2">
                  {[
                    { id: 'cyberpunk', label: 'Cyberpunk Neon', desc: 'Sian elektrik & magenta malam' },
                    { id: 'teal-orange', label: 'Teal & Orange', desc: 'Gaya Hollywood blockbuster' },
                    { id: 'golden-hour', label: 'Golden Hour Sunset', desc: 'Cahaya keemasan hangat' },
                    { id: 'moody-noir', label: 'Moody Noir', desc: 'Kontras dramatis monokrom' },
                    { id: 'nordic', label: 'Nordic Clean', desc: 'Sejuk, tajam, minimalis' }
                  ].map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setColorPreset(p.id as any)}
                      className={`w-full p-2.5 text-left rounded-xl border transition-all flex items-center justify-between ${
                        colorPreset === p.id
                          ? 'bg-indigo-600/20 border-indigo-500 text-white'
                          : 'bg-[#111827] border-white/10 text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold">{p.label}</div>
                        <div className="text-[10px] text-slate-400">{p.desc}</div>
                      </div>
                      {colorPreset === p.id && <Check className="w-4 h-4 text-indigo-400" />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* AI Smart Thumbnail Options */}
            {engineId === 'ai-smart-thumbnail' && (
              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="text-slate-300 block mb-1.5 font-medium">Format Rasio Cover</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: '16:9', label: '16:9 YouTube' },
                      { id: '9:16', label: '9:16 TikTok' },
                      { id: '1:1', label: '1:1 Feed IG' }
                    ].map((ar) => (
                      <button
                        key={ar.id}
                        type="button"
                        onClick={() => setThumbAspect(ar.id as typeof thumbAspect)}
                        className={`py-2 px-2 rounded-lg border font-semibold transition-all cursor-pointer ${
                          thumbAspect === ar.id
                            ? 'bg-indigo-600 text-white border-indigo-500'
                            : 'bg-[#111827] text-slate-300 border-white/10'
                        }`}
                      >
                        {ar.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-slate-300 block mb-1 font-medium">Judul Besar (Headline)</label>
                  <input
                    type="text"
                    value={thumbHeadline}
                    onChange={(e) => setThumbHeadline(e.target.value)}
                    placeholder="Ketik judul utama thumbnail..."
                    className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white font-semibold"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-2">
                    <label className="text-slate-300 block mb-1 font-medium">Teks Lencana (Badge)</label>
                    <input
                      type="text"
                      value={thumbBadge}
                      onChange={(e) => setThumbBadge(e.target.value)}
                      placeholder="WAJIB TONTON"
                      className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="text-slate-300 block mb-1 font-medium">Warna Aksen</label>
                    <input
                      type="color"
                      value={thumbAccent}
                      onChange={(e) => setThumbAccent(e.target.value)}
                      className="w-full h-9 bg-[#111827] border border-white/10 rounded-lg cursor-pointer p-1"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Action Button */}
            <div className="pt-2 border-t border-white/10">
              {!procState.resultUrl ? (
                <button
                  onClick={handleProcessAi}
                  disabled={procState.isProcessing}
                  className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-semibold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                >
                  {procState.isProcessing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-white" />
                      <span>Sedang Merender Efek AI...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-indigo-200" />
                      <span>Terapkan Efek AI</span>
                    </>
                  )}
                </button>
              ) : (
                <div className="space-y-2">
                  <a
                    href={procState.resultUrl}
                    download={procState.resultFilename || 'aed_ai_output'}
                    className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Unduh Hasil AI ({formatKB(procState.resultSize || 0)})</span>
                  </a>
                  <button
                    onClick={() => setProcState(prev => ({ ...prev, resultUrl: null }))}
                    className="w-full py-2 text-xs text-slate-400 hover:text-white transition-colors"
                  >
                    Eksplorasi Efek Lain
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AI PROMPT GENERATOR VIEW */}
      {engineId === 'ai-prompt-generator' && (
        <div className="bg-[#0f172a] border border-white/10 rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <h4 className="text-sm font-semibold text-white">AI Video & Image Prompt Creator</h4>
            </div>
            <span className="text-xs text-indigo-300 font-mono">Sora · Midjourney · Kling · Flux</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div className="space-y-4">
              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Target AI Model</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'midjourney', label: 'Midjourney' },
                    { id: 'sora', label: 'OpenAI Sora' },
                    { id: 'kling', label: 'Kling AI' },
                    { id: 'flux', label: 'Flux.1' }
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setAiModel(m.id as any)}
                      className={`py-2 text-[11px] font-semibold rounded-lg border transition-all ${
                        aiModel === m.id
                          ? 'bg-purple-600 text-white border-purple-500 shadow-md'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-slate-300 block mb-1 font-medium">Subjek / Konsep Visual</label>
                <textarea
                  rows={3}
                  value={promptTopic}
                  onChange={(e) => setPromptTopic(e.target.value)}
                  className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-xl text-xs text-white resize-none"
                  placeholder="Ketik ide visual atau konsep adegan..."
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-slate-300 block mb-1 font-medium">Art Style</label>
                  <select
                    value={promptStyle}
                    onChange={(e) => setPromptStyle(e.target.value)}
                    className="w-full px-2 py-1.5 bg-[#111827] border border-white/10 rounded-lg text-[11px] text-white"
                  >
                    <option value="cinematic-hyperreal">Cinematic 8K</option>
                    <option value="cyberpunk-neon">Cyberpunk Neon</option>
                    <option value="anime-shinkai">Anime Shinkai</option>
                    <option value="dark-fantasy">Dark Fantasy</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-300 block mb-1 font-medium">Pencahayaan</label>
                  <select
                    value={promptLighting}
                    onChange={(e) => setPromptLighting(e.target.value)}
                    className="w-full px-2 py-1.5 bg-[#111827] border border-white/10 rounded-lg text-[11px] text-white"
                  >
                    <option value="neon-cyber">Neon Cyber Glow</option>
                    <option value="golden-hour">Golden Hour Sun</option>
                    <option value="studio-soft">Studio Softbox</option>
                    <option value="dramatic-moody">Dramatic Noir</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-300 block mb-1 font-medium">Kamera</label>
                  <select
                    value={promptCamera}
                    onChange={(e) => setPromptCamera(e.target.value)}
                    className="w-full px-2 py-1.5 bg-[#111827] border border-white/10 rounded-lg text-[11px] text-white"
                  >
                    <option value="wide-drone">Wide Drone</option>
                    <option value="portrait-85mm">Portrait 85mm</option>
                    <option value="fpv-dynamic">FPV Dynamic</option>
                    <option value="macro">Macro Lens</option>
                  </select>
                </div>
              </div>

              <button
                onClick={handleProcessAi}
                className="w-full py-2.5 px-4 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Hasilkan Prompt AI Presisi Tinggi</span>
              </button>
            </div>

            <div className="bg-[#0b1120] border border-white/10 rounded-xl p-4 flex flex-col justify-between space-y-3">
              {generatedPromptData ? (
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-semibold text-purple-300">Prompt Positif (Siap Salin):</span>
                      <button
                        onClick={() => navigator.clipboard.writeText(generatedPromptData.positivePrompt)}
                        className="text-[10px] px-2 py-0.5 bg-white/10 hover:bg-white/20 text-white rounded transition-colors"
                      >
                        Salin Teks
                      </button>
                    </div>
                    <p className="p-2.5 bg-black/40 border border-white/5 rounded-lg font-mono text-[11px] text-slate-200 leading-relaxed select-all">
                      {generatedPromptData.positivePrompt}
                    </p>
                  </div>

                  <div>
                    <span className="font-semibold text-rose-300 block mb-1">Negative Prompt:</span>
                    <p className="p-2 bg-black/40 border border-white/5 rounded-lg font-mono text-[10px] text-slate-400 select-all">
                      {generatedPromptData.negativePrompt}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-white/10 flex justify-between items-center text-[11px] text-slate-400 font-mono">
                    <span>{generatedPromptData.parameters}</span>
                    <a
                      href={procState.resultUrl || '#'}
                      download={procState.resultFilename || 'ai_prompt.txt'}
                      className="text-purple-400 hover:underline inline-flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" /> Unduh .TXT
                    </a>
                  </div>
                </div>
              ) : (
                <div className="text-center py-10 text-slate-400 flex flex-col items-center justify-center space-y-2">
                  <Sparkles className="w-8 h-8 text-purple-500/40" />
                  <p>Sesuaikan opsi di sebelah kiri lalu klik tombol untuk meng-generate prompt.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AI SCRIPT WRITER VIEW */}
      {engineId === 'ai-script-writer' && (
        <div className="bg-[#0f172a] border border-white/10 rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <h4 className="text-sm font-semibold text-white">AI Viral Video Script & Hook Generator</h4>
            </div>
            <span className="text-xs text-amber-300 font-mono">30-60 Detik Short-Form</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div className="space-y-4">
              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Platform Tujuan</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'tiktok', label: 'TikTok' },
                    { id: 'reels', label: 'Instagram Reels' },
                    { id: 'youtube_shorts', label: 'YT Shorts' }
                  ].map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setScriptPlatform(p.id as any)}
                      className={`py-2 text-[11px] font-semibold rounded-lg border transition-all ${
                        scriptPlatform === p.id
                          ? 'bg-amber-600 text-white border-amber-500 shadow-md'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Gaya Nada Bicara (Tone)</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { id: 'viral', label: 'Viral & Hook' },
                    { id: 'edukasi', label: 'Edukasi' },
                    { id: 'storytelling', label: 'Cerita' },
                    { id: 'komedi', label: 'Santai' }
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setScriptTone(t.id as any)}
                      className={`py-2 text-[11px] font-semibold rounded-lg border transition-all ${
                        scriptTone === t.id
                          ? 'bg-amber-600/30 text-amber-200 border-amber-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-slate-300 block mb-1 font-medium">Topik / Ide Utama Video</label>
                <input
                  type="text"
                  value={scriptTopic}
                  onChange={(e) => setScriptTopic(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#111827] border border-white/10 rounded-xl text-xs text-white"
                  placeholder="Contoh: 3 AI tools gratis untuk pelajar"
                />
              </div>

              <button
                onClick={handleProcessAi}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Buat Naskah Lengkap Otomatis</span>
              </button>
            </div>

            <div className="bg-[#0b1120] border border-white/10 rounded-xl p-4 max-h-[380px] overflow-y-auto space-y-3">
              {generatedScript ? (
                <div className="space-y-3">
                  <div className="flex justify-between items-center pb-2 border-b border-white/10">
                    <span className="font-bold text-amber-300 text-xs">{generatedScript.title}</span>
                    <button
                      onClick={() => navigator.clipboard.writeText(generatedScript.fullScriptText)}
                      className="text-[10px] px-2 py-0.5 bg-white/10 hover:bg-white/20 text-white rounded transition-colors"
                    >
                      Salin Seluruh Naskah
                    </button>
                  </div>

                  <div className="p-2.5 bg-rose-950/20 border border-rose-800/30 rounded-lg">
                    <span className="text-[10px] text-rose-400 font-bold block mb-0.5">3-DETIK PERTAMA HOOK:</span>
                    <p className="text-xs text-white font-medium">"{generatedScript.hook}"</p>
                  </div>

                  <div className="space-y-2">
                    {generatedScript.bodyScenes.map((sc, idx) => (
                      <div key={idx} className="p-2.5 bg-black/40 border border-white/5 rounded-lg space-y-1">
                        <div className="font-mono text-[10px] text-amber-400 font-semibold">{sc.time}</div>
                        <div className="text-[11px] text-slate-400 italic">Visual: {sc.visualCue}</div>
                        <div className="text-[11px] text-slate-200">Audio: "{sc.spokenLine}"</div>
                      </div>
                    ))}
                  </div>

                  {procState.resultUrl && (
                    <div className="pt-2 border-t border-white/10 flex justify-end">
                      <a
                        href={procState.resultUrl}
                        download={procState.resultFilename || 'naskah_konten.txt'}
                        className="text-xs text-amber-400 hover:underline inline-flex items-center gap-1 font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" /> Unduh Dokumen Naskah (.TXT)
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-12 text-slate-400 flex flex-col items-center justify-center space-y-2">
                  <Zap className="w-8 h-8 text-amber-500/40" />
                  <p>Naskah terstruktur lengkap dengan aba-aba visual akan muncul di sini.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AI VOICEOVER STUDIO VIEW */}
      {engineId === 'ai-voiceover-studio' && (
        <div className="bg-[#0f172a] border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Mic className="w-4 h-4 text-emerald-400" />
              <h4 className="text-sm font-semibold text-white">AI Voiceover Narator Studio</h4>
            </div>
            <span className="text-xs text-emerald-300 font-mono">Text-to-Speech Engine</span>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <label className="text-slate-300 block mb-1 font-medium">Ketik Naskah Narasi</label>
              <textarea
                rows={3}
                value={voiceText}
                onChange={(e) => setVoiceText(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#111827] border border-white/10 rounded-xl text-sm text-white resize-none"
                placeholder="Masukkan teks yang ingin diubah menjadi suara..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Kecepatan Tempo Suara</span>
                  <span className="font-mono text-emerald-400">{voiceRate}x</span>
                </div>
                <input
                  type="range"
                  min="0.7"
                  max="1.5"
                  step="0.05"
                  value={voiceRate}
                  onChange={(e) => setVoiceRate(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Tinggi Nada (Pitch)</span>
                  <span className="font-mono text-emerald-400">{voicePitch}x</span>
                </div>
                <input
                  type="range"
                  min="0.7"
                  max="1.4"
                  step="0.05"
                  value={voicePitch}
                  onChange={(e) => setVoicePitch(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleToggleLiveSpeech}
                className={`py-2.5 px-4 font-semibold rounded-xl border transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  isSpeakingLive
                    ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-500'
                    : 'bg-[#111827] hover:bg-slate-800 text-emerald-300 border-emerald-500/40'
                }`}
              >
                {isSpeakingLive ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Hentikan Suara Narator</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>Putar Narator Indonesia (Live TTS)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleProcessAi}
                disabled={procState.isProcessing}
                className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Ekspor Cadence Audio (.MP3)</span>
              </button>
            </div>

            {procState.resultUrl && (
              <div className="p-4 bg-[#0b1120] border border-white/10 rounded-xl space-y-3 mt-3">
                <div className="text-slate-300 font-semibold text-xs">Pratinjau Berkas Audio (.MP3):</div>
                <audio controls src={procState.resultUrl} className="w-full h-10" />
                <a
                  href={procState.resultUrl}
                  download={procState.resultFilename || 'voiceover_ai.mp3'}
                  className="w-full py-2 px-3 bg-emerald-600/30 hover:bg-emerald-600/40 text-emerald-200 border border-emerald-500/40 font-semibold text-xs rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh File Audio MP3</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* AI MUSIC MOOD VIEW */}
      {engineId === 'ai-music-mood' && (
        <div className="bg-[#0f172a] border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-sky-400" />
              <h4 className="text-sm font-semibold text-white">AI Audio Vibe & Mood Detector</h4>
            </div>
            <span className="text-xs text-sky-300 font-mono">BPM · Mood · Energy Classification</span>
          </div>

          {!audioMoodReport ? (
            <div className="text-center py-8 space-y-3">
              <p className="text-xs text-slate-300 max-w-md mx-auto">
                AI akan membaca spektrum frekuensi dan energi dinamis dari berkas audio ini untuk mendeteksi tempo BPM, suasana hati, dan kecocokan genre konten.
              </p>
              <button
                onClick={handleProcessAi}
                disabled={procState.isProcessing}
                className="py-2.5 px-5 bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs rounded-xl shadow-md transition-all inline-flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Analisis Mood Audio</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-[#0b1120] border border-white/5 rounded-xl">
                  <span className="text-slate-400 block text-[10px]">Suasana Mood</span>
                  <span className="font-bold text-white text-xs mt-1 block">{audioMoodReport.mood}</span>
                </div>
                <div className="p-3 bg-[#0b1120] border border-white/5 rounded-xl">
                  <span className="text-slate-400 block text-[10px]">Estimasi BPM</span>
                  <span className="font-mono font-bold text-sky-400 text-base mt-1 block">{audioMoodReport.bpm} BPM</span>
                </div>
                <div className="p-3 bg-[#0b1120] border border-white/5 rounded-xl">
                  <span className="text-slate-400 block text-[10px]">Tingkat Energi</span>
                  <span className="font-bold text-emerald-400 text-xs mt-1 block">{audioMoodReport.energy}</span>
                </div>
                <div className="p-3 bg-[#0b1120] border border-white/5 rounded-xl">
                  <span className="text-slate-400 block text-[10px]">Kunci Nada</span>
                  <span className="font-bold text-purple-400 text-xs mt-1 block">{audioMoodReport.key}</span>
                </div>
              </div>

              <div className="p-3.5 bg-[#0b1120] border border-white/5 rounded-xl text-xs space-y-2">
                <span className="font-semibold text-white">Deskripsi Rekomendasi Vibe:</span>
                <p className="text-slate-300 leading-relaxed text-[11px]">{audioMoodReport.vibeDescription}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {audioMoodReport.tags.map(t => (
                    <span key={t} className="px-2 py-0.5 bg-sky-950/60 border border-sky-500/30 text-sky-300 rounded text-[10px] font-mono">
                      #{t}
                    </span>
                  ))}
                </div>
              </div>

              {procState.resultUrl && (
                <div className="pt-2 flex justify-end">
                  <a
                    href={procState.resultUrl}
                    download={procState.resultFilename || 'ai_mood_report.txt'}
                    className="text-xs text-sky-400 hover:underline inline-flex items-center gap-1 font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" /> Unduh Laporan Analisis (.TXT)
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* AI SOCIAL CAPTION, HOOK & HASHTAG RESEARCH VIEW */}
      {engineId === 'ai-caption-hashtag' && (
        <div className="bg-[#0f172a] border border-white/10 rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-400" />
              <h4 className="text-sm font-semibold text-white">AI Caption, Hook &amp; Riset Hashtag Sosmed</h4>
            </div>
            <span className="text-xs text-sky-300 font-mono">TikTok · IG · YT · LinkedIn</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div className="space-y-4">
              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Platform Media Sosial</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'tiktok', label: 'TikTok' },
                    { id: 'instagram', label: 'Instagram' },
                    { id: 'youtube', label: 'YouTube' },
                    { id: 'linkedin', label: 'LinkedIn' }
                  ].map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => setCapPlatform(pl.id as typeof capPlatform)}
                      className={`py-2 text-[11px] font-semibold rounded-lg border transition-all cursor-pointer ${
                        capPlatform === pl.id
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {pl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Karakter Gaya Bahasa</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'santai-gaul', label: 'Santai & Relatable' },
                    { id: 'edukasi', label: 'Edukasi Informatif' },
                    { id: 'hard-selling', label: 'Promosi / Jualan' },
                    { id: 'profesional', label: 'Profesional Rapi' }
                  ].map((tn) => (
                    <button
                      key={tn.id}
                      type="button"
                      onClick={() => setCapTone(tn.id as typeof capTone)}
                      className={`py-2 px-2.5 text-[11px] font-semibold rounded-lg border transition-all cursor-pointer ${
                        capTone === tn.id
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {tn.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-slate-300 block mb-1 font-medium">Topik Produk / Konten</label>
                <textarea
                  rows={3}
                  value={capTopic}
                  onChange={(e) => setCapTopic(e.target.value)}
                  placeholder="Contoh: Peluncuran menu kopi susu gula aren literan"
                  className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-xl text-xs text-white resize-none"
                />
              </div>

              <button
                type="button"
                onClick={handleProcessAi}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Riset Caption &amp; Hashtag Sekarang</span>
              </button>
            </div>

            <div className="bg-[#0b1120] border border-white/10 rounded-xl p-4 max-h-[380px] overflow-y-auto space-y-3">
              {captionPack ? (
                <div className="space-y-3">
                  <div className="flex justify-between items-center pb-2 border-b border-white/10">
                    <span className="font-mono text-[11px] text-emerald-400">
                      Jam Upload: {captionPack.bestPostTime}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(captionPack.captionStorytelling)}
                      className="text-[10px] px-2.5 py-1 bg-indigo-600 text-white rounded font-semibold cursor-pointer"
                    >
                      Salin Caption
                    </button>
                  </div>

                  <div className="p-2.5 bg-black/40 border border-white/5 rounded-lg whitespace-pre-wrap text-[11px] text-slate-200 leading-relaxed">
                    {captionPack.captionStorytelling}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[...captionPack.hashtagsNiche, ...captionPack.hashtagsTrending].map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 bg-sky-950/50 border border-sky-500/30 text-sky-300 rounded font-mono text-[10px]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {procState.resultUrl && (
                    <div className="pt-2 border-t border-white/10 flex justify-end">
                      <a
                        href={procState.resultUrl}
                        download={procState.resultFilename || 'paket_caption_hashtag.txt'}
                        className="text-xs text-sky-400 hover:underline inline-flex items-center gap-1 font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" /> Unduh Paket Riset (.TXT)
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-12 text-slate-400 flex flex-col items-center justify-center space-y-2">
                  <Sparkles className="w-8 h-8 text-sky-500/40" />
                  <p>Hook kalimat pembuka, caption storytelling, jam posting, dan kombinasi hashtag akan tampil di sini.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AI DOCUMENT SUMMARIZER VIEW */}
      {engineId === 'ai-doc-summarizer' && (
        <div className="bg-[#0f172a] border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-sky-400" />
              <h4 className="text-sm font-semibold text-white">AI Document Summarizer (PDF, Word &amp; Teks)</h4>
            </div>
            <span className="text-xs text-sky-300 font-mono">Eksekutif · Poin Inti · Kata Kunci</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
            <div className="lg:col-span-6 space-y-4">
              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Kedalaman Ringkasan</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'ringkas', label: 'Ringkas (3 Poin)' },
                    { id: 'standar', label: 'Standar (5 Poin)' },
                    { id: 'mendalam', label: 'Mendalam (8 Poin)' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSummaryLength(opt.id as typeof summaryLength)}
                      className={`py-2 px-2 rounded-lg border font-semibold transition-colors cursor-pointer ${
                        summaryLength === opt.id
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-slate-300 block mb-1 font-medium">
                  Isi Dokumen Sumber (Otomatis terisi dari PDF/DOCX/TXT atau tempel langsung)
                </label>
                <textarea
                  rows={8}
                  value={docInputText}
                  onChange={(e) => setDocInputText(e.target.value)}
                  placeholder="Tempelkan artikel, laporan kerja, jurnal, atau surat resmi di sini..."
                  className="w-full p-3 bg-[#111827] border border-white/10 rounded-xl text-xs text-white leading-relaxed"
                />
              </div>

              <button
                type="button"
                onClick={handleProcessAi}
                disabled={procState.isProcessing}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{procState.isProcessing ? 'Meringkas Dokumen...' : 'Buat Ringkasan & Poin Inti'}</span>
              </button>

              {procState.error && (
                <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-800/40 text-rose-300 text-xs">
                  {procState.error}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 bg-[#0b1120] border border-white/10 rounded-xl p-4 max-h-[420px] overflow-y-auto space-y-3">
              {docSummaryResult ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                    <span className="font-mono text-[11px] text-emerald-400">
                      {docSummaryResult.wordCount.toLocaleString('id-ID')} kata · ~{docSummaryResult.readingMinutes} mnt baca
                    </span>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(docSummaryResult.fullReportText)}
                      className="px-2.5 py-1 bg-indigo-600 text-white rounded text-[10px] font-semibold cursor-pointer"
                    >
                      Salin Ringkasan
                    </button>
                  </div>

                  <div className="p-3 bg-indigo-950/30 border border-indigo-500/25 rounded-lg space-y-1">
                    <span className="text-[10px] font-bold text-indigo-300 uppercase">Ringkasan Eksekutif</span>
                    <p className="text-slate-200 leading-relaxed">{docSummaryResult.executiveSummary}</p>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-sky-300 uppercase">Poin-Poin Inti Penting</span>
                    {docSummaryResult.keyPoints.map((pt, idx) => (
                      <div key={idx} className="p-2.5 bg-black/40 border border-white/5 rounded-lg text-slate-200 leading-relaxed">
                        <strong className="text-sky-400 font-mono mr-1.5">{idx + 1}.</strong>
                        {pt}
                      </div>
                    ))}
                  </div>

                  {docSummaryResult.topKeywords.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {docSummaryResult.topKeywords.map((kw) => (
                        <span
                          key={kw}
                          className="px-2 py-0.5 bg-slate-800 border border-slate-700 text-slate-300 rounded font-mono text-[10px]"
                        >
                          #{kw}
                        </span>
                      ))}
                    </div>
                  )}

                  {procState.resultUrl && (
                    <div className="pt-2 border-t border-white/10 flex justify-end">
                      <a
                        href={procState.resultUrl}
                        download={procState.resultFilename || 'ringkasan_dokumen.txt'}
                        className="text-xs text-emerald-400 hover:underline inline-flex items-center gap-1 font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" /> Unduh Laporan Ringkasan (.TXT)
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-14 text-slate-400 flex flex-col items-center justify-center space-y-2">
                  <Info className="w-8 h-8 text-sky-500/40" />
                  <p>Hasil ringkasan eksekutif dan poin-poin inti dokumen akan tampil di sini.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AI SMART QR & LINK ART STUDIO VIEW */}
      {engineId === 'ai-qr-generator' && (
        <div className="bg-[#0f172a] border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <h4 className="text-sm font-semibold text-white">AI Smart QR &amp; Link Art Studio HD</h4>
            </div>
            <span className="text-xs text-emerald-300 font-mono">1000×1220 PNG · Error Correction H</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs items-start">
            <div className="lg:col-span-6 space-y-3.5">
              <div>
                <label className="text-slate-300 block mb-1 font-medium">Tautan URL / Nomor WhatsApp / Teks QR</label>
                <input
                  type="text"
                  value={qrPayload}
                  onChange={(e) => setQrPayload(e.target.value)}
                  placeholder="https://aedstudio.vercel.app atau https://wa.me/628123456789"
                  className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 block mb-1 font-medium">Judul Poster Atas</label>
                  <input
                    type="text"
                    value={qrHeadline}
                    onChange={(e) => setQrHeadline(e.target.value)}
                    placeholder="SCAN QR CODE RESMI"
                    className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 block mb-1 font-medium">Subjudul / Keterangan</label>
                  <input
                    type="text"
                    value={qrSubtitle}
                    onChange={(e) => setQrSubtitle(e.target.value)}
                    placeholder="Kunjungi katalog & layanan resmi"
                    className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-300 block mb-1.5 font-medium">Tema Kartu Poster QR</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'cyber-midnight', label: 'Cyber Midnight Dark' },
                    { id: 'corporate-clean', label: 'Clean Corporate White' },
                    { id: 'emerald-brand', label: 'Emerald Bisnis / UMKM' },
                    { id: 'amber-gold', label: 'Luxury Gold Edition' }
                  ].map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setQrTheme(th.id as typeof qrTheme)}
                      className={`py-2 px-3 rounded-lg border text-left font-semibold transition-colors cursor-pointer ${
                        qrTheme === th.id
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-[#111827] text-slate-300 border-white/10'
                      }`}
                    >
                      {th.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#111827] border border-white/10">
                <span className="text-slate-300 truncate">
                  Logo Tengah: <strong className="text-white">{qrLogoFile ? qrLogoFile.name : 'Tanpa Logo (Opsional)'}</strong>
                </span>
                <label className="px-2.5 py-1 rounded bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200 border border-indigo-500/40 font-semibold cursor-pointer shrink-0 ml-2">
                  Pilih Logo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) setQrLogoFile(e.target.files[0]);
                    }}
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={handleProcessAi}
                disabled={procState.isProcessing}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{procState.isProcessing ? 'Merender Poster QR...' : 'Buat Poster QR Code HD Sekarang'}</span>
              </button>
            </div>

            <div className="lg:col-span-6 bg-[#0b1120] border border-white/10 rounded-xl p-4 flex flex-col items-center justify-center min-h-[320px] space-y-3">
              {procState.resultUrl ? (
                <>
                  <img
                    src={procState.resultUrl}
                    decoding="async"
                    alt="Hasil QR Code HD"
                    className="max-h-[320px] w-auto rounded-lg shadow-lg border border-white/10"
                  />
                  <a
                    href={procState.resultUrl}
                    download={procState.resultFilename || 'qr_code_aed_studio.png'}
                    className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Unduh Poster QR PNG ({formatKB(procState.resultSize || 0)})</span>
                  </a>
                </>
              ) : (
                <div className="text-center py-10 text-slate-400 space-y-2">
                  <Sparkles className="w-8 h-8 text-emerald-500/40 mx-auto" />
                  <p>Masukkan tautan tujuan lalu klik tombol buat untuk menampilkan kartu QR Code siap cetak.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
