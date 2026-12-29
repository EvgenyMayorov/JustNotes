import { dedupeNotes, type Folder, type Note } from './types'

export type Table = 'notes' | 'folders'

export interface Persisted {
  folders: Folder[]
  notes: Note[]
  /** Локально изменённые, но ещё не отправленные в облако записи. */
  dirtyFolders: string[]
  dirtyNotes: string[]
  /** Удалённые локально записи, удаление которых ещё не доехало до облака. */
  deleted: { table: Table; id: string }[]
}

const TRASH_DAYS = 30
const EMPTY: Persisted = { folders: [], notes: [], dirtyFolders: [], dirtyNotes: [], deleted: [] }

/** Мгновенная загрузка из кэша localStorage + автоочистка корзины старше 30 дней. */
export function load(key: string, cloud: boolean): Persisted {
  let data: Persisted = EMPTY
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const p = JSON.parse(raw) as Partial<Persisted>
      data = {
        folders: Array.isArray(p.folders) ? p.folders : [],
        notes: Array.isArray(p.notes) ? p.notes : [],
        dirtyFolders: Array.isArray(p.dirtyFolders) ? p.dirtyFolders : [],
        dirtyNotes: Array.isArray(p.dirtyNotes) ? p.dirtyNotes : [],
        deleted: Array.isArray(p.deleted) ? p.deleted : [],
      }
    }
  } catch {
    /* повреждённый кэш — начинаем с пустого */
  }
  const limit = Date.now() - TRASH_DAYS * 86_400_000
  const expired = data.notes.filter((n) => n.isDeleted && new Date(n.updatedAt).getTime() < limit)
  if (expired.length > 0) {
    const ids = new Set(expired.map((n) => n.id))
    data = {
      ...data,
      notes: data.notes.filter((n) => !ids.has(n.id)),
      dirtyNotes: data.dirtyNotes.filter((id) => !ids.has(id)),
      deleted: cloud ? [...data.deleted, ...expired.map((n) => ({ table: 'notes' as const, id: n.id }))] : data.deleted,
    }
  }
  // Дедупликация по id при загрузке: оставляем версию с более свежим updatedAt
  return { ...data, notes: dedupeNotes(data.notes) }
}

export function persist(key: string, data: Persisted) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    /* переполнение хранилища или приватный режим */
  }
}
