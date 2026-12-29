import { useCallback, useSyncExternalStore } from 'react'

/** Режимы межстрочного интервала в редакторе заметок. */
export type LineSpacing = 'compact' | 'normal' | 'wide'

const KEY = 'justnotes:lineSpacing'

/** Ключ localStorage, в котором хранится выбранный режим. */
export const LINE_SPACING_KEY = KEY

export interface LineSpacingPreset {
  id: LineSpacing
  label: string
  /** Межстрочный интервал (высота строки в px). Кратен клетке тетрадной сетке 6px. */
  lineHeight: number
  /** Вертикальный отступ между текстовыми блоками в px. Кратен клетке сетке 6px. */
  gap: number
}

/**
 * Три предустановки. Шаг строки (line-height) и отступ между блоками —
 * всегда кратны шагу мелкой тетрадной клетки (6px), так буквы ровно ложатся
 * на горизонтальные линии сетки фона редактора.
 */
export const LINE_SPACING_PRESETS: LineSpacingPreset[] = [
  { id: 'compact', label: 'Компактный', lineHeight: 24, gap: 0 },
  { id: 'normal', label: 'Обычный', lineHeight: 30, gap: 6 },
  { id: 'wide', label: 'Широкий', lineHeight: 36, gap: 6 },
]

export const DEFAULT_LINE_SPACING: LineSpacing = 'normal'

let listeners = new Set<() => void>()

export function readLineSpacing(): LineSpacing {
  try {
    const raw = localStorage.getItem(KEY)
    if (typeof raw === 'string' && LINE_SPACING_PRESETS.some((p) => p.id === raw)) {
      return raw as LineSpacing
    }
  } catch {
    /* localStorage недоступен (приватный режим, переполнение и т.п.) */
  }
  return DEFAULT_LINE_SPACING
}

export function saveLineSpacing(v: LineSpacing): void {
  try {
    localStorage.setItem(KEY, v)
  } catch {
    /* игнорируем ошибки записи */
  }
  listeners.forEach((fn) => fn())
}

export function getLineSpacingPreset(id: LineSpacing): LineSpacingPreset {
  return LINE_SPACING_PRESETS.find((p) => p.id === id) ?? LINE_SPACING_PRESETS[0]
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

/** Возвращает [текущий режим, сеттер]. Режим синхронизируется через localStorage
 *  между редактором, настройками и вкладками приложения. */
export function useLineSpacing(): [LineSpacing, (v: LineSpacing) => void] {
  const id = useSyncExternalStore(subscribe, readLineSpacing, readLineSpacing)
  const setId = useCallback((v: LineSpacing) => {
    saveLineSpacing(v)
  }, [])
  return [id, setId]
}
