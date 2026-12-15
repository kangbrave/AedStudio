export interface SaveStatusDetail {
  state: 'saving' | 'saved' | 'error';
  filename: string;
  locationLabel?: string;
  uri?: string;
  mimeType?: string;
  errorMessage?: string;
}

interface AedSaverPlugin {
  saveFile: (options: {
    filename: string;
    data: string;
    mimeType?: string;
  }) => Promise<{ uri: string; locationLabel: string; filename?: string }>;
  shareUri?: (options: {
    uri: string;
    filename?: string;
    mimeType?: string;
  }) => Promise<void>;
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
  nativePromise?: <T = unknown>(
    pluginName: string,
    methodName: string,
    options?: Record<string, unknown>
  ) => Promise<T>;
  Plugins?: {
    AedSaver?: AedSaverPlugin;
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

export async function shareSavedFile(
  uri: string,
  filename: string,
  mimeType?: string
): Promise<void> {
  const cap = getCapacitor();
  if (!uri) return;

  const saverPlugin = cap?.Plugins?.AedSaver;
  if (saverPlugin?.shareUri) {
    try {
      await saverPlugin.shareUri({ uri, filename, mimeType: mimeType || '' });
      return;
    } catch {
      // Fallback to Share plugin or nativePromise
    }
  } else if (cap?.nativePromise) {
    try {
      await cap.nativePromise('AedSaver', 'shareUri', {
        uri,
        filename,
        mimeType: mimeType || '',
      });
      return;
    } catch {
      // Fallback to Share plugin
    }
  }

  const sharePlugin = cap?.Plugins?.Share;
  if (sharePlugin) {
    await sharePlugin.share({
      title: filename,
      text: `Hasil produksi ${filename} dari AED STUDIO CREATIVE`,
      url: uri,
      dialogTitle: 'Simpan atau Bagikan File',
    });
  }
}

async function writeViaFilesystem(
  fsPlugin: CapacitorFilesystemPlugin | undefined,
  cap: CapacitorGlobal | undefined,
  options: { path: string; data: string; directory: string; recursive: boolean }
): Promise<{ uri: string }> {
  if (fsPlugin?.writeFile) {
    return fsPlugin.writeFile(options);
  }
  if (cap?.nativePromise) {
    return cap.nativePromise<{ uri: string }>('Filesystem', 'writeFile', options);
  }
  throw new Error('Plugin penyimpanan perangkat belum siap.');
}

export async function saveUrlOnAndroid(href: string, rawFilename: string): Promise<void> {
  const cap = getCapacitor();
  const saverPlugin = cap?.Plugins?.AedSaver;
  const fsPlugin = cap?.Plugins?.Filesystem;
  const sharePlugin = cap?.Plugins?.Share;
  const safeName = sanitizeFilename(rawFilename);

  dispatchSaveStatus({ state: 'saving', filename: safeName });

  try {
    const response = await fetch(href);
    const blob = await response.blob();
    const mimeType = blob.type || '';
    const base64Data = await blobToBase64(blob);

    // 1. Primary path: Native AedSaver (Android MediaStore -> Pictures/Movies/Music/Download/AedStudio)
    const callNativeSaver = async () => {
      if (saverPlugin?.saveFile) {
        return saverPlugin.saveFile({ filename: safeName, data: base64Data, mimeType });
      }
      if (cap?.nativePromise) {
        return cap.nativePromise<{ uri: string; locationLabel: string; filename?: string }>(
          'AedSaver',
          'saveFile',
          { filename: safeName, data: base64Data, mimeType }
        );
      }
      return null;
    };

    try {
      const nativeRes = await callNativeSaver();
      if (nativeRes?.uri) {
        dispatchSaveStatus({
          state: 'saved',
          filename: nativeRes.filename || safeName,
          locationLabel: nativeRes.locationLabel || `Download/AedStudio/${safeName}`,
          uri: nativeRes.uri,
          mimeType,
        });
        return;
      }
    } catch {
      // Fall through to Capacitor Filesystem fallback
    }

    // 2. Fallback path: Capacitor Filesystem plugin
    if (!fsPlugin && !cap?.nativePromise) {
      throw new Error('Plugin penyimpanan perangkat belum siap.');
    }

    try {
      await fsPlugin?.requestPermissions?.();
    } catch {
      // Android 10+ scoped storage does not require legacy external write permission
    }

    let finalName = safeName;
    let savedUri = '';
    let locationLabel = `Dokumen/AedStudio/${finalName}`;

    try {
      const res = await writeViaFilesystem(fsPlugin, cap, {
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
        const resRetry = await writeViaFilesystem(fsPlugin, cap, {
          path: `AedStudio/${finalName}`,
          data: base64Data,
          directory: 'DOCUMENTS',
          recursive: true,
        });
        savedUri = resRetry.uri;
      } catch {
        try {
          locationLabel = `Penyimpanan Aplikasi/AedStudio/${safeName}`;
          const resExt = await writeViaFilesystem(fsPlugin, cap, {
            path: `AedStudio/${safeName}`,
            data: base64Data,
            directory: 'EXTERNAL',
            recursive: true,
          });
          savedUri = resExt.uri;
        } catch {
          locationLabel = `Cache Sementara (${safeName})`;
          const resCache = await writeViaFilesystem(fsPlugin, cap, {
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
      mimeType,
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
    if (cap?.Plugins?.App?.exitApp) {
      void cap.Plugins.App.exitApp();
      return;
    }
    void cap?.nativePromise?.('App', 'exitApp');
  } catch {
    // Safe fallback
  }
}
