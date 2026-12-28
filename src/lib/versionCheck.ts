
export async function getRemoteVersion(): Promise<string | null> {
  try {
    const res = await fetch('./version.json?t=' + Date.now(), { cache: 'no-cache' });
    if (!res.ok) return null;
    const data = (await res.json()) as { version?: string };
    return data.version ?? null;
  } catch {
    return null;
  }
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
