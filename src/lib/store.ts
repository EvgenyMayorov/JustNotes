import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { uuid } from './format'
import { load, persist, type Persisted } from './persist'
import { dedupeNotes, type Folder, type Note } from './types'
import { pull, push, getTokenFromStorage } from './api'

export type SyncStatus = 'local' | 'idle' | 'syncing' | 'error' | 'offline'

type NotePatch = Partial<Pick<Note, 'title' | 'content' | 'isPinned' | 'folderId' | 'isDeleted'>>

export type NotesStore = {
  folders: Folder[]
  notes: Note[]
  status: SyncStatus
  sync: () => Promise<void>
  forceSync: () => Promise<void>
  createNote: (folder: string) => string
  updateNoteText: (id: string, title: string, content: string) => void
  togglePin: (id: string) => void
  trashNote: (id: string) => void
  restoreNote: (id: string) => void
  moveNote: (id: string, folderId: string | null) => void
  deleteNoteForever: (id: string) => void
  discardIfEmpty: (id: string) => void
  emptyTrash: () => void
  createFolder: (name: string) => string
  deleteFolder: (id: string) => void
  restoreFolder: (id: string) => void
  deleteFolderForever: (id: string) => void
  renameFolder: (id: string, name: string) => void
}

export function isNoteEmpty(title: string, content: string): boolean {
  return title.trim() === '' && content.replace(/^- \[[ x]\] ?/gm, '').trim() === ''
}

function mergeFolders(local: Folder[], remote: Folder[]): Folder[] {
  const remoteMap = new Map(remote.map((r) => [r.id, r]))
  const result: Folder[] = []
  const seen = new Set<string>()
  for (const l of local) {
    const r = remoteMap.get(l.id)
    if (!r) {
      result.push(l)
      seen.add(l.id)
      continue
    }
    seen.add(l.id)
    if (r.updatedAt > l.updatedAt) result.push(r)
    else result.push(l)
  }
  for (const r of remote) {
    if (!seen.has(r.id)) result.push(r)
  }
  return result
}

function mergeNotes(local: Note[], remote: Note[], dirty: string[]): Note[] {
  const dirtySet = new Set(dirty)
  const remoteMap = new Map(remote.map((r) => [r.id, r]))
  const result: Note[] = []
  const seen = new Set<string>()
  for (const l of local) {
    const r = remoteMap.get(l.id)
    if (!r) {
      result.push(l)
      seen.add(l.id)
      continue
    }
    seen.add(l.id)
    // Заметку, которую пользователь редактирует прямо сейчас (dirty), не перезаписываем.
    if (dirtySet.has(l.id) || l.updatedAt >= r.updatedAt) result.push(l)
    else result.push(r)
  }
  for (const r of remote) {
    if (!seen.has(r.id)) result.push(r)
  }
  // Убираем возможные дубликаты по id (оставляя более свежую версию по updatedAt)
  return dedupeNotes(result)
}

