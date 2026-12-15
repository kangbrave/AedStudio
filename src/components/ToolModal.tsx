import React, { useState, useRef, useEffect, Suspense, lazy } from 'react';
import {
  X, Upload, Sparkles, AlertCircle, Loader2
} from 'lucide-react';
import { ToolItem } from '../types';
import { BrandLogo } from './BrandLogo';
import { createSampleFile } from '../utils/aiTools';

// Lazy-load heavy workspaces on-demand so initial app load stays feather-light
const ImageToolWorkspace = lazy(() =>
  import('./workspaces/ImageToolWorkspace').then((m) => ({ default: m.ImageToolWorkspace }))
);
const AudioToolWorkspace = lazy(() =>
  import('./workspaces/AudioToolWorkspace').then((m) => ({ default: m.AudioToolWorkspace }))
);
const VideoToolWorkspace = lazy(() =>
  import('./workspaces/VideoToolWorkspace').then((m) => ({ default: m.VideoToolWorkspace }))
);
const PdfToolWorkspace = lazy(() =>
  import('./workspaces/PdfToolWorkspace').then((m) => ({ default: m.PdfToolWorkspace }))
);
const AiToolWorkspace = lazy(() =>
  import('./workspaces/AiToolWorkspace').then((m) => ({ default: m.AiToolWorkspace }))
);
const Mp3ToMp4Workspace = lazy(() =>
  import('./workspaces/Mp3ToMp4Workspace').then((m) => ({ default: m.Mp3ToMp4Workspace }))
);
const VisualizerStudioWorkspace = lazy(() =>
  import('./workspaces/VisualizerStudioWorkspace').then((m) => ({ default: m.VisualizerStudioWorkspace }))
);
const VideoConverterWorkspace = lazy(() =>
  import('./workspaces/VideoConverterWorkspace').then((m) => ({ default: m.VideoConverterWorkspace }))
);
const VocalKaraokeFxWorkspace = lazy(() =>
  import('./workspaces/VocalKaraokeFxWorkspace').then((m) => ({
    default: m.VocalKaraokeFxWorkspace,
  }))
);
const WpsAdobeWorkspace = lazy(() =>
  import('./workspaces/WpsAdobeWorkspace').then((m) => ({
    default: m.WpsAdobeWorkspace,
  }))
);

interface ToolModalProps {
  tool: ToolItem;
  initialFile?: File | null;
  onClose: () => void;
  onSelectAnotherTool: (toolId: string) => void;
}

const WorkspaceLoader: React.FC = () => (
  <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
    <Loader2 className="w-5 h-5 animate-spin text-sky-500" />
    <span className="text-xs font-medium">Memuat modul perkakas...</span>
  </div>
);

