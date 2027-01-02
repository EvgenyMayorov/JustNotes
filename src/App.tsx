import { useEffect, useMemo, useState } from 'react'
import { Ellipsis, Menu, Settings, SquarePen, Trash2 } from 'lucide-react'
import { FolderIcon } from './components/FolderIcon'
import { getRemoteVersion, isNewer, isStandalone } from './lib/versionCheck'
import { APP_VERSION } from './lib/version'
import { Toolbar } from './components/Toolbar'
import { UpdateVersionModal } from './components/UpdateVersionModal'
import { PwaInstallBanner } from './components/PwaInstallBanner'
import { TextPromptModal } from './components/Sheets'
import { FolderMenu, anchorFromElement, type MenuAnchor } from './components/FolderMenu'
import { useSortMode, type SortMode } from './lib/sort'
import { useAuth } from './lib/auth'
import { useNotesStore, type NotesStore } from './lib/store'
import { useBreakpoint } from './lib/useBreakpoint'
import { FoldersScreen } from './screens/FoldersScreen'
import { ListScreen } from './screens/ListScreen'
import { NoteScreen } from './screens/NoteScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { BackButton, BottomBar, NavButton, Screen } from './components/Nav'
import type { FolderRef } from './lib/types'

// Автозаглавная первая буква (кириллица и латиница), игнорируя ведущие пробелы
function capitalizeFirst(s: string): string {
  const m = s.match(/^\s*([a-zA-Zа-яё])/)
  if (!m) return s
  const idx = (m.index ?? 0) + m[1].length - 1
  return s.slice(0, idx) + m[1].toUpperCase() + s.slice(idx + 1)
}

// Ограничения и значения по умолчанию для раздвигаемых колонок (десктоп)
const SIDEBAR_MIN = 180
const SIDEBAR_MAX = 380
const SIDEBAR_DEFAULT = 230

const LIST_MIN = 240
const LIST_MAX = 480
const LIST_DEFAULT = 300

function clampWidth(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

function readStoredWidth(key: string, min: number, max: number, fallback: number): number {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const n = Number(raw)
    if (!Number.isFinite(n)) return fallback
    return clampWidth(n, min, max)
  } catch {
    return fallback
  }
}

export function App() {
  return <Shell />
}

