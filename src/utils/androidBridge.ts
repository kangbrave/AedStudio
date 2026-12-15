export interface SaveStatusDetail {
  state: 'saving' | 'saved' | 'error';
  filename: string;
  locationLabel?: string;
  uri?: string;
  errorMessage?: string;
}

interface CapacitorFilesystemPlugin {
  requestPermissions?: () => Promise<{ publicStorage?: string }>;
  writeFile: (options: {
    path: string;
    data: string;
    directory: string;
    recursive?: boolean;
  }) => Promise<{ uri: string }>;
}

interface CapacitorSharePlugin {
  share: (options: {
    title?: string;
    text?: string;
    url?: string;
    dialogTitle?: string;
  }) => Promise<unknown>;
}

interface CapacitorAppPlugin {
  addListener: (
    eventName: 'backButton',
    listenerFunc: (data: { canGoBack: boolean }) => void
  ) => Promise<{ remove: () => Promise<void> }> | { remove: () => void };
  exitApp: () => Promise<void> | void;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    Filesystem?: CapacitorFilesystemPlugin;
    Share?: CapacitorSharePlugin;
    App?: CapacitorAppPlugin;
  };
}

function getCapacitor(): CapacitorGlobal | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
}

export function isNativeAndroid(): boolean {
  const cap = getCapacitor();
  if (!cap) return false;
  if (typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
    return typeof cap.getPlatform === 'function' ? cap.getPlatform() === 'android' : true;
  }
  return false;
}

export function sanitizeFilename(name: string): string {
  const cleaned = (name || 'aed_studio_output')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'aed_studio_output';
}

function appendUniqueSuffix(filename: string): string {
  const dotIdx = filename.lastIndexOf('.');
  const stamp = new Date()
    .toISOString()
    .replace(/[-:T.Z]/g, '')
    .slice(8, 14);
  if (dotIdx > 0 && dotIdx < filename.length - 1) {
    return `${filename.slice(0, dotIdx)}_${stamp}${filename.slice(dotIdx)}`;
  }
  return `${filename}_${stamp}`;
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Gagal membaca berkas untuk disimpan.'));
    reader.readAsDataURL(blob);
  });
}

function dispatchSaveStatus(detail: SaveStatusDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<SaveStatusDetail>('aed:save-status', { detail }));
}

export async function shareSavedFile(uri: string, filename: string): Promise<void> {
  const cap = getCapacitor();
  const sharePlugin = cap?.Plugins?.Share;
  if (!sharePlugin || !uri) return;
  await sharePlugin.share({
    title: filename,
    text: `Hasil produksi ${filename} dari Aed Studio Creative`,
    url: uri,
    dialogTitle: 'Simpan atau Bagikan File',
  });
}

export async function saveUrlOnAndroid(href: string, rawFilename: string): Promise<void> {
  const cap = getCapacitor();
  const fsPlugin = cap?.Plugins?.Filesystem;
  const sharePlugin = cap?.Plugins?.Share;
  const safeName = sanitizeFilename(rawFilename);

  dispatchSaveStatus({ state: 'saving', filename: safeName });

  try {
    const response = await fetch(href);
    const blob = await response.blob();
    const base64Data = await blobToBase64(blob);

    if (!fsPlugin) {
      throw new Error('Plugin penyimpanan perangkat belum siap.');
    }

    try {
      await fsPlugin.requestPermissions?.();
    } catch {
      // Scoped storage on Android 10+ allows writing to Documents without legacy permission
    }

    let finalName = safeName;
    let savedUri = '';
    let locationLabel = `Dokumen/AedStudio/${finalName}`;

    try {
      const res = await fsPlugin.writeFile({
        path: `AedStudio/${finalName}`,
        data: base64Data,
        directory: 'DOCUMENTS',
        recursive: true,
      });
      savedUri = res.uri;
    } catch {
      try {
        finalName = appendUniqueSuffix(safeName);
        locationLabel = `Dokumen/AedStudio/${finalName}`;
        const resRetry = await fsPlugin.writeFile({
          path: `AedStudio/${finalName}`,
          data: base64Data,
          directory: 'DOCUMENTS',
          recursive: true,
        });
        savedUri = resRetry.uri;
      } catch {
        try {
          locationLabel = `Penyimpanan Aplikasi/AedStudio/${safeName}`;
          const resExt = await fsPlugin.writeFile({
            path: `AedStudio/${safeName}`,
            data: base64Data,
            directory: 'EXTERNAL',
            recursive: true,
          });
          savedUri = resExt.uri;
        } catch {
          locationLabel = `Cache Sementara (${safeName})`;
          const resCache = await fsPlugin.writeFile({
            path: safeName,
            data: base64Data,
            directory: 'CACHE',
            recursive: true,
          });
          savedUri = resCache.uri;
          if (sharePlugin && savedUri) {
            await sharePlugin.share({
              title: safeName,
              url: savedUri,
              dialogTitle: 'Pilih Lokasi Simpan / Bagikan File',
            });
          }
        }
      }
    }

    dispatchSaveStatus({
      state: 'saved',
      filename: finalName,
      locationLabel,
      uri: savedUri,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menyimpan berkas di perangkat.';
    dispatchSaveStatus({
      state: 'error',
      filename: safeName,
      errorMessage: msg,
    });
  }
}

export function setupAndroidDownloadInterceptor(): () => void {
  if (typeof document === 'undefined' || !isNativeAndroid()) {
    return () => {};
  }

  const handleAnchorClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    const anchor = target?.closest?.('a[download]') as HTMLAnchorElement | null;
    if (!anchor) return;

    const href = anchor.getAttribute('href') || '';
    if (!href || (!href.startsWith('blob:') && !href.startsWith('data:'))) return;

    event.preventDefault();
    event.stopPropagation();

    const filename = anchor.getAttribute('download') || anchor.download || 'aed_studio_output';
    void saveUrlOnAndroid(href, filename);
  };

  document.addEventListener('click', handleAnchorClick, true);
  return () => {
    document.removeEventListener('click', handleAnchorClick, true);
  };
}

export function registerAndroidBackButton(onBack: () => void): () => void {
  const cap = getCapacitor();
  const appPlugin = cap?.Plugins?.App;
  if (!appPlugin?.addListener) return () => {};

  let handle: { remove: () => Promise<void> | void } | null = null;
  let cancelled = false;

  const res = appPlugin.addListener('backButton', () => {
    onBack();
  });

  if (res && typeof (res as Promise<{ remove: () => Promise<void> }>).then === 'function') {
    (res as Promise<{ remove: () => Promise<void> }>)
      .then((h) => {
        if (cancelled) {
          void h.remove();
        } else {
          handle = h;
        }
      })
      .catch(() => {});
  } else {
    handle = res as { remove: () => void };
  }

  return () => {
    cancelled = true;
    if (handle?.remove) {
      try {
        void handle.remove();
      } catch {
        // Ignore cleanup errors
      }
    }
  };
}

export function exitAndroidApp(): void {
  const cap = getCapacitor();
  try {
    void cap?.Plugins?.App?.exitApp?.();
  } catch {
    // Safe fallback
  }
}
