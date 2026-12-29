import { useState, useEffect } from 'react'

/** Режим сортировки заметок в списке папки. */
export type SortMode = 'updated' | 'created' | 'title'

const SORT_STORAGE_KEY = 'justnotes:sortMode'

export const SORT_OPTIONS: Array<{ mode: SortMode; label: string }> = [
  { mode: 'updated', label: 'По дате изменения' },
  { mode: 'created', label: 'По дате создания' },
  { mode: 'title', label: 'По названию' },
]

export function readSortMode(): SortMode {
  try {
    const raw = localStorage.getItem(SORT_STORAGE_KEY)
    if (raw === 'updated' || raw === 'created' || raw === 'title') return raw
  } catch {
    /* ignore */
  }
  return 'updated'
}

export function writeSortMode(mode: SortMode): void {
  try {
    localStorage.setItem(SORT_STORAGE_KEY, mode)
  } catch {
    /* ignore */
  }
}

export function useSortMode(): [SortMode, (mode: SortMode) => void] {
  const [mode, setMode] = useState<SortMode>(readSortMode)
  useEffect(() => { writeSortMode(mode) }, [mode])
  return [mode, setMode]
}