function Shell() {
  const { auth } = useAuth()
  const bp = useBreakpoint()
  // Локальный режим или облачный (Yandex Cloud), если пользователь авторизован
  const userId = auth.mode === 'cloud' ? auth.userId : null
  const store = useNotesStore(userId)

  // Глобальные обработчики для раздела «Удалённые папки» в ListScreen
  if (typeof window !== 'undefined') {
    ;(window as any)._restoreFolder = (id: string) => store.restoreFolder(id)
    ;(window as any)._deleteFolderForever = (id: string) => store.deleteFolderForever(id)
  }

  const [selectedFolder, setSelectedFolder] = useState<FolderRef>('all')
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [screen, setScreen] = useState<'folders' | 'list' | 'note'>('folders')
  const [autoFocusId, setAutoFocusId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [showUpdateModal, setShowUpdateModal] = useState(false)
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null)
  const [showInstallBanner, setShowInstallBanner] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [newFolderOpen, setNewFolderOpen] = useState(false)
  const [sortMode, setSortMode] = useSortMode()

  // Ширины колонок: сайдбар папок и список заметок (десктоп), сохраняются в localStorage
  const [sidebarWidth, setSidebarWidth] = useState(() => readStoredWidth('justnotes:sidebarWidth', SIDEBAR_MIN, SIDEBAR_MAX, SIDEBAR_DEFAULT))
  const [listWidth, setListWidth] = useState(() => readStoredWidth('justnotes:listWidth', LIST_MIN, LIST_MAX, LIST_DEFAULT))
  const [dragCol, setDragCol] = useState<'sidebar' | 'list' | null>(null)

  // Защита от невалидных/нулевых ширин из localStorage (чтобы колонки не схлопывались на десктопе)
  const safeSidebarWidth = sidebarWidth > 0 && Number.isFinite(sidebarWidth) ? sidebarWidth : SIDEBAR_DEFAULT
  const safeListWidth = listWidth > 0 && Number.isFinite(listWidth) ? listWidth : LIST_DEFAULT

  // Сохраняем ширины в localStorage при изменении
  useEffect(() => {
    try { localStorage.setItem('justnotes:sidebarWidth', String(sidebarWidth)) } catch { /* ignore */ }
  }, [sidebarWidth])
  useEffect(() => {
    try { localStorage.setItem('justnotes:listWidth', String(listWidth)) } catch { /* ignore */ }
  }, [listWidth])

  const resetSidebarWidth = () => setSidebarWidth(SIDEBAR_DEFAULT)
  const resetListWidth = () => setListWidth(LIST_DEFAULT)

  const onColMouseDown = (dir: 'sidebar' | 'list') => (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragCol(dir)
  }

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (dragCol === 'sidebar') setSidebarWidth((w) => clampWidth(w + e.movementX, SIDEBAR_MIN, SIDEBAR_MAX))
      else if (dragCol === 'list') setListWidth((w) => clampWidth(w + e.movementX, LIST_MIN, LIST_MAX))
    }
    const onUp = () => setDragCol(null)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [dragCol])

  // Проверка версии приложения при старте, при возврате во фокус и раз в 30 секунд
  useEffect(() => {
    const check = async () => {
      const v = await getRemoteVersion()
      const deferred = sessionStorage.getItem('justnotes:update-deferred')
      // Не показываем окно повторно для той же версии, которую пользователь отложил в этой сессии
      if (!v || !isNewer(v, APP_VERSION) || deferred === v) return
      setRemoteVersion(v)
      setShowUpdateModal(true)
    }
    check()
    const onVis = () => {
      if (document.visibilityState === 'visible') void check()
    }
    const onFocus = () => void check()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('focus', onFocus)
    const timer = setInterval(check, 30000)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('focus', onFocus)
      clearInterval(timer)
    }
  }, [])

  const handleUpdateLater = () => {
    if (remoteVersion) sessionStorage.setItem('justnotes:update-deferred', remoteVersion)
    setShowUpdateModal(false)
  }

  // Показываем баннер установки PWA (iOS/Android) через короткую задержку после загрузки
  useEffect(() => {
    if (!isStandalone() && !sessionStorage.getItem('justnotes:install-hint')) {
      const timer = setTimeout(() => setShowInstallBanner(true), 800)
      return () => clearTimeout(timer)
    }
  }, [])

  const allNotes = store.notes

  // Заметки выбранной папки («Все заметки» или «Корзина»)
  const visibleNotes = useMemo(() => {
    const q = searchQuery.toLowerCase()
    return allNotes.filter((n) => {
      if (selectedFolder === 'trash') return n.isDeleted
      if (n.isDeleted) return false
      if (selectedFolder !== 'all' && n.folderId !== selectedFolder) return false
      if (q && n.title.toLowerCase().indexOf(q) === -1 && n.content.toLowerCase().indexOf(q) === -1) return false
      return true
    })
  }, [allNotes, selectedFolder, searchQuery])

  const selectedNote = useMemo(() => {
    if (!selectedNoteId) return null
    return allNotes.find((n) => n.id === selectedNoteId) ?? null
  }, [allNotes, selectedNoteId])

  const folderName =
    selectedFolder === 'all'
      ? 'Все заметки'
      : selectedFolder === 'trash'
        ? 'Корзина'
        : (store.folders.find((f) => f.id === selectedFolder)?.name ?? 'Заметки')

  // Создание заметки в текущей папке: сразу открывается в редакторе с фокусом
  const newNote = () => {
    const id = store.createNote(selectedFolder)
    setSelectedNoteId(id)
    setAutoFocusId(id)
    if (bp === 'mobile') setScreen('note')
  }

  const openNote = (id: string) => {
    setSelectedNoteId(id)
    setAutoFocusId(null)
    if (bp === 'mobile') setScreen('note')
  }

  const openFolder = (f: FolderRef) => {
    setSelectedFolder(f)
    setDrawerOpen(false)
    if (bp === 'mobile') setScreen('list')
  }
  // Мобильная навигация по экранам: Папки -> Список -> Редактор
  if (bp === 'mobile') {
    if (screen === 'folders') {
      return (
        <>
          <FoldersScreen
            store={store}
            onOpenFolder={openFolder}
            onNewNote={newNote}
            onSettings={() => setSettingsOpen(true)}
            sort={sortMode}
            onSort={setSortMode}
          />
          {settingsOpen && <SettingsScreen store={store} onClose={() => setSettingsOpen(false)} />}
        </>
      )
    }
    if (screen === 'list') {
      return (
        <>
          <Screen
            title={folderName}
            left={<BackButton label="Папки" onClick={() => setScreen('folders')} />}
          right={
            <>
              <NavButton onClick={newNote} label="Новая заметка"><SquarePen size={22} /></NavButton>
              <NavButton onClick={() => setSettingsOpen(true)} label="Настройки"><Settings size={22} /></NavButton>
            </>
          }
          bottom={
            <BottomBar>
              <span className="flex-1 text-[13px] text-ink2">
                {visibleNotes.length > 0 ? `${visibleNotes.length}` : ''}
              </span>
              {selectedFolder === 'trash' && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Очистить корзину? Это удалит все заметки с isDeleted навсегда')) {
                      store.emptyTrash()
                    }
                  }}
                  aria-label="Очистить корзину"
                  className="flex h-10 w-full items-center justify-center gap-1 rounded-lg px-2 text-left transition-colors active:bg-fill"
                >
                  <Trash2 size={20} className="text-coral" />
                  Очистить корзину
                </button>
              )}
              <button
                type="button"
                onClick={newNote}
                aria-label="Новая заметка"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-on-accent shadow-sm transition-transform active:scale-90"
              >
                <SquarePen size={20} />
              </button>
            </BottomBar>
          }
        >
          <ListScreen notes={visibleNotes} folders={store.folders} selectedId={selectedNoteId} onSelectNote={openNote} sort={sortMode} onRestore={(id) => { if (id) store.restoreNote(id) }} onDeleteForever={(id) => { if (id) store.deleteNoteForever(id) }} onTrash={(id) => { if (id) store.trashNote(id) }} isTrash={selectedFolder === 'trash'} />
          </Screen>
          {settingsOpen && <SettingsScreen store={store} onClose={() => setSettingsOpen(false)} />}
        </>
      )
    }
    return (
      <div className="flex h-screen flex-col bg-bg">
        <NoteScreen
          note={selectedNote}
          store={store}
          autoFocus={selectedNoteId === autoFocusId}
          onBack={() => setScreen('list')}
        />
        {settingsOpen && <SettingsScreen store={store} onClose={() => setSettingsOpen(false)} />}
      </div>
    )
  }

  // Планшет и десктоп: список заметок + редактор; панель папок — выезжающая
  const sidebar = (
    <SidebarNav
      store={store}
      selectedFolder={selectedFolder}
      onOpenFolder={openFolder}
      sort={sortMode}
      onSort={setSortMode}
      onNewFolder={() => setNewFolderOpen(true)}
    />
  )

  return (
    <>
      <Toolbar
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((s) => !s)}
        onAllNotes={() => setSelectedFolder('all')}
        onNewFolder={() => setNewFolderOpen(true)}
        onNewNote={newNote}
        onSync={() => void store.forceSync()}
        syncing={store.status === 'syncing'}
        onSettings={() => setSettingsOpen(true)}
        search={searchQuery}
        setSearch={setSearchQuery}
      />
      {showInstallBanner && (
        <PwaInstallBanner visible={showInstallBanner} onClose={() => setShowInstallBanner(false)} />
      )}
      {showUpdateModal && (
        <UpdateVersionModal version={remoteVersion} onClose={handleUpdateLater} />
      )}
      {newFolderOpen && (
        <TextPromptModal
          title="Новая папка"
          message="Введите название для этой папки."
          placeholder="Название"
          confirmLabel="Сохранить"
          onSubmit={(name) => store.createFolder(capitalizeFirst(name))}
          onClose={() => setNewFolderOpen(false)}
        />
      )}
      <div className="flex h-screen w-screen overflow-hidden bg-bg pt-12">
        {/* Колонка 1: сайдбар папок (только десктоп) */}
        {bp === 'desktop' && sidebarOpen && (
          <>
            <aside
              className="flex shrink-0 flex-col border-r border-sep bg-bg"
              style={{ width: safeSidebarWidth }}
            >
              {sidebar}
            </aside>
            <div
              className={`col-resize cursor-col-resize ${dragCol === 'sidebar' ? 'dragging' : ''}`}
              onMouseDown={onColMouseDown('sidebar')}
              onDoubleClick={resetSidebarWidth}
            />
          </>
        )}

      {/* Планшет: панель папок выезжает по кнопке */}
      {bp === 'tablet' && drawerOpen && (
        <div className="fixed inset-0 z-40 flex">
          <div className="fade-in absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-50 h-full w-60 border-r border-sep bg-bg shadow-xl">
            {sidebar}
          </aside>
        </div>
      )}

      {/* Колонка 2: список заметок (~300px) */}
      <section
        className="flex shrink-0 flex-col border-r border-sep bg-bg"
        style={{ width: safeListWidth }}
      >
        <div className="flex h-12 shrink-0 items-center gap-1 border-b border-sep px-3">
          {bp === 'tablet' && (
            <NavButton onClick={() => setDrawerOpen(true)} label="Папки">
              <Menu size={20} />
            </NavButton>
          )}
          <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{folderName}</span>
          <NavButton onClick={newNote} label="Новая заметка">
            <SquarePen size={20} />
          </NavButton>
        </div>
        <div className="no-scrollbar flex-1 overflow-y-auto overscroll-contain">
          <ListScreen notes={visibleNotes} folders={store.folders} selectedId={selectedNoteId} onSelectNote={openNote} sort={sortMode} onRestore={(id) => { if (id) store.restoreNote(id) }} onDeleteForever={(id) => { if (id) store.deleteNoteForever(id) }} onTrash={(id) => { if (id) store.trashNote(id) }} isTrash={selectedFolder === 'trash'} />
        </div>
      </section>
      <div
        className={`col-resize cursor-col-resize ${dragCol === 'list' ? 'dragging' : ''}`}
        onMouseDown={onColMouseDown('list')}
        onDoubleClick={resetListWidth}
      />

      {/* Колонка 3: редактор заметки (flex-1) */}
      <section className="flex min-w-0 flex-1 flex-col">
        <NoteScreen note={selectedNote} store={store} autoFocus={selectedNoteId === autoFocusId} />
      </section>

      {settingsOpen && <SettingsScreen store={store} onClose={() => setSettingsOpen(false)} />}
    </div>
  </>
  )
}
/** Содержимое сайдбара папок: разделы, папки, внизу — настройки профиля. */
function SidebarNav({
  store,
  selectedFolder,
  onOpenFolder,
  sort,
  onSort,
  onNewFolder,
}: {
  store: NotesStore
  selectedFolder: FolderRef
  onOpenFolder: (f: FolderRef) => void
  sort?: SortMode
  onSort?: (mode: SortMode) => void
  onNewFolder: () => void
}) {
  const [menu, setMenu] = useState<{ folderId: string; anchor: MenuAnchor } | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')

  const commitRename = () => {
    if (!renamingId) return
    const name = renameValue.trim()
    if (name) store.renameFolder(renamingId, capitalizeFirst(name))
    setRenamingId(null)
  }

  const deleteFolder = async (folderId: string) => {
    const folder = store.folders.find((f) => f.id === folderId)
    if (!folder) return
    if (!window.confirm(`Удалить папку «${folder.name}»?\nЗаметки из неё будут перемещены в «Корзину»`)) return
    await store.deleteFolder(folderId)
    if (selectedFolder === folderId) onOpenFolder('all')
  }

  const counts = useMemo(() => {
    let all = 0
    let trash = 0
    const byFolder = new Map<string, number>()
    for (const n of store.notes) {
      if (n.isDeleted) {
        trash++
        continue
      }
      all++
      if (n.folderId) byFolder.set(n.folderId, (byFolder.get(n.folderId) ?? 0) + 1)
    }
    // Удалённые папки тоже считаются в корзине
    const deletedFolderCount = store.folders.filter((f) => f.deletedAt).length
    trash += deletedFolderCount
    // Счётчик каждой папки — строго активные заметки этой папки (!isDeleted && folderId === folder.id)
    for (const f of store.folders) {
      if (f.deletedAt) continue
      let c = 0
      for (const n of store.notes) if (!n.isDeleted && n.folderId === f.id) c++
      byFolder.set(f.id, c)
    }
    return { all, trash, byFolder }
  }, [store.notes, store.folders])

  const sortedFolders = useMemo(
    () =>
      [...store.folders]
        .filter((f) => !f.deletedAt)
        .sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [store.folders],
  )

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2.5 px-4 pb-1 pt-5">
        <img src="./logo.png" alt="JustNotes" className="h-8 w-8 rounded-lg" />
        <span className="text-[19px] font-bold tracking-tight">JustNotes</span>
      </div>

      <nav className="no-scrollbar flex flex-col min-h-0 overflow-x-hidden px-2 py-2">
        <div className="flex items-center justify-between px-2 pb-1 pt-4">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-ink2">Папки</span>
        </div>
        <div className="flex-1 overflow-y-auto px-2 py-2 space-y-2">
          <button
            type="button"
            onClick={() => onOpenFolder('all')}
            className={`flex h-10 w-full items-center gap-2 rounded-lg px-2 text-left transition-colors active:bg-fill transition-transform duration-150 active:scale-[0.99] ${
              selectedFolder === 'all' ? 'bg-fill font-semibold text-ink' : 'text-ink'
            }`}
          >
            <span className="text-accent"><FolderIcon size={24} /></span>
            <span className="min-w-0 flex-1 truncate text-[17px]">Все заметки</span>
            {counts.all !== undefined && <span className="text-[13px] text-ink2">{counts.all}</span>}
          </button>
          {sortedFolders.map((f) => (
            <SidebarItem
              key={f.id}
              icon={<FolderIcon size={24} />}
              label={f.name}
              count={counts.byFolder.get(f.id) ?? 0}
              active={selectedFolder === f.id}
              onClick={() => onOpenFolder(f.id)}
              onMenu={(anchor) => setMenu({ folderId: f.id, anchor })}
              renaming={renamingId === f.id}
              value={renameValue}
              onRenameChange={setRenameValue}
              onRenameCommit={commitRename}
              onRenameCancel={() => setRenamingId(null)}
            />
          ))}
          {sortedFolders.length === 0 && (
            <p className="px-2 pb-2 text-[12px] text-ink2">Папок пока нет</p>
          )}
        </div>
        <div className="mt-2 px-2 pt-2 border-t border-sep">
          <button
            type="button"
            onClick={() => onOpenFolder('trash')}
            className={`flex h-10 w-full items-center gap-2 rounded-lg px-2 text-left transition-colors active:bg-fill transition-transform duration-150 active:scale-[0.99] ${
              selectedFolder === 'trash' ? 'bg-fill font-semibold text-ink' : 'text-ink'
            }`}
          >
            <span className="text-coral"><Trash2 size={19} /></span>
            <span className="min-w-0 flex-1 truncate text-[17px]">Корзина</span>
            {counts.trash !== undefined && <span className="text-[13px] text-ink2">{counts.trash}</span>}
          </button>
        </div>
          {menu && (
            <FolderMenu
              anchor={menu.anchor}
              folderId={menu.folderId}
              folderName={store.folders.find((f) => f.id === menu.folderId)?.name ?? ''}
              sort={sort}
              onSort={onSort}
              onRename={(id) => {
                setMenu(null)
                setRenamingId(id)
                setRenameValue(store.folders.find((f) => f.id === id)?.name ?? '')
              }}
              onDelete={() => {
                setMenu(null)
                void deleteFolder(menu.folderId)
              }}
              onNewFolder={onNewFolder}
              onClose={() => setMenu(null)}
            />
          )}
      </nav>

    </div>
  )
}

