import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Navbar } from './components/Navbar';
import { PreviewNetlifyBanner } from './components/PreviewNetlifyBanner';
import { HomeDescription } from './components/HomeDescription';
import { Footer } from './components/Footer';
import type { LegalPageId } from './components/LegalPagesModal';
import { TOOLS_DATA } from './data/toolsData';
import { ToolCategory, ToolItem } from './types';

// Lazy-load drawer & modals so first paint is ultra-lightweight
const MenuDrawer = lazy(() =>
  import('./components/MenuDrawer').then((m) => ({ default: m.MenuDrawer }))
);
const ToolModal = lazy(() =>
  import('./components/ToolModal').then((m) => ({ default: m.ToolModal }))
);
const LegalPagesModal = lazy(() =>
  import('./components/LegalPagesModal').then((m) => ({ default: m.LegalPagesModal }))
);

const VALID_LEGAL_PAGES: LegalPageId[] = ['about', 'privacy', 'terms', 'contact'];

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('aed-studio-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      return 'light';
    }
  } catch {
    // Fallback to dark
  }
  return 'dark';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [activeCategory, setActiveCategory] = useState<ToolCategory>('all');
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [selectedTool, setSelectedTool] = useState<ToolItem | null>(null);
  const [modalInitialFile, setModalInitialFile] = useState<File | null>(null);
  const [activeLegalPage, setActiveLegalPage] = useState<LegalPageId | null>(null);

  // Sync theme class on <html> & localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('aed-studio-theme', theme);
      const meta = document.getElementById('theme-color-meta');
      if (meta) {
        meta.setAttribute('content', theme === 'dark' ? '#030712' : '#f8fafc');
      }
    } catch {
      // Ignore storage restrictions
    }
  }, [theme]);

  // Support deep-link URLs like ?tool=video-visualizer and ?page=privacy
  useEffect(() => {
    const syncFromLocation = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const toolParam = params.get('tool');
        const pageParam = params.get('page') as LegalPageId | null;

        if (toolParam) {
          const matched = TOOLS_DATA.find((t) => t.id === toolParam);
          if (matched) {
            setSelectedTool(matched);
          }
        }
        if (pageParam && VALID_LEGAL_PAGES.includes(pageParam)) {
          setActiveLegalPage(pageParam);
        }
      } catch {
        // Safe no-op
      }
    };

    syncFromLocation();
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const syncUrlParams = (updates: { tool?: string | null; page?: LegalPageId | null }) => {
    try {
      const url = new URL(window.location.href);
      if ('tool' in updates) {
        if (updates.tool) {
          url.searchParams.set('tool', updates.tool);
        } else {
          url.searchParams.delete('tool');
        }
      }
      if ('page' in updates) {
        if (updates.page) {
          url.searchParams.set('page', updates.page);
        } else {
          url.searchParams.delete('page');
        }
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Safe no-op
    }
  };

  const handleOpenTool = (tool: ToolItem, initialFile?: File) => {
    setActiveLegalPage(null);
    setSelectedTool(tool);
    setModalInitialFile(initialFile || null);
    syncUrlParams({ tool: tool.id, page: null });
  };

  const handleCloseTool = () => {
    setSelectedTool(null);
    setModalInitialFile(null);
    syncUrlParams({ tool: null });
  };

  const handleOpenLegalPage = (page: LegalPageId) => {
    setSelectedTool(null);
    setIsMenuOpen(false);
    setActiveLegalPage(page);
    syncUrlParams({ page, tool: null });
  };

  const handleCloseLegalPage = () => {
    setActiveLegalPage(null);
    syncUrlParams({ page: null });
  };

  const handleOpenQuickAi = () => {
    const inspectorTool = TOOLS_DATA.find((t) => t.id === 'ai-media-inspector');
    if (inspectorTool) {
      handleOpenTool(inspectorTool);
    }
  };

  const handleOpenVisualizer = () => {
    const visTool = TOOLS_DATA.find((t) => t.id === 'video-visualizer');
    if (visTool) {
      handleOpenTool(visTool);
    }
  };

  const handleOpenVideoConverter = () => {
    const convTool = TOOLS_DATA.find((t) => t.id === 'webm-to-mp4');
    if (convTool) {
      handleOpenTool(convTool);
    }
  };

  const handleOpenAudioFxStudio = () => {
    const fxTool = TOOLS_DATA.find((t) => t.id === 'audio-vocal-fx-studio');
    if (fxTool) {
      handleOpenTool(fxTool);
    }
  };

  const handleOpenImageTimemark = () => {
    const tmTool = TOOLS_DATA.find((t) => t.id === 'image-timemark');
    if (tmTool) {
      handleOpenTool(tmTool);
    }
  };

  const handleOpenPdfScanner = () => {
    const scanTool = TOOLS_DATA.find((t) => t.id === 'pdf-scanner');
    if (scanTool) {
      handleOpenTool(scanTool);
    }
  };

  const handleOpenWpsAdobeCategory = () => {
    setActiveCategory('office');
    setIsMenuOpen(true);
  };

  const handleSelectAnotherTool = (toolId: string) => {
    const tool = TOOLS_DATA.find((t) => t.id === toolId);
    if (tool) {
      setSelectedTool(tool);
      syncUrlParams({ tool: tool.id });
    }
  };

  const handleHamburgerMenuClick = () => {
    setActiveCategory('all');
    setIsMenuOpen(true);
  };

  const handleCategoryNavClick = (cat: ToolCategory) => {
    setActiveCategory(cat);
    setIsMenuOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#030712] text-slate-900 dark:text-slate-100 selection:bg-sky-500 selection:text-white">
      <Navbar
        activeCategory={activeCategory}
        onSelectCategory={handleCategoryNavClick}
        onOpenQuickAi={handleOpenQuickAi}
        onOpenMenu={handleHamburgerMenuClick}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      <PreviewNetlifyBanner />

      <main className="flex-1">
        <HomeDescription
          onOpenMenu={handleHamburgerMenuClick}
          onSelectCategory={handleCategoryNavClick}
          onOpenVisualizer={handleOpenVisualizer}
          onOpenVideoConverter={handleOpenVideoConverter}
          onOpenAudioFxStudio={handleOpenAudioFxStudio}
          onOpenImageTimemark={handleOpenImageTimemark}
          onOpenPdfScanner={handleOpenPdfScanner}
          onOpenWpsAdobeCategory={handleOpenWpsAdobeCategory}
        />
      </main>

      <Footer
        onSelectCategory={handleCategoryNavClick}
        onOpenLegalPage={handleOpenLegalPage}
      />

      <Suspense fallback={null}>
        {isMenuOpen && (
          <MenuDrawer
            isOpen={isMenuOpen}
            onClose={() => setIsMenuOpen(false)}
            onSelectTool={handleOpenTool}
            initialCategory={activeCategory === 'all' ? null : activeCategory}
            theme={theme}
            onToggleTheme={toggleTheme}
          />
        )}

        {selectedTool && (
          <ToolModal
            tool={selectedTool}
            initialFile={modalInitialFile}
            onClose={handleCloseTool}
            onSelectAnotherTool={handleSelectAnotherTool}
          />
        )}

        {activeLegalPage && (
          <LegalPagesModal
            activePage={activeLegalPage}
            onSelectPage={handleOpenLegalPage}
            onClose={handleCloseLegalPage}
          />
        )}
      </Suspense>
    </div>
  );
}
