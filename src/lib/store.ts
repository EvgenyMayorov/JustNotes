import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabase'
import { dataStorageKey } from './auth'
import { uuid } from './format'
import { load, persist, type Persisted } from './persist'
import { runSync } from './sync'
import type { Folder, FolderRef, Note } from './types'

export type SyncStatus = 'local' | 'idle' | 'syncing' | 'error' | 'offline'

type NotePatch = Partial<Pick<Note, 'title' | 'content' | 'pinned' | 'folderId' | 'deletedAt'>>

export function isNoteEmpty(title: string, content: string): boolean {
  return title.trim() === '' && content.replace(/^- \[[ x]\] ?/gm, '').trim() === ''
}

export function useNotesStore(userId: string | null) {
  const key = dataStorageKey(userId)
  const cloud = userId !== null && supabase !== null

  const [data, setData] = useState<Persisted>(() => load(key, cloud))
  const dataRef = useRef(data)
  const [status, setStatus] = useState<SyncStatus>(cloud ? 'idle' : 'local')

  const syncing = useRef(false)
  const again = useRef(false)
  const timer = useRef<number | null>(null)

  const write = useCallback(
    (fn: (d: Persisted) => Persisted) => {
      const next = fn(dataRef.current)
      if (next === dataRef.current) return
      dataRef.current = next
      setData(next)
      persist(key, next)
    },
    [key],
  )

  const sync = useCallback(async () => {
    if (!cloud || !supabase || !userId) return
    if (syncing.current) {
      again.current = true
      return
    }
    if (!navigator.onLine) {
      setStatus('offline')
      return
    }
    syncing.current = true
    setStatus('syncing')
    try {
      await runSync(supabase, userId, () => dataRef.current, write)
      setStatus('idle')
    } catch (e) {
      console.warn('[JustNotes] sync failed', e)
      setStatus(navigator.onLine ? 'error' : 'offline')
    } finally {
      syncing.current = false
      if (again.current) {
        again.current = false
        if (timer.current !== null) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => void sync(), 300)
      }
    }
  }, [cloud, userId, write])

  /** Принудительная синхронизация (кнопка «Синхронизировать»). */
  const forceSync = useCallback(async () => {
    if (!cloud || !supabase || !userId) return
    if (!navigator.onLine) { setStatus('offline'); return }
    syncing.current = true
    setStatus('syncing')
    try {
      await runSync(supabase, userId, () => dataRef.current, write)
      setStatus('idle')
    } catch (e) {
      console.warn('[JustNotes] sync failed', e)
      setStatus(navigator.onLine ? 'error' : 'offline')
    } finally {
      syncing.current = false
    }
  }, [cloud, userId, write])

  const scheduleSync = useCallback(() => {
    if (!cloud) return
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void sync(), 1200)
  }, [cloud, sync])

  const commit = useCallback(
    (fn: (d: Persisted) => Persisted) => {
      const before = dataRef.current
      write(fn)
      if (dataRef.current !== before) scheduleSync()
    },
    [write, scheduleSync],
  )

  // Фоновая синхронизация: старт, возврат в сеть, возврат на вкладку, периодически
  useEffect(() => {
    if (!cloud) return
    void sync()
    const onOnline = () => void sync()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void sync()
    }
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisible)
    const interval = window.setInterval(() => void sync(), 60_000)
    return () => {
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisible)
      window.clearInterval(interval)
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [cloud, sync])

  const createNote = useCallback(
    (folder: FolderRef): string => {
      const id = uuid()
      const now = new Date().toISOString()
      const note: Note = {
        id,
        folderId: folder === 'all' || folder === 'trash' ? null : folder,
        title: '',
        content: '',
        pinned: false,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      }
      commit((d) => ({ ...d, notes: [note, ...d.notes], dirtyNotes: [...d.dirtyNotes, id] }))
      return id
    },
    [commit],
  )

  const patchNote = useCallback(
    (id: string, patch: NotePatch) => {
      commit((d) => {
        const cur = d.notes.find((n) => n.id === id)
        if (!cur) return d
        const changed = (Object.keys(patch) as (keyof NotePatch)[]).some((k) => patch[k] !== cur[k])
        if (!changed) return d
        const updated: Note = { ...cur, ...patch, updatedAt: new Date().toISOString() }
        return {
          ...d,
          notes: d.notes.map((n) => (n.id === id ? updated : n)),
          dirtyNotes: d.dirtyNotes.includes(id) ? d.dirtyNotes : [...d.dirtyNotes, id],
        }
      })
    },
    [commit],
  )

  const updateNoteText = useCallback(
    (id: string, title: string, content: string) => patchNote(id, { title, content }),
    [patchNote],
  )

  const togglePin = useCallback(
    (id: string) => {
      const n = dataRef.current.notes.find((x) => x.id === id)
      if (n) patchNote(id, { pinned: !n.pinned })
    },
    [patchNote],
  )

  const trashNote = useCallback(
    (id: string) => patchNote(id, { deletedAt: new Date().toISOString(), pinned: false }),
    [patchNote],
  )
  const restoreNote = useCallback((id: string) => patchNote(id, { deletedAt: null }), [patchNote])
  const moveNote = useCallback((id: string, folderId: string | null) => patchNote(id, { folderId }), [patchNote])

  const deleteNoteForever = useCallback(
    (id: string) => {
      commit((d) => {
        if (!d.notes.some((n) => n.id === id)) return d
        return {
          ...d,
          notes: d.notes.filter((n) => n.id !== id),
          dirtyNotes: d.dirtyNotes.filter((x) => x !== id),
          deleted: cloud ? [...d.deleted, { table: 'notes', id }] : d.deleted,
        }
      })
    },
    [commit, cloud],
  )

  const renameFolder = useCallback((id: string, name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    commit((d) => ({ ...d, folders: d.folders.map((f) => (f.id === id ? { ...f, name: trimmed, updatedAt: new Date().toISOString() } : f)) }))
  }, [commit])

  /** Пустая заметка при выходе из редактора удаляется без следа (как в Apple Notes). */
  const discardIfEmpty = useCallback(
    (id: string) => {
      const n = dataRef.current.notes.find((x) => x.id === id)
      if (n && n.deletedAt === null && isNoteEmpty(n.title, n.content)) deleteNoteForever(id)
    },
    [deleteNoteForever],
  )

  const emptyTrash = useCallback(() => {
    commit((d) => {
      const trashed = d.notes.filter((n) => n.deletedAt !== null)
      if (trashed.length === 0) return d
      const ids = new Set(trashed.map((n) => n.id))
      return {
        ...d,
        notes: d.notes.filter((n) => !ids.has(n.id)),
        dirtyNotes: d.dirtyNotes.filter((x) => !ids.has(x)),
        deleted: cloud ? [...d.deleted, ...trashed.map((n) => ({ table: 'notes' as const, id: n.id }))] : d.deleted,
      }
    })
  }, [commit, cloud])

  const createFolder = useCallback(
    (name: string): string => {
      const id = uuid()
      const now = new Date().toISOString()
      const folder: Folder = { id, name: name.trim(), createdAt: now, updatedAt: now }
      commit((d) => ({ ...d, folders: [...d.folders, folder], dirtyFolders: [...d.dirtyFolders, id] }))
      return id
    },
    [commit],
  )

  /** Удаление папки: её заметки уходят в «Недавно удалённые». */
  const deleteFolder = useCallback(
    (id: string) => {
      commit((d) => {
        if (!d.folders.some((f) => f.id === id)) return d
        const now = new Date().toISOString()
        const touched: string[] = []
        const notes = d.notes.map((n) => {
          if (n.folderId !== id) return n
          touched.push(n.id)
          return { ...n, folderId: null, deletedAt: n.deletedAt ?? now, pinned: false, updatedAt: now }
        })
        return {
          ...d,
          folders: d.folders.filter((f) => f.id !== id),
          notes,
          dirtyFolders: d.dirtyFolders.filter((x) => x !== id),
          dirtyNotes: Array.from(new Set([...d.dirtyNotes, ...touched])),
          deleted: cloud ? [...d.deleted, { table: 'folders', id }] : d.deleted,
        }
      })
    },
    [commit, cloud],
  )

  return useMemo(
    () => ({
      folders: data.folders,
      notes: data.notes,
      status,
      sync,
      forceSync,
      createNote,
      updateNoteText,
      togglePin,
      trashNote,
      restoreNote,
      moveNote,
      deleteNoteForever,
      discardIfEmpty,
      emptyTrash,
      createFolder,
      deleteFolder,
      renameFolder,
    }),
    [
      data,
      status,
      sync,
      forceSync,
      createNote,
      updateNoteText,
      togglePin,
      trashNote,
      restoreNote,
      moveNote,
      deleteNoteForever,
      discardIfEmpty,
      emptyTrash,
      createFolder,
      deleteFolder,
      renameFolder,
    ],
  )
}

export type NotesStore = ReturnType<typeof useNotesStore>
