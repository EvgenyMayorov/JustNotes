import { useCallback, useSyncExternalStore } from 'react'

/** Межстрочный отступ в редакторе заметок: значение в миллиметрах (1–10). */
export const LINE_SPACING_MIN_MM = 1
export const LINE_SPACING_MAX_MM = 10
export const DEFAULT_LINE_SPACING_MM = 2

const KEY = 'justnotes:lineSpacingMm'
/** Старый ключ (v1.0.17), хранил пресеты 'compact' | 'normal' | 'wide'. */
const LEGACY_KEY = 'justnotes:lineSpacing'
const LEGACY_MAP: Record<string, number> = { compact: 1, normal: 2, wide: 4 }

/** Ключ localStorage, в котором хранится выбранный отступ (в мм). */
export const LINE_SPACING_KEY = KEY

let listeners = new Set<() => void>()

function clampMm(v: number): number {
  if (!Number.isFinite(v)) return DEFAULT_LINE_SPACING_MM
  return Math.min(LINE_SPACING_MAX_MM, Math.max(LINE_SPACING_MIN_MM, Math.round(v)))
}

export function readLineSpacing(): number {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw !== null) {
      const n = Number(raw)
      if (Number.isFinite(n)) return clampMm(n)
    }
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy && legacy in LEGACY_MAP) return clampMm(LEGACY_MAP[legacy])
  } catch {
    /* localStorage недоступен (приватный режим, переполнение и т.п.) */
  }
  return DEFAULT_LINE_SPACING_MM
}

export function saveLineSpacing(v: number): void {
  const n = clampMm(v)
  try {
    localStorage.setItem(KEY, String(n))
  } catch {
    /* игнорируем ошибки записи */
  }
  listeners.forEach((fn) => fn())
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

/** Возвращает [текущий отступ в мм, сеттер]. Значение синхронизируется через
 *  localStorage между редактором и вкладками приложения. */
export function useLineSpacing(): [number, (v: number) => void] {
  const mm = useSyncExternalStore(subscribe, readLineSpacing, readLineSpacing)
  const setMm = useCallback((v: number) => {
    saveLineSpacing(v)
  }, [])
  return [mm, setMm]
}

