import React, { useState, useMemo, useEffect } from 'react';
import {
  X, Search, Sparkles, ChevronRight, Film, Music,
  Image as ImageIcon, FileText, Layers, Scissors,
  Volume2, VolumeX, Maximize2, Minimize2, SunMedium, FastForward,
  FileAudio, Volume1, RefreshCw, Rewind, FileArchive,
  Maximize, Crop, Sliders, CircleDashed, RotateCw,
  Type, Combine, Split, Stamp, Wand2, Palette, Mic, ScanLine,
  Camera, Activity, Eye, Frame, ShieldCheck, Hash, Trash2,
  ArrowLeft, Sun, Moon, Clock, Briefcase, FileSpreadsheet, Table, PenTool
} from 'lucide-react';
import { ToolItem } from '../types';
import { TOOLS_DATA } from '../data/toolsData';
import { BrandLogo } from './BrandLogo';

interface MenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTool: (tool: ToolItem) => void;
  onGoHome?: () => void;
  initialCategory?: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const ICON_MAP: Record<string, React.ElementType> = {
  Minimize2, Maximize2, Music, Scissors, Volume2, VolumeX, Film,
  SunMedium, FastForward, FileAudio, Volume1, Layers,
  RefreshCw, Rewind, FileArchive, Image: ImageIcon,
  Maximize, Crop, Sliders, CircleDashed, RotateCw, Type,
  Combine, Split, FileText, Stamp, Sparkles, Wand2,
  Palette, Mic, ScanLine, Camera, Activity, Eye,
  Frame, ShieldCheck, Hash, Trash2, Clock, Briefcase,
  FileSpreadsheet, Table, PenTool
};

interface CategoryInfo {
  id: string;
  title: string;
  icon: React.ElementType;
  badge?: string;
  iconBg: string;
  iconColor: string;
  description: string;
}

const CATEGORIES_METADATA: CategoryInfo[] = [
  {
    id: 'video',
    title: 'Alat Video',
    icon: Film,
    iconBg: 'bg-indigo-50 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/20',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
    description: 'Konversi WebM ke MP4, Auto-Fit Rasio 9:16/1:1, Filter Sinematik & VHS, Studio Visualizer 240+ efek, dan potong klip.'
  },
  {
    id: 'audio',
    title: 'Alat Audio',
    icon: Music,
    iconBg: 'bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/20',
    iconColor: 'text-sky-600 dark:text-sky-400',
    description: 'Studio Karaoke & 8D MP3, Efek Lo-Fi Vinyl & Radio, Normalisasi Volume & Pangkas Hening, Visualizer, dan Equalizer.'
  },
  {
    id: 'image',
    title: 'Alat Gambar',
    icon: ImageIcon,
    iconBg: 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    description: 'Image Timemark kamera, Studio Pas Foto Resmi (2x3, 3x4, 4x6), Sensor Privasi KTP/Plat, kompresi, dan konversi format.'
  },
  {
    id: 'pdf',
    title: 'Alat Dokumen PDF',
    icon: FileText,
    iconBg: 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20',
    iconColor: 'text-amber-600 dark:text-amber-400',
    description: 'Scan Dokumen ke PDF, Susun Ulang & Duplikat Halaman, Edit Metadata PDF, gabung, pisah, dan penomoran otomatis.'
  },
  {
    id: 'office',
    title: 'WPS Office & Adobe Suite',
    icon: Briefcase,
    iconBg: 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20',
    iconColor: 'text-rose-600 dark:text-rose-400',
    description: 'WPS Kwitansi & Terbilang Rupiah, Word/Excel/PDF, Adobe e-Sign, Lightroom, Adobe Color CMYK & Illustrator Posterize.'
  },
  {
    id: 'ai',
    title: 'AI Modern Suite',
    icon: Sparkles,
    badge: 'AI',
    iconBg: 'bg-purple-50 dark:bg-purple-500/10 border-purple-200 dark:border-purple-500/20',
    iconColor: 'text-purple-600 dark:text-purple-400',
    description: 'AI Thumbnail Cover Maker, AI Caption & Riset Hashtag Sosmed, Super-Clarity, penghapus background, dan narator suara.'
  }
];

