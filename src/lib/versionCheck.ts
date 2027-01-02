
export async function getRemoteVersion(): Promise<string | null> {
  try {
    const base = (import.meta.env.BASE_URL || './').replace(/\/$/, '')
    const res = await fetch(`${base}/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
      },
    })
    if (!res.ok) return null
    const data = (await res.json()) as { version?: string }
    return data.version ?? null
  } catch {
    return null
  }
}

export async function forceAppUpdate(): Promise<void> {
  // 1) Очищаем флаг отложенного обновления в sessionStorage
  try {
    sessionStorage.removeItem('justnotes:update-deferred')
  } catch {
    /* ignore */
  }

  // 2) Удаляем все кэши браузера и PWA
  if (typeof caches !== 'undefined') {
    try {
      const keys = await caches.keys()
      await Promise.all(keys.map((k) => caches.delete(k)))
    } catch {
      /* ignore */
    }
  }

  // 3) Обновляем и снимаем регистрацию всех Service Worker
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations()
      await Promise.all(
        registrations.map(async (reg) => {
          try {
            await reg.update()
          } catch {
            /* ignore */
          }
          try {
            await reg.unregister()
          } catch {
            /* ignore */
          }
        }),
      )
    } catch {
      /* ignore */
    }
  }

  // 4) Перезагружаем страницу с обходом кэша
  window.location.href = window.location.pathname + '?v=' + Date.now()
}

export function parseVersion(v: string): number[] | null {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-([\w.]+))?$/.exec(String(v).trim());
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function isNewer(a: string | null, b: string): boolean {
  const ra = a ? parseVersion(a) : null;
  const rb = parseVersion(b);
  if (!ra || !rb) return false;
  for (let i = 0; i < 3; i++) if (ra[i] !== rb[i]) return ra[i] > rb[i];
  return false;
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(display-mode: standalone)').matches) return true;
  if ((window.navigator as any).standalone) return true;
  return false;
}

export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.platform || navigator.userAgent || '');
}

export function isAndroid(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android/.test(navigator.platform || navigator.userAgent || '');
}

export function chromeVersionString(): string | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent || '';
  const m = ua.match(/Chrome\/(\d+)/);
  return m ? m[1] : null;
}
