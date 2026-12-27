export interface Folder {
  id: string
  name: string
  createdAt: string
  updatedAt: string
}

export interface Note {
  id: string
  folderId: string | null
  title: string
  /** Тело заметки без первой строки (заголовка). Чек-листы: «- [ ] текст» / «- [x] текст». */
  content: string
  pinned: boolean
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

/** Системные разделы или id пользовательской папки. */
export type FolderRef = 'all' | 'trash' | (string & {})

export type Screen =
  | { type: 'folders' }
  | { type: 'list'; folder: FolderRef }
  | { type: 'note'; id: string }
  | { type: 'settings' }
