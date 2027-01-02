export interface Folder {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  /** Мягкое удаление: папка в Корзине. Если заполнено — папка не показывается в общем списке. */
  deletedAt?: string | null
}

export interface Note {
  id: string
  folderId: string | null
  title: string
  /** Тело заметки без первой строки (заголовка). Чек-листы: «- [ ] текст» / «- [x] текст». */
  content: string
  isPinned: boolean
  isDeleted: boolean
  createdAt: string
  updatedAt: string
}

/** Дедупликация массива заметок по id, оставляя версию с более свежим updatedAt. */
export function dedupeNotes(notes: Note[]): Note[] {
  const map = new Map<string, Note>()
  for (const n of notes) {
    const cur = map.get(n.id)
    if (!cur || n.updatedAt > cur.updatedAt) map.set(n.id, n)
  }
  return Array.from(map.values())
}

/** Системные разделы или id пользовательской папки. */
export type FolderRef = 'all' | 'trash' | (string & {})

export type Screen =
  | { type: 'folders' }
  | { type: 'list'; folder: FolderRef }
  | { type: 'note'; id: string }
  | { type: 'settings' }