export const ToolModal: React.FC<ToolModalProps> = ({
  tool,
  initialFile,
  onClose,
  onSelectAnotherTool
}) => {
  const [file, setFile] = useState<File | null>(initialFile || null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const engineId = tool.engineId || tool.id;

  const isGeneratorTool = (id: string) =>
    id === 'ai-prompt-generator' ||
    id === 'ai-script-writer' ||
    id === 'ai-voiceover-studio' ||
    id === 'ai-caption-hashtag' ||
    id === 'ai-qr-generator' ||
    id === 'wps-doc-template' ||
    id === 'wps-kwitansi-nota';

  const isFileCompatibleWithTool = (candidate: File, targetTool: ToolItem): boolean => {
    if (candidate.name === 'template_dokumen.txt') return false;
    const accepted = targetTool.acceptedMimeTypes || '*/*';
    if (accepted === '*/*') return true;
    const ext = `.${(candidate.name.split('.').pop() || '').toLowerCase()}`;
    if (targetTool.acceptedExtensions.some((e) => e.toLowerCase() === ext)) return true;
    const rules = accepted.split(',').map((s) => s.trim().toLowerCase());
    const mime = (candidate.type || '').toLowerCase();
    return rules.some((r) => {
      if (r.endsWith('/*')) return mime.startsWith(r.slice(0, -1));
      if (r.startsWith('.')) return r === ext;
      return mime === r;
    });
  };

  useEffect(() => {
    setErrorMessage(null);
    if (initialFile && isFileCompatibleWithTool(initialFile, tool)) {
      setFile(initialFile);
      return;
    }
    if (isGeneratorTool(engineId)) {
      setFile(new File(['AED STUDIO | AEDKACRUT'], 'template_dokumen.txt', { type: 'text/plain' }));
      return;
    }
    setFile((prev) => (prev && isFileCompatibleWithTool(prev, tool) ? prev : null));
  }, [initialFile, tool, engineId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const validateAndSetFile = (f: File) => {
    setErrorMessage(null);
    setFile(f);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleLoadSample = async () => {
    try {
      let sampleType: 'image' | 'audio' | 'pdf' | 'video' | 'text' | 'csv' = 'image';
      if (
        engineId === 'pdf-scanner' ||
        engineId === 'pdf-image-to-pdf' ||
        engineId === 'adobe-psd-lightroom' ||
        engineId === 'adobe-color-swatch' ||
        engineId === 'adobe-posterize-halftone' ||
        engineId === 'ai-smart-thumbnail' ||
        engineId === 'ai-qr-generator'
      ) {
        sampleType = 'image';
      } else if (engineId === 'wps-excel-converter') {
        sampleType = 'csv';
      } else if (engineId === 'wps-word-to-pdf' || engineId === 'ai-doc-summarizer') {
        sampleType = 'text';
      } else if (
        engineId === 'wps-pdf-to-word' ||
        engineId === 'adobe-sign-pdf' ||
        engineId === 'adobe-protect-flatten' ||
        tool.category === 'pdf'
      ) {
        sampleType = 'pdf';
      } else if (
        tool.category === 'audio' ||
        engineId === 'ai-transcriber' ||
        engineId === 'ai-music-mood'
      ) {
        sampleType = 'audio';
      } else if (tool.category === 'video') {
        sampleType = 'video';
      } else {
        sampleType = 'image';
      }

      const sample = await createSampleFile(sampleType);
      validateAndSetFile(sample);
    } catch {
      setErrorMessage('Gagal memuat file contoh');
    }
  };

  const isVisualizerTool = engineId === 'video-visualizer' || engineId === 'audio-visualizer';
  const isVocalFxTool = engineId === 'audio-vocal-fx-studio' || engineId === 'ai-vocal-karaoke';
  const isVideoConverterTool = engineId === 'webm-to-mp4' || engineId === 'mp4-to-webm';
  const useWideModal = isVisualizerTool || isVocalFxTool;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/65 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className={`relative w-full ${
          useWideModal ? 'max-w-5xl' : 'max-w-4xl'
        } bg-white dark:bg-[#060b18] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden my-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Slim Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/80 dark:bg-[#091122]">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="sm" showWordmark={false} />
            <div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                <span>Aed Studio</span>
                <span aria-hidden="true">/</span>
                <span className="capitalize">
                  {tool.category === 'office' ? 'WPS & Adobe' : tool.category}
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
                {tool.title}
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors focus:outline-none cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body — keyed by tool.id so switching tools frees previous workspace RAM */}
        <div key={tool.id} className="p-4 sm:p-5 workspace-shell">
          <Suspense fallback={<WorkspaceLoader />}>
            {isVisualizerTool ? (
              <VisualizerStudioWorkspace tool={tool} onReset={() => setFile(null)} />
            ) : engineId === 'mp3-to-mp4' ? (
              <Mp3ToMp4Workspace tool={tool} onReset={() => setFile(null)} />
            ) : !file ? (
              /* Clean Upload Dropzone */
              <div className="space-y-4">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-8 sm:p-12 text-center cursor-pointer transition-colors flex flex-col items-center justify-center ${
                    isDragging
                      ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/20'
                      : 'border-slate-300 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#091122]/60 hover:border-sky-500/60'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={tool.acceptedMimeTypes}
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        validateAndSetFile(e.target.files[0]);
                      }
                    }}
                  />

                  <div className="w-12 h-12 rounded-xl bg-sky-100 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-3 border border-sky-200 dark:border-sky-500/20">
                    <Upload className="w-5 h-5" />
                  </div>

                  <h4 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                    Pilih atau Tarik & Lepas Berkas ke Sini
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                    Format didukung:{' '}
                    <span className="text-sky-600 dark:text-sky-400 font-mono">
                      {tool.acceptedExtensions.join(', ')}
                    </span>
                  </p>

                  <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Pilih Berkas</span>
                  </div>
                </div>

                {/* Sample file loader */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 bg-slate-50 dark:bg-[#091122] border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Ingin mencoba langsung tanpa mengunggah berkas?</span>
                  </div>
                  <button
                    onClick={handleLoadSample}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white font-medium rounded-lg text-xs transition-colors shrink-0 cursor-pointer"
                  >
                    Muat Contoh
                  </button>
                </div>

                {errorMessage && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/40 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                    <span>{errorMessage}</span>
                  </div>
                )}
              </div>
            ) : (
              <div>
                {isVocalFxTool ? (
                  <VocalKaraokeFxWorkspace
                    tool={tool}
                    file={file}
                    onResetFile={() => setFile(null)}
                  />
                ) : (
                  <>
                    {tool.category === 'image' && (
                      <ImageToolWorkspace
                        tool={tool}
                        file={file}
                        onResetFile={() => setFile(null)}
                      />
                    )}

                    {tool.category === 'audio' && (
                      <AudioToolWorkspace
                        tool={tool}
                        file={file}
                        onResetFile={() => setFile(null)}
                      />
                    )}

                    {tool.category === 'video' &&
                      (isVideoConverterTool ? (
                        <VideoConverterWorkspace
                          tool={tool}
                          file={file}
                          onResetFile={() => setFile(null)}
                        />
                      ) : (
                        <VideoToolWorkspace
                          tool={tool}
                          file={file}
                          onResetFile={() => setFile(null)}
                        />
                      ))}

                    {tool.category === 'pdf' && (
                      <PdfToolWorkspace
                        tool={tool}
                        file={file}
                        onResetFile={() => setFile(null)}
                      />
                    )}

                    {tool.category === 'office' && (
                      <WpsAdobeWorkspace
                        tool={tool}
                        file={file}
                        onResetFile={() => setFile(null)}
                      />
                    )}

                    {tool.category === 'ai' && (
                      <AiToolWorkspace
                        tool={tool}
                        file={file}
                        onResetFile={() => setFile(null)}
                        onNavigateToTool={(id) => onSelectAnotherTool(id)}
                      />
                    )}
                  </>
                )}
              </div>
            )}
          </Suspense>
        </div>
      </div>
    </div>
  );
};