export function useNotesStore(userId: string | null) {
  const key = `justnotes:data:${userId ?? 'local'}`
  const [data, setData] = useState<Persisted>(() => {
    const loaded = load(key, false)
    // Дедупликация по id при загрузке: оставляем версию с более свежим updatedAt
    return { ...loaded, notes: dedupeNotes(loaded.notes) }
  })
  const dataRef = useRef(data)
  const [status, setStatus] = useState<SyncStatus>('local')

  const syncing = useRef(false)
  const again = useRef(false)
  const timer = useRef<number | null>(null)
  const pushTimer = useRef<number | null>(null)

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
    if (!userId) return
    const token = getTokenFromStorage()
    if (!token) {
      setStatus('error')
      return
    }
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
      const remote = await pull(token)
      const merged: Persisted = {
        folders: mergeFolders(dataRef.current.folders, remote.folders),
        notes: mergeNotes(dataRef.current.notes, remote.notes, dataRef.current.dirtyNotes),
        dirtyFolders: dataRef.current.dirtyFolders,
        dirtyNotes: dataRef.current.dirtyNotes,
        deleted: dataRef.current.deleted,
      }
      write(() => merged)
      await push(token, merged.folders, merged.notes)
      write((cur) => ({
        ...cur,
        dirtyFolders: [],
        dirtyNotes: [],
      }))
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
  }, [userId, write])

  const forceSync = useCallback(async () => {
    if (!userId) return
    if (!navigator.onLine) {
      setStatus('offline')
      return
    }
    setStatus('syncing')
    try {
      await sync()
      setStatus('idle')
    } catch (e) {
      console.warn('[JustNotes] forceSync failed', e)
      setStatus(navigator.onLine ? 'error' : 'offline')
    }
  }, [userId, sync])

  const scheduleSync = useCallback(() => {
    if (!userId) return
    if (pushTimer.current !== null) window.clearTimeout(pushTimer.current)
    pushTimer.current = window.setTimeout(async () => {
      const token = getTokenFromStorage()
      if (!token) return
      try {
        await push(token, dataRef.current.folders, dataRef.current.notes)
        write((cur) => ({
          ...cur,
          dirtyFolders: [],
          dirtyNotes: [],
        }))
      } catch (e) {
        console.warn('[JustNotes] debounced push failed', e)
      }
    }, 600)
  }, [userId, write])

  const commit = useCallback(
    (fn: (d: Persisted) => Persisted) => {
      const before = dataRef.current
      write(fn)
      if (dataRef.current !== before) scheduleSync()
    },
    [write, scheduleSync],
  )

  useEffect(() => {
    if (!userId) return
    const onOnline = () => void sync()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void sync()
    }
    const onFocus = () => void sync()
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onFocus)
    const interval = window.setInterval(() => void sync(), 10_000)
    return () => {
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisible)
      document.removeEventListener('focus', onFocus)
      window.clearInterval(interval)
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [userId, sync])

  // После входа/регистрации сразу синхронизируем с облаком (pull -> merge -> push)
  useEffect(() => {
    if (userId !== null && getTokenFromStorage()) {
      void sync()
    }
  }, [userId, sync])

  const createNote = useCallback(
    (folder: string): string => {
      const id = uuid()
      const now = new Date().toISOString()
      const note: Note = {
        id,
        folderId: folder === 'all' || folder === 'trash' ? null : folder,
        title: '',
        content: '',
        isPinned: false,
        isDeleted: false,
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
        const keys = Object.keys(patch) as Array<keyof NotePatch>
        const changed = keys.some((k) => patch[k] !== cur[k])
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
      if (n) patchNote(id, { isPinned: !n.isPinned })
    },
    [patchNote],
  )

  const trashNote = useCallback(
    (id: string) => patchNote(id, { isDeleted: true, isPinned: false }),
    [patchNote],
  )

  const restoreNote = useCallback((id: string) => patchNote(id, { isDeleted: false }), [patchNote])

  const moveNote = useCallback(
    (id: string, folderId: string | null) => patchNote(id, { folderId }),
    [patchNote],
  )

  const deleteNoteForever = useCallback(
    (id: string) => {
      commit((d) => {
        if (!d.notes.some((n) => n.id === id)) return d
        return {
          ...d,
          notes: d.notes.filter((n) => n.id !== id),
          dirtyNotes: d.dirtyNotes.filter((x) => x !== id),
          deleted: userId ? [...d.deleted, { table: 'notes' as const, id }] : d.deleted,
        }
      })
    },
    [userId, commit],
  )

  const renameFolder = useCallback((id: string, name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    commit((d) => ({
      ...d,
      folders: d.folders.map((f) =>
        f.id === id ? { ...f, name: trimmed, updatedAt: new Date().toISOString() } : f,
      ),
    }))
  }, [commit])

  const discardIfEmpty = useCallback((id: string) => {
    const n = dataRef.current.notes.find((x) => x.id === id)
    if (n && !n.isDeleted && isNoteEmpty(n.title, n.content)) deleteNoteForever(id)
  }, [deleteNoteForever])

  const emptyTrash = useCallback(() => {
    commit((d) => {
      const trashedNotes = d.notes.filter((n) => n.isDeleted)
      const trashedFolders = d.folders.filter((f) => f.deletedAt)
      if (trashedNotes.length === 0 && trashedFolders.length === 0) return d
      const noteIds = new Set(trashedNotes.map((n) => n.id))
      const folderIds = new Set(trashedFolders.map((f) => f.id))
      return {
        ...d,
        notes: d.notes.filter((n) => !noteIds.has(n.id)),
        folders: d.folders.filter((f) => !folderIds.has(f.id)),
        dirtyNotes: d.dirtyNotes.filter((x) => !noteIds.has(x)),
        dirtyFolders: d.dirtyFolders.filter((x) => !folderIds.has(x)),
        deleted: userId
          ? [
              ...d.deleted,
              ...trashedNotes.map((n) => ({ table: 'notes' as const, id: n.id })),
              ...trashedFolders.map((f) => ({ table: 'folders' as const, id: f.id })),
            ]
          : d.deleted,
      }
    })
  }, [userId, commit])

  const createFolder = useCallback((name: string): string => {
    const id = uuid()
    const now = new Date().toISOString()
    const folder: Folder = { id, name: name.trim(), createdAt: now, updatedAt: now }
    commit((d) => ({ ...d, folders: [...d.folders, folder], dirtyFolders: [...d.dirtyFolders, id] }))
    return id
  }, [commit])

  const deleteFolder = useCallback(
    async (id: string) => {
      const token = getTokenFromStorage()
      commit((d) => {
        const folder = d.folders.find((f) => f.id === id)
        if (!folder || folder.deletedAt) return d
        const now = new Date().toISOString()
        const touched: string[] = []
        const notes = d.notes.map((n) => {
          if (n.folderId !== id) return n
          touched.push(n.id)
          return { ...n, isDeleted: true, updatedAt: now }
        })
        return {
          ...d,
          folders: d.folders.map((f) =>
            f.id === id ? { ...f, deletedAt: now, updatedAt: now } : f,
          ),
          notes,
          dirtyFolders: [...d.dirtyFolders, id],
          dirtyNotes: Array.from(new Set([...d.dirtyNotes, ...touched])),
          deleted: userId ? [...d.deleted, { table: 'folders', id }] : d.deleted,
        }
      })
      // Синхронизация с бэкендом
      if (token) {
        try {
          const cur = dataRef.current
          await push(token, cur.folders, cur.notes)
          write((cur) => ({
            ...cur,
            dirtyFolders: [],
            dirtyNotes: [],
          }))
        } catch (e) {
          console.warn('[JustNotes] deleteFolder push failed', e)
        }
      }
    },
    [userId, commit],
  )

  const restoreFolder = useCallback((id: string) => {
    commit((d) => {
      const folder = d.folders.find((f) => f.id === id)
      if (!folder || !folder.deletedAt) return d
      const now = new Date().toISOString()
      const touched: string[] = []
      const notes = d.notes.map((n) => {
        if (n.folderId !== id) return n
        if (!n.isDeleted) return n
        touched.push(n.id)
        return { ...n, isDeleted: false, updatedAt: now }
      })
      return {
        ...d,
        folders: d.folders.map((f) =>
          f.id === id ? { ...f, deletedAt: null, updatedAt: now } : f,
        ),
        notes,
        dirtyFolders: [...d.dirtyFolders, id],
        dirtyNotes: Array.from(new Set([...d.dirtyNotes, ...touched])),
        deleted: d.deleted.filter((x) => !(x.table === 'folders' && x.id === id)),
      }
    })
  }, [commit])

  const deleteFolderForever = useCallback(
    (id: string) => {
      const token = getTokenFromStorage()
      commit((d) => {
        const folder = d.folders.find((f) => f.id === id)
        if (!folder || !folder.deletedAt) return d
        const noteIds = d.notes
          .filter((n) => n.folderId === id && n.isDeleted)
          .map((n) => n.id)
        return {
          ...d,
          folders: d.folders.filter((f) => f.id !== id),
          notes: d.notes.filter((n) => !(n.folderId === id && n.isDeleted)),
          dirtyFolders: d.dirtyFolders.filter((x) => x !== id),
          dirtyNotes: d.dirtyNotes.filter((x) => !noteIds.includes(x)),
          deleted: userId
            ? [
                ...d.deleted,
                { table: 'folders', id },
                ...noteIds.map((nid) => ({ table: 'notes' as const, id: nid })),
              ]
            : d.deleted,
        }
      })
      // Синхронизация с бэкендом
      if (token) {
        try {
          const cur = dataRef.current
          void push(token, cur.folders, cur.notes).catch((e) =>
            console.warn('[JustNotes] deleteFolderForever push failed', e),
          )
        } catch (e) {
          console.warn('[JustNotes] deleteFolderForever push failed', e)
        }
      }
    },
    [userId, commit],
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
      restoreFolder,
      deleteFolderForever,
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
      restoreFolder,
      deleteFolderForever,
      renameFolder,
    ],
  )
}