function SidebarItem({
  icon,
  label,
  count,
  active,
  onClick,
  onMenu,
  renaming = false,
  value = '',
  onRenameChange,
  onRenameCommit,
  onRenameCancel,
}: {
  icon: React.ReactNode
  label: string
  count?: number
  active?: boolean
  onClick: () => void
  onMenu?: (anchor: MenuAnchor) => void
  renaming?: boolean
  value?: string
  onRenameChange?: (value: string) => void
  onRenameCommit?: () => void
  onRenameCancel?: () => void
}) {
  return (
    <div
      className={`folder-row group flex h-10 w-full items-center gap-1 rounded-lg pr-1 transition-colors ${
        active && !renaming ? 'bg-fill' : ''
      } ${renaming ? 'bg-fill' : ''}`}
    >
      {renaming ? (
        <input
          autoFocus
          autoCapitalize="sentences"
          value={value}
          onChange={(e) => onRenameChange?.(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          onBlur={onRenameCommit}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter') { e.preventDefault(); onRenameCommit?.() }
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onRenameCancel?.() }
          }}
          maxLength={60}
          className="ml-1 min-w-0 flex-1 rounded-md border border-accent/60 bg-card px-1.5 py-0.5 text-[17px] outline-none"
        />
      ) : (
        <button
          type="button"
          onClick={onClick}
          className={`flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left transition-colors active:bg-fill transition-transform duration-150 active:scale-[0.99] ${
            active ? 'font-semibold text-ink' : 'text-ink'
          }`}
        >
          <span className="text-accent">{icon}</span>
          <span className="min-w-0 flex-1 truncate text-[17px]">{label}</span>
        </button>
      )}
      {onMenu && (
        <button
          type="button"
          data-folder-menu-trigger
          aria-label={`Действия с папкой ${label}`}
          onClick={(e) => {
            e.stopPropagation()
            onMenu(anchorFromElement(e.currentTarget))
          }}
          className="folder-menu-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink2/15 text-ink2 transition-colors hover:bg-ink2/25 active:bg-ink2/30"
        >
          <Ellipsis size={16} />
        </button>
      )}
      {count !== undefined && <span className="min-w-[1.25rem] shrink-0 text-right text-[13px] text-ink2">{count}</span>}
    </div>
  )
}