export const MenuDrawer: React.FC<MenuDrawerProps> = ({
  isOpen,
  onClose,
  onSelectTool,
  onGoHome,
  initialCategory = null,
  theme,
  onToggleTheme
}) => {
  const PAGE_BATCH = 36;
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlyPopular, setOnlyPopular] = useState<boolean>(false);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_BATCH);

  useEffect(() => {
    if (isOpen) {
      if (initialCategory && initialCategory !== 'all') {
        setSelectedCategory(initialCategory);
      } else {
        setSelectedCategory(null);
      }
      setSearchQuery('');
      setOnlyPopular(false);
      setVisibleCount(PAGE_BATCH);
    }
  }, [isOpen, initialCategory]);

  useEffect(() => {
    setVisibleCount(PAGE_BATCH);
  }, [selectedCategory, searchQuery, onlyPopular]);

  const categoryGroups = useMemo(() => {
    return CATEGORIES_METADATA.map((meta) => ({
      ...meta,
      items: TOOLS_DATA.filter((t) => t.category === meta.id)
    }));
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return [];
    return TOOLS_DATA.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.acceptedExtensions.some((ext) => ext.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  const activeCategoryData = useMemo(() => {
    if (!selectedCategory) return null;
    return categoryGroups.find((c) => c.id === selectedCategory) || null;
  }, [selectedCategory, categoryGroups]);

  const filteredCategoryItems = useMemo(() => {
    if (!activeCategoryData) return [];
    if (!onlyPopular) return activeCategoryData.items;
    return activeCategoryData.items.filter((t) => Boolean(t.popular || t.badge));
  }, [activeCategoryData, onlyPopular]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-start">
      {/* Lightweight Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slim Drawer Panel */}
      <div
        className="relative w-full max-w-lg sm:max-w-xl bg-white dark:bg-[#050914] border-r border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-xl z-10 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Drawer */}
        <div className="px-4 py-3.5 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#080f1e] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (onGoHome) {
                onGoHome();
              } else {
                onClose();
              }
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer hover:opacity-90 transition-opacity"
            title="Kembali ke Beranda"
          >
            <BrandLogo size="sm" showWordmark={false} />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Menu Kategori &amp; Alat
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {selectedCategory && activeCategoryData
                  ? `Kategori: ${activeCategoryData.title}`
                  : 'Pilih kategori untuk menampilkan perkakas'}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              onClick={onToggleTheme}
              className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              aria-label="Ubah Tema"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Tutup Menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Compact Search Bar */}
        <div className="px-4 py-3 border-b border-slate-200/70 dark:border-slate-800/70 shrink-0">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="w-3.5 h-3.5 text-slate-400" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari alat cepat (timemark, scan pdf, wps word, adobe sign, karaoke, webm)..."
              className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-[#091122] border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                aria-label="Bersihkan pencarian"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {searchQuery.trim() !== '' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Hasil <strong className="text-slate-900 dark:text-white">"{searchQuery}"</strong> ({searchResults.length})
                </span>
                <button
                  onClick={() => setSearchQuery('')}
                  className="text-xs text-sky-600 dark:text-sky-400 font-semibold cursor-pointer"
                >
                  Reset
                </button>
              </div>

              {searchResults.length === 0 ? (
                <div className="text-center py-10 px-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs font-semibold text-slate-800 dark:text-white">Alat tidak ditemukan</p>
                  <p className="text-[11px] text-slate-500 mt-1">Gunakan kata kunci lain.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {searchResults.slice(0, visibleCount).map((tool) => {
                      const ItemIcon = ICON_MAP[tool.icon] || Layers;
                      return (
                        <button
                          key={tool.id}
                          onClick={() => {
                            onSelectTool(tool);
                            onClose();
                          }}
                          className="tool-card-cv p-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white hover:bg-slate-50 dark:bg-[#091122] dark:hover:bg-[#0d1830] hover:border-sky-400/50 text-left transition-colors flex items-start gap-2.5 group cursor-pointer"
                        >
                          <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 group-hover:text-sky-600 dark:group-hover:text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                            <ItemIcon className="w-3.5 h-3.5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 truncate">
                              {tool.title}
                            </h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                              {tool.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {searchResults.length > visibleCount && (
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH)}
                      className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 hover:bg-slate-100 dark:bg-[#091122] dark:hover:bg-[#0d1830] text-xs font-semibold text-sky-600 dark:text-sky-400 transition-colors cursor-pointer"
                    >
                      Tampilkan {Math.min(PAGE_BATCH, searchResults.length - visibleCount)} Alat Berikutnya (sisa {searchResults.length - visibleCount})
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : selectedCategory && activeCategoryData ? (
            /* Selected Category Tools */
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => setSelectedCategory(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 text-xs font-medium transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>Semua Kategori</span>
                </button>

                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setOnlyPopular(false)}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      !onlyPopular
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Semua ({activeCategoryData.items.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlyPopular(true)}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      onlyPopular
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Unggulan
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#091122] flex items-start gap-3">
                <div className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${activeCategoryData.iconBg} ${activeCategoryData.iconColor}`}>
                  <activeCategoryData.icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {activeCategoryData.title}
                    </h3>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {filteredCategoryItems.length} alat
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {activeCategoryData.description}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filteredCategoryItems.slice(0, visibleCount).map((tool) => {
                  const ItemIcon = ICON_MAP[tool.icon] || Layers;
                  const isFeatured = Boolean(tool.popular || tool.isAi);

                  return (
                    <button
                      key={tool.id}
                      onClick={() => {
                        onSelectTool(tool);
                        onClose();
                      }}
                      className={`tool-card-cv p-3 rounded-xl border text-left transition-colors flex items-start gap-2.5 group cursor-pointer ${
                        isFeatured
                          ? 'bg-sky-50/50 hover:bg-sky-50 dark:bg-[#0b152b] dark:hover:bg-[#101e3c] border-sky-200 dark:border-sky-500/25 hover:border-sky-400'
                          : 'bg-white hover:bg-slate-50 dark:bg-[#080f1e] dark:hover:bg-[#0d172e] border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        isFeatured
                          ? 'bg-sky-100 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400'
                          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white'
                      }`}>
                        <ItemIcon className="w-4 h-4" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 truncate">
                            {tool.title}
                          </h4>
                          {tool.badge && (
                            <span className="text-[10px] font-medium text-sky-600 dark:text-sky-400 shrink-0">
                              · {tool.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                          {tool.description}
                        </p>
                      </div>

                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white shrink-0 self-center" />
                    </button>
                  );
                })}
              </div>

              {filteredCategoryItems.length > visibleCount && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH)}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 hover:bg-slate-100 dark:bg-[#091122] dark:hover:bg-[#0d1830] text-xs font-semibold text-sky-600 dark:text-sky-400 transition-colors cursor-pointer"
                >
                  Tampilkan {Math.min(PAGE_BATCH, filteredCategoryItems.length - visibleCount)} Alat Berikutnya (sisa {filteredCategoryItems.length - visibleCount})
                </button>
              )}
            </div>
          ) : (
            /* Default State: Category-Only List */
            <div className="space-y-2.5">
              <div className="flex items-center justify-between pb-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Pilih Kategori Media
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {categoryGroups.length} kategori
                </span>
              </div>

              {categoryGroups.map((cat) => {
                const CatIcon = cat.icon;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className="w-full p-3.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white hover:bg-slate-50 dark:bg-[#080f1e] dark:hover:bg-[#0d172e] hover:border-sky-400/50 text-left transition-colors flex items-center gap-3.5 group cursor-pointer"
                  >
                    <div className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${cat.iconBg} ${cat.iconColor}`}>
                      <CatIcon className="w-5 h-5" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                          {cat.title}
                        </h4>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {cat.items.length} alat
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                        {cat.description}
                      </p>
                    </div>

                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Drawer */}
        <div className="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#080f1e] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 shrink-0">
          <span>Aed Studio · {TOOLS_DATA.length} Alat · v{new Date().getFullYear()}</span>
          <div className="flex items-center gap-3">
            {selectedCategory && (
              <button
                onClick={() => setSelectedCategory(null)}
                className="text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium cursor-pointer"
              >
                Kategori
              </button>
            )}
            <button
              onClick={onClose}
              className="text-xs text-sky-600 dark:text-sky-400 font-semibold cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
