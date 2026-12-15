import React from 'react';
import { Sparkles, Menu, Sun, Moon } from 'lucide-react';
import { ToolCategory } from '../types';
import { BrandLogo } from './BrandLogo';

interface NavbarProps {
  activeCategory: ToolCategory;
  onSelectCategory: (cat: ToolCategory) => void;
  onGoHome: () => void;
  onOpenQuickAi: () => void;
  onOpenMenu: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeCategory,
  onSelectCategory,
  onGoHome,
  onOpenQuickAi,
  onOpenMenu,
  theme,
  onToggleTheme
}) => {
  const navItems: { id: ToolCategory; label: string; isAi?: boolean }[] = [
    { id: 'video', label: 'Video' },
    { id: 'audio', label: 'Audio' },
    { id: 'image', label: 'Gambar' },
    { id: 'pdf', label: 'PDF' },
    { id: 'office', label: 'WPS & Adobe' },
    { id: 'ai', label: 'AI Suite', isAi: true }
  ];

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#030712]/95">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
        {/* Zone 1: Menu Trigger + Slim Brand Lockup */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={onOpenMenu}
            className="flex items-center justify-center w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-800 transition-colors cursor-pointer"
            title="Buka Menu Kategori & Alat"
            aria-label="Buka Menu Kategori & Alat"
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onGoHome}
            title="Kembali ke Beranda Aed Studio"
            aria-label="Kembali ke Beranda Aed Studio"
            className="flex items-center text-left whitespace-nowrap shrink-0 focus:outline-none cursor-pointer hover:opacity-90 transition-opacity"
          >
            <BrandLogo size="sm" />
          </button>
        </div>

        {/* Zone 2: Slim Category Links */}
        <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-slate-600 dark:text-slate-400">
          {navItems.map((item) => {
            const isActive = activeCategory === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectCategory(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors py-1 flex items-center gap-1 cursor-pointer ${
                  isActive
                    ? 'text-sky-600 dark:text-sky-400 font-semibold'
                    : item.isAi
                    ? 'text-indigo-600 dark:text-sky-300 hover:text-indigo-700 dark:hover:text-sky-200'
                    : 'hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.isAi && <Sparkles className="w-3.5 h-3.5" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme Toggle + Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-100/80 hover:bg-slate-200/70 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors cursor-pointer"
            title={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
            aria-label={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Terang</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-700" />
                <span className="hidden sm:inline">Gelap</span>
              </>
            )}
          </button>

          <button
            onClick={onOpenQuickAi}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-400 dark:text-indigo-200" />
            <span className="hidden sm:inline">AI Inspector</span>
            <span className="sm:hidden">AI</span>
          </button>
        </div>
      </div>
    </header>
  );
};
