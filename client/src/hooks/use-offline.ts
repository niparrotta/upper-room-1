import { useState, useEffect, useCallback, useRef } from 'react';

export interface CacheStatus {
  itemCount: number;
  totalSize: number;
  urls: string[];
}

export interface DownloadProgress {
  url: string;
  status: 'pending' | 'downloading' | 'complete' | 'error';
  progress?: number;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

let isReloading = false;

async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) {
    return null;
  }

  try {
    // Add version parameter to force browser to treat as new file (bypasses all caching)
    const registration = await navigator.serviceWorker.register('/sw.js?v=13', {
      updateViaCache: 'none'
    });
    
    registration.addEventListener('updatefound', () => {
      const newWorker = registration.installing;
      if (newWorker) {
        console.log('[SW] New service worker found, installing...');
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            console.log('[SW] New version installed, activating immediately');
            newWorker.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      }
    });

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (isReloading) return;
      isReloading = true;
      console.log('[SW] Controller changed, checking audio state before reload...');

      const doReload = () => {
        console.log('[SW] Reloading for new version.');
        window.location.reload();
      };

      if ((window as any).__upperRoomIsPlaying) {
        console.log('[SW] Audio is active — deferring reload until page hide.');
        sessionStorage.setItem('pendingSwReload', '1');
        const onHide = () => {
          window.removeEventListener('pagehide', onHide);
          sessionStorage.removeItem('pendingSwReload');
          doReload();
        };
        window.addEventListener('pagehide', onHide);
      } else {
        doReload();
      }
    });

    await registration.update();
    
    return registration;
  } catch (error) {
    console.error('[Offline] Service worker registration failed:', error);
    return null;
  }
}

async function getActiveServiceWorker(): Promise<ServiceWorker | null> {
  if (!('serviceWorker' in navigator)) {
    return null;
  }

  if (navigator.serviceWorker.controller) {
    return navigator.serviceWorker.controller;
  }

  await navigator.serviceWorker.ready;
  return navigator.serviceWorker.controller;
}

export function useOffline() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [cacheStatus, setCacheStatus] = useState<CacheStatus | null>(null);
  const [isServiceWorkerReady, setIsServiceWorkerReady] = useState(false);
  const swRef = useRef<ServiceWorker | null>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    registerServiceWorker().then((registration) => {
      if (registration?.active) {
        swRef.current = registration.active;
        setIsServiceWorkerReady(true);
      }
    });

    getActiveServiceWorker().then((sw) => {
      if (sw) {
        swRef.current = sw;
        setIsServiceWorkerReady(true);
      }
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const getController = useCallback((): ServiceWorker | null => {
    return swRef.current || navigator.serviceWorker.controller;
  }, []);

  const refreshCacheStatus = useCallback(async () => {
    const controller = getController();
    if (!controller) return null;

    return new Promise<CacheStatus>((resolve, reject) => {
      const channel = new MessageChannel();
      const timeout = setTimeout(() => {
        reject(new Error('Timeout'));
      }, 5000);

      channel.port1.onmessage = (event) => {
        clearTimeout(timeout);
        const status = event.data as CacheStatus;
        setCacheStatus(status);
        resolve(status);
      };

      controller.postMessage({ type: 'GET_CACHE_STATUS' }, [channel.port2]);
    }).catch(() => null);
  }, [getController]);

  const cacheMedia = useCallback(async (url: string, id?: string): Promise<boolean> => {
    const controller = getController();
    if (!controller) return false;

    return new Promise((resolve) => {
      const channel = new MessageChannel();
      const timeout = setTimeout(() => {
        resolve(false);
      }, 60000);

      channel.port1.onmessage = (event) => {
        clearTimeout(timeout);
        resolve(event.data?.success || false);
        refreshCacheStatus();
      };

      controller.postMessage({ type: 'CACHE_MEDIA', url, id }, [channel.port2]);
    });
  }, [getController, refreshCacheStatus]);

  const deleteMedia = useCallback(async (url: string): Promise<boolean> => {
    const controller = getController();
    if (!controller) return false;

    return new Promise((resolve) => {
      const channel = new MessageChannel();
      const timeout = setTimeout(() => {
        resolve(false);
      }, 5000);

      channel.port1.onmessage = (event) => {
        clearTimeout(timeout);
        resolve(event.data?.success || false);
        refreshCacheStatus();
      };

      controller.postMessage({ type: 'DELETE_MEDIA', url }, [channel.port2]);
    });
  }, [getController, refreshCacheStatus]);

  const isMediaCached = useCallback((url: string): boolean => {
    if (!cacheStatus?.urls) return false;
    return cacheStatus.urls.some(cachedUrl => 
      cachedUrl === url || cachedUrl.includes(url) || url.includes(cachedUrl)
    );
  }, [cacheStatus]);

  useEffect(() => {
    if (isServiceWorkerReady) {
      refreshCacheStatus();
    }
  }, [isServiceWorkerReady, refreshCacheStatus]);

  return {
    isOnline,
    isServiceWorkerReady,
    cacheStatus,
    formattedCacheSize: cacheStatus ? formatBytes(cacheStatus.totalSize) : '0 B',
    cacheMedia,
    deleteMedia,
    isMediaCached,
    refreshCacheStatus,
  };
}

export function useMediaDownload(url: string | undefined) {
  const { cacheMedia, deleteMedia, isMediaCached, isServiceWorkerReady, refreshCacheStatus } = useOffline();
  const [status, setStatus] = useState<'idle' | 'downloading' | 'cached' | 'error'>('idle');

  useEffect(() => {
    if (url && isServiceWorkerReady) {
      refreshCacheStatus().then(() => {
        if (isMediaCached(url)) {
          setStatus('cached');
        }
      });
    }
  }, [url, isServiceWorkerReady, isMediaCached, refreshCacheStatus]);

  const download = useCallback(async () => {
    if (!url) return false;
    setStatus('downloading');
    const success = await cacheMedia(url);
    setStatus(success ? 'cached' : 'error');
    return success;
  }, [url, cacheMedia]);

  const remove = useCallback(async () => {
    if (!url) return false;
    const success = await deleteMedia(url);
    if (success) setStatus('idle');
    return success;
  }, [url, deleteMedia]);

  return {
    status,
    isCached: status === 'cached',
    isDownloading: status === 'downloading',
    download,
    remove,
  };
}
