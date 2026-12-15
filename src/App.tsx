import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { RefreshCw, CheckCircle2, AlertCircle, Share2, X, LogOut } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { PreviewNetlifyBanner } from './components/PreviewNetlifyBanner';
import { HomeDescription } from './components/HomeDescription';
import { Footer } from './components/Footer';
import type { LegalPageId } from './components/LegalPagesModal';
import { TOOLS_DATA } from './data/toolsData';
import { ToolCategory, ToolItem } from './types';
import {
  setupAndroidDownloadInterceptor,
  registerAndroidBackButton,
  exitAndroidApp,
  shareSavedFile,
  isNativeAndroid,
  type SaveStatusDetail,
} from './utils/androidBridge';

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
const PULL_THRESHOLD = 62;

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

  // Android APK Save Toast & Exit Confirmation Dialog
  const [saveToast, setSaveToast] = useState<SaveStatusDetail | null>(null);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);

  // Pull-to-Refresh state
  const [pullDistance, setPullDistance] = useState<number>(0);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const pullStartYRef = useRef<number | null>(null);
  const pullDistanceRef = useRef<number>(0);

  // Latest modal/drawer state ref for hardware back button handler
  const uiStateRef = useRef({
    showExitConfirm: false,
    activeLegalPage: null as LegalPageId | null,
    selectedTool: null as ToolItem | null,
    isMenuOpen: false,
  });
  uiStateRef.current = {
    showExitConfirm,
    activeLegalPage,
    selectedTool,
    isMenuOpen,
  };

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

  // Setup Capacitor Android download interceptor & native save notifications
  useEffect(() => {
    const cleanupInterceptor = setupAndroidDownloadInterceptor();
    let hideTimer: ReturnType<typeof setTimeout> | null = null;

    const handleSaveStatus = (event: Event) => {
      const detail = (event as CustomEvent<SaveStatusDetail>).detail;
      if (!detail) return;
      setSaveToast(detail);
      if (hideTimer) clearTimeout(hideTimer);
      if (detail.state === 'saved' || detail.state === 'error') {
        hideTimer = setTimeout(() => {
          setSaveToast(null);
        }, 7000);
      }
    };

    window.addEventListener('aed:save-status', handleSaveStatus);
    return () => {
      cleanupInterceptor();
      window.removeEventListener('aed:save-status', handleSaveStatus);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, []);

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

  const handleGoHome = () => {
    setSelectedTool(null);
    setModalInitialFile(null);
    setActiveLegalPage(null);
    setIsMenuOpen(false);
    setActiveCategory('all');
    setShowExitConfirm(false);
    syncUrlParams({ tool: null, page: null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  // Android hardware Back button handling with Exit Confirmation Dialog
  useEffect(() => {
    const cleanupBack = registerAndroidBackButton(() => {
      const st = uiStateRef.current;
      if (st.showExitConfirm) {
        setShowExitConfirm(false);
        return;
      }
      if (st.activeLegalPage) {
        handleCloseLegalPage();
        return;
      }
      if (st.selectedTool) {
        handleCloseTool();
        return;
      }
      if (st.isMenuOpen) {
        setIsMenuOpen(false);
        return;
      }
      setShowExitConfirm(true);
    });

    return () => {
      cleanupBack();
    };
  }, []);

  // Lightweight Pull-to-Refresh gesture when on homepage & scrolled to top
  useEffect(() => {
    const isInteractiveOverlayOpen = () => {
      const st = uiStateRef.current;
      return Boolean(st.selectedTool || st.isMenuOpen || st.activeLegalPage || st.showExitConfirm);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (isInteractiveOverlayOpen() || isRefreshing) return;
      if (e.touches.length !== 1 || window.scrollY > 2) {
        pullStartYRef.current = null;
        return;
      }
      pullStartYRef.current = e.touches[0].clientY;
      pullDistanceRef.current = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (pullStartYRef.current === null || isInteractiveOverlayOpen() || isRefreshing) return;
      if (window.scrollY > 2) {
        pullStartYRef.current = null;
        if (pullDistanceRef.current !== 0) {
          pullDistanceRef.current = 0;
          setPullDistance(0);
        }
        return;
      }
      const deltaY = e.touches[0].clientY - pullStartYRef.current;
      if (deltaY > 12) {
        const damped = Math.min(92, Math.round((deltaY - 12) * 0.45));
        pullDistanceRef.current = damped;
        setPullDistance(damped);
      } else if (pullDistanceRef.current !== 0) {
        pullDistanceRef.current = 0;
        setPullDistance(0);
      }
    };

    const onTouchEnd = () => {
      if (pullStartYRef.current === null) return;
      const reached = pullDistanceRef.current >= PULL_THRESHOLD;
      pullStartYRef.current = null;
      pullDistanceRef.current = 0;

      if (reached) {
        setPullDistance(PULL_THRESHOLD);
        setIsRefreshing(true);
        setTimeout(() => {
          window.location.reload();
        }, 240);
      } else {
        setPullDistance(0);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [isRefreshing]);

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
        onGoHome={handleGoHome}
        onOpenQuickAi={handleOpenQuickAi}
        onOpenMenu={handleHamburgerMenuClick}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {/* Pull-to-Refresh Floating Indicator */}
      {(pullDistance > 8 || isRefreshing) && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-50 pointer-events-none transition-transform duration-100"
          style={{ top: `${Math.min(84, 56 + pullDistance * 0.45)}px` }}
        >
          <div className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#0b152b] border border-slate-200 dark:border-sky-500/30 shadow-lg flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
            <RefreshCw
              className={`w-3.5 h-3.5 text-sky-600 dark:text-sky-400 ${
                isRefreshing ? 'animate-spin' : ''
              }`}
              style={
                !isRefreshing
                  ? { transform: `rotate(${Math.min(360, pullDistance * 4)}deg)` }
                  : undefined
              }
            />
            <span>
              {isRefreshing
                ? 'Menyegarkan halaman...'
                : pullDistance >= PULL_THRESHOLD
                ? 'Lepaskan untuk menyegarkan'
                : 'Tarik untuk menyegarkan'}
            </span>
          </div>
        </div>
      )}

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
            onGoHome={handleGoHome}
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

      {/* Native Android File Save Toast */}
      {saveToast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-2rem)] max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0b152b] shadow-2xl p-3.5 flex items-center gap-3">
          {saveToast.state === 'saving' && (
            <RefreshCw className="w-4 h-4 text-sky-500 animate-spin shrink-0" />
          )}
          {saveToast.state === 'saved' && (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          )}
          {saveToast.state === 'error' && (
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
          )}
          <div className="flex-1 min-w-0 text-xs">
            <p className="font-semibold text-slate-900 dark:text-white truncate">
              {saveToast.state === 'saving'
                ? `Menyimpan ${saveToast.filename}...`
                : saveToast.state === 'saved'
                ? 'File Berhasil Disimpan'
                : 'Gagal Menyimpan File'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {saveToast.state === 'saved'
                ? saveToast.locationLabel
                : saveToast.state === 'error'
                ? saveToast.errorMessage
                : 'Memindahkan hasil ke penyimpanan perangkat...'}
            </p>
          </div>
          {saveToast.state === 'saved' && saveToast.uri && (
            <button
              type="button"
              onClick={() => void shareSavedFile(saveToast.uri!, saveToast.filename, saveToast.mimeType)}
              className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Share2 className="w-3 h-3" />
              <span>Buka/Bagikan</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSaveToast(null)}
            aria-label="Tutup notifikasi penyimpanan"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Exit App Confirmation Dialog (Android Back Button) */}
      {showExitConfirm && (
        <div
          className="fixed inset-0 z-[80] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-dialog-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080f1e] p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3
                  id="exit-dialog-title"
                  className="text-sm sm:text-base font-bold text-slate-900 dark:text-white"
                >
                  Keluar dari Aed Studio?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Apakah Anda yakin ingin keluar dari aplikasi AED Studio Creative sekarang?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExitConfirm(false);
                  if (isNativeAndroid()) {
                    exitAndroidApp();
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
