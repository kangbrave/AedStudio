import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { isNativeAndroid } from '../utils/androidBridge';

function isStudioPreviewHost(): boolean {
  if (typeof window === 'undefined') return false;
  if (isNativeAndroid()) return false;
  if (window.location.protocol === 'capacitor:' || window.location.protocol === 'file:') {
    return false;
  }
  const host = window.location.hostname;
  if (host.endsWith('.run.app') || host.endsWith('.googleusercontent.com')) {
    return true;
  }
  return Boolean(import.meta.env.DEV) && (host === 'localhost' || host === '127.0.0.1');
}

export const PreviewNetlifyBanner: React.FC = () => {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || !isStudioPreviewHost()) {
    return null;
  }

  return (
    <div className="border-b border-slate-200 dark:border-slate-800/90 bg-sky-50/70 dark:bg-[#071124]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
            Paket Siap Deploy Vercel, GitHub Pages &amp; Build Android APK
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            01. Unduh paket .zip &amp; ekstrak <span aria-hidden="true">·</span> 02. Unggah ke GitHub (otomatis tersedia workflow APK &amp; GitHub Pages) atau Import di Vercel <span aria-hidden="true">·</span> 03. Lihat panduan <span className="font-mono">BUILD_APK_DAN_PAGES.md</span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/aed-studio-vercel-deploy.zip"
            download="aed-studio-vercel-deploy.zip"
            className="h-10 px-4 bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs sm:text-sm rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Unduh Paket Vercel (.zip)</span>
          </a>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Sembunyikan panel unduhan paket Vercel"
            className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
