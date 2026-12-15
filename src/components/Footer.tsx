import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { ToolCategory } from '../types';
import { BrandLogo } from './BrandLogo';
import type { LegalPageId } from './LegalPagesModal';

interface FooterProps {
  onSelectCategory: (cat: ToolCategory) => void;
  onOpenLegalPage: (page: LegalPageId) => void;
}

export const Footer: React.FC<FooterProps> = ({ onSelectCategory, onOpenLegalPage }) => {
  const handleLegalClick = (e: React.MouseEvent<HTMLAnchorElement>, page: LegalPageId) => {
    e.preventDefault();
    onOpenLegalPage(page);
  };

  return (
    <footer className="mt-12 border-t border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#030712] text-xs text-slate-600 dark:text-slate-400">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-6 mb-6">
          {/* Col 1: Brand */}
          <div className="col-span-2 md:col-span-1 space-y-2.5">
            <BrandLogo size="sm" />
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed text-xs">
              Ruang kerja konversi dan manipulasi media modern yang ringan, cepat, hemat RAM, dan menjaga privasi berkas Anda.
            </p>
            <div className="pt-0.5">
              <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 text-[11px] font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                100% Sisi Klien
              </span>
            </div>
          </div>

          {/* Col 2: Video & Audio */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white text-xs">Video &amp; Audio</h4>
            <ul className="space-y-1.5">
              <li>
                <button
                  onClick={() => onSelectCategory('video')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  WebM ke MP4 Universal
                </button>
              </li>
              <li>
                <button
                  onClick={() => onSelectCategory('video')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  Studio Visualizer Musik
                </button>
              </li>
              <li>
                <button
                  onClick={() => onSelectCategory('audio')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  Karaoke &amp; Olah Audio MP3
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Gambar & PDF */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white text-xs">Gambar &amp; Scan PDF</h4>
            <ul className="space-y-1.5">
              <li>
                <button
                  onClick={() => onSelectCategory('image')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  Image Timemark GPS
                </button>
              </li>
              <li>
                <button
                  onClick={() => onSelectCategory('pdf')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  Scan Dokumen ke PDF
                </button>
              </li>
              <li>
                <button
                  onClick={() => onSelectCategory('pdf')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  Gabung &amp; Pisah PDF
                </button>
              </li>
            </ul>
          </div>

          {/* Col 4: WPS, Adobe & AI Suite */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white text-xs">WPS, Adobe &amp; AI</h4>
            <ul className="space-y-1.5">
              <li>
                <button
                  onClick={() => onSelectCategory('office')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  WPS Word, Excel &amp; Nota
                </button>
              </li>
              <li>
                <button
                  onClick={() => onSelectCategory('office')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  Adobe e-Sign &amp; Warna Foto
                </button>
              </li>
              <li>
                <button
                  onClick={() => onSelectCategory('ai')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  AI Peringkas &amp; QR Art
                </button>
              </li>
            </ul>
          </div>

          {/* Col 5: Informasi & Kebijakan Resmi (AdSense Compliance) */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900 dark:text-white text-xs">Informasi &amp; Kebijakan</h4>
            <ul className="space-y-1.5">
              <li>
                <a
                  href="/?page=about"
                  onClick={(e) => handleLegalClick(e, 'about')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  Tentang Kami
                </a>
              </li>
              <li>
                <a
                  href="/?page=privacy"
                  onClick={(e) => handleLegalClick(e, 'privacy')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  Kebijakan Privasi
                </a>
              </li>
              <li>
                <a
                  href="/?page=terms"
                  onClick={(e) => handleLegalClick(e, 'terms')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  Syarat &amp; Ketentuan
                </a>
              </li>
              <li>
                <a
                  href="/?page=contact"
                  onClick={(e) => handleLegalClick(e, 'contact')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  Kontak &amp; Bantuan
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-200/70 dark:border-slate-800/70 flex items-center justify-center sm:justify-start text-[11px] text-slate-500 dark:text-slate-400">
          <span className="font-semibold tracking-wide text-slate-700 dark:text-slate-300">
            @ {new Date().getFullYear()} | Aed Studio Creative
          </span>
        </div>
      </div>
    </footer>
  );
};
