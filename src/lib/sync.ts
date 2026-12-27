import type { SupabaseClient } from '@supabase/supabase-js'
import type { Persisted } from './persist'
import type { Folder, Note } from './types'

interface FolderRow {
  id: string
  name: string
  created_at: string
  updated_at: string
}

interface NoteRow {
  id: string
  folder_id: string | null
  title: string
  content: string
  pinned: boolean
  deleted_at: string | null
  created_at: string
  updated_at: string
}

const iso = (s: string) => new Date(s).toISOString()

const toFolder = (r: FolderRow): Folder => ({
  id: r.id,
  name: r.name,
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at),
})

const toNote = (r: NoteRow): Note => ({
  id: r.id,
  folderId: r.folder_id,
  title: r.title ?? '',
  content: r.content ?? '',
  pinned: !!r.pinned,
  deletedAt: r.deleted_at ? iso(r.deleted_at) : null,
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at),
})

/** Слияние по принципу last-write-wins (по updatedAt) с учётом локальных несинхронизированных правок. */
function mergeList<T extends { id: string; updatedAt: string }>(
  local: T[],
  remote: T[],
  dirty: string[],
  deleted: Set<string>,
): { items: T[]; dirty: string[] } {
  const dirtySet = new Set(dirty)
  const remoteMap = new Map(remote.map((r) => [r.id, r]))
  const items: T[] = []
  const nextDirty: string[] = []
  const seen = new Set<string>()

  for (const l of local) {
    const r = remoteMap.get(l.id)
    if (!r) {
      // Нет на сервере: если изменена локально — отправим, иначе удалена на другом устройстве
      if (dirtySet.has(l.id)) {
        items.push(l)
        nextDirty.push(l.id)
      }
      continue
    }
    seen.add(l.id)
    if (dirtySet.has(l.id) && l.updatedAt >= r.updatedAt) {
      items.push(l)
      nextDirty.push(l.id)
    } else {
      items.push(r.updatedAt > l.updatedAt ? r : l)
    }
  }
  for (const r of remote) {
    if (!seen.has(r.id) && !deleted.has(r.id)) items.push(r)
  }
  return { items, dirty: nextDirty }
}

function mergeRemote(cur: Persisted, rf: Folder[], rn: Note[]): Persisted {
  const delFolders = new Set(cur.deleted.filter((d) => d.table === 'folders').map((d) => d.id))
  const delNotes = new Set(cur.deleted.filter((d) => d.table === 'notes').map((d) => d.id))
  const f = mergeList(cur.folders, rf, cur.dirtyFolders, delFolders)
  const n = mergeList(cur.notes, rn, cur.dirtyNotes, delNotes)
  const folderIds = new Set(f.items.map((x) => x.id))
  const notes = n.items.map((x) => (x.folderId !== null && !folderIds.has(x.folderId) ? { ...x, folderId: null } : x))
  return { ...cur, folders: f.items, notes, dirtyFolders: f.dirty, dirtyNotes: n.dirty }
}

/** Полный цикл: удаления -> загрузка и слияние -> отправка локальных изменений. */
export async function runSync(
  client: SupabaseClient,
  userId: string,
  read: () => Persisted,
  write: (fn: (d: Persisted) => Persisted) => void,
) {
  for (const d of read().deleted) {
    const { error } = await client.from(d.table).delete().eq('id', d.id)
    if (error) throw error
    write((cur) => ({ ...cur, deleted: cur.deleted.filter((x) => !(x.table === d.table && x.id === d.id)) }))
  }

  const [fr, nr] = await Promise.all([client.from('folders').select('*'), client.from('notes').select('*')])
  if (fr.error) throw fr.error
  if (nr.error) throw nr.error
  const remoteFolders = ((fr.data ?? []) as FolderRow[]).map(toFolder)
  const remoteNotes = ((nr.data ?? []) as NoteRow[]).map(toNote)
  write((cur) => mergeRemote(cur, remoteFolders, remoteNotes))

  // Папки отправляем раньше заметок из-за внешнего ключа
  const snap = read()
  const dirtyF = snap.folders.filter((f) => snap.dirtyFolders.includes(f.id))
  const dirtyN = snap.notes.filter((n) => snap.dirtyNotes.includes(n.id))

  if (dirtyF.length > 0) {
    const { error } = await client.from('folders').upsert(
      dirtyF.map((f) => ({
        id: f.id,
        user_id: userId,
        name: f.name,
        created_at: f.createdAt,
        updated_at: f.updatedAt,
      })),
    )
    if (error) throw error
  }
  if (dirtyN.length > 0) {
    const { error } = await client.from('notes').upsert(
      dirtyN.map((n) => ({
        id: n.id,
        user_id: userId,
        folder_id: n.folderId,
        title: n.title,
        content: n.content,
        pinned: n.pinned,
        deleted_at: n.deletedAt,
        created_at: n.createdAt,
        updated_at: n.updatedAt,
      })),
    )
    if (error) throw error
  }

  // Снимаем «грязный» флаг; если запись изменилась во время отправки — флаг остаётся
  write((cur) => ({
    ...cur,
    dirtyFolders: cur.dirtyFolders.filter((id) => {
      const now = cur.folders.find((f) => f.id === id)
      const sent = dirtyF.find((f) => f.id === id)
      return !!now && !(sent && sent.updatedAt === now.updatedAt)
    }),
    dirtyNotes: cur.dirtyNotes.filter((id) => {
      const now = cur.notes.find((n) => n.id === id)
      const sent = dirtyN.find((n) => n.id === id)
      return !!now && !(sent && sent.updatedAt === now.updatedAt)
    }),
  }))
}
