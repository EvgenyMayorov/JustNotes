import { useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, Ellipsis, FolderPlus, Settings, SquarePen, Trash2 } from 'lucide-react'
import { BottomBar, NavButton, Screen } from '../components/Nav'
import { FolderMenu, anchorFromElement, type MenuAnchor } from '../components/FolderMenu'
import { TextPromptModal } from '../components/Sheets'
import { useLongPress } from '../lib/useLongPress'
import type { NotesStore } from '../lib/store'
import type { FolderRef } from '../lib/types'
import type { SortMode } from '../lib/sort'

/** Папка Apple Notes: заливка Folder Yellow с обводкой Notes Orange. */
function FolderIcon({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <path
        d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"
        fill="rgb(var(--folder-yellow))"
        stroke="rgb(var(--accent))"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4 4h6v2H4z"
        fill="rgb(var(--folder-yellow))"
        stroke="rgb(var(--accent))"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface RowProps {
  icon: ReactNode
  label: string
  count: number
  onClick: () => void
  onMenu?: (anchor: MenuAnchor) => void
  renaming?: boolean
  value?: string
  onRenameChange?: (value: string) => void
  onRenameCommit?: () => void
  onRenameCancel?: () => void
}

/** Строка папки в стиле Apple Notes. Кнопка «…» — выпадающее меню действий. */
function Row({
  icon,
  label,
  count,
  onClick,
  onMenu,
  renaming = false,
  value = '',
  onRenameChange,
  onRenameCommit,
  onRenameCancel,
}: RowProps) {
  const rowRef = useRef<HTMLDivElement>(null)
  const renameInput = useRef<HTMLInputElement>(null)
  const lp = useLongPress(() => {
    if (!onMenu) return
    if (rowRef.current) onMenu(anchorFromElement(rowRef.current))
  })

  return (
    <div
      ref={rowRef}
      {...(onMenu ? lp.handlers : {})}
      onClick={() => {
        if (renaming) return
        if (onMenu && lp.consumeFired()) return
        onClick()
      }}
      className={`folder-row group flex w-full items-center pl-4 text-left transition-colors active:bg-fill ${renaming ? 'bg-fill' : ''}`}
    >
      <span className="flex w-8 shrink-0 items-center text-accent">{icon}</span>
      {renaming ? (
        <input
          ref={renameInput}
          autoFocus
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
          className="min-w-0 flex-1 rounded-md border border-accent/60 bg-bg px-1.5 py-1 text-[17px] outline-none"
        />
      ) : (
        <span className="flex-1 truncate text-[17px]">{label}</span>
      )}
      <div className="flex items-center gap-1 pr-1">
        {onMenu && (
          <button
            type="button"
            data-folder-menu-trigger
            aria-label={`Действия с папкой ${label}`}
            onClick={(e) => {
              e.stopPropagation()
              onMenu(anchorFromElement(e.currentTarget))
            }}
            className="folder-menu-btn mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink2/15 text-ink2 transition-colors hover:bg-ink2/25 active:bg-ink2/30"
          >
            <Ellipsis size={17} />
          </button>
        )}
        <span className="min-w-[1.25rem] text-right text-[17px] text-ink2">{count}</span>
        <ChevronRight size={18} className="shrink-0 text-ink2/60" />
      </div>
    </div>
  )
}

export function FoldersScreen({
  store,
  onOpenFolder,
  onNewNote,
  onSettings,
  sort,
  onSort,
}: {
  store: NotesStore
  onOpenFolder: (f: FolderRef) => void
  onNewNote: () => void
  onSettings: () => void
  sort?: SortMode
  onSort?: (mode: SortMode) => void
}) {
  const [creating, setCreating] = useState(false)
  const [menu, setMenu] = useState<{ folderId: string; anchor: MenuAnchor } | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')

  const commitRename = () => {
    if (!renamingId) return
    const name = renameValue.trim()
    if (name) store.renameFolder(renamingId, name)
    setRenamingId(null)
  }

  const deleteFolder = async (folderId: string) => {
    const folder = store.folders.find((f) => f.id === folderId)
    if (!folder) return
    if (!window.confirm(`Удалить папку «${folder.name}»?\nЗаметки из неё будут перемещены в «Корзину»`)) return
    await store.deleteFolder(folderId)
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
    // Счётчик каждой папки — строго активные заметки этой папки (!isDeleted && folderId === folder.id)
    for (const f of store.folders) {
      let c = 0
      for (const n of store.notes) if (!n.isDeleted && n.folderId === f.id) c++
      byFolder.set(f.id, c)
    }
    return { all, trash, byFolder }
  }, [store.notes, store.folders])

  const sortedFolders = useMemo(
    () => [...store.folders].sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [store.folders],
  )
  const menuFolder = menu ? store.folders.find((f) => f.id === menu.folderId) : null

  return (
    <Screen
      title="Папки"
      left={<img src="./logo.png" alt="JustNotes" className="ml-1.5 h-8 w-8 rounded-lg" />}
      right={
        <>
          <NavButton onClick={onSettings} label="Настройки">
            <Settings size={22} />
          </NavButton>
        </>
      }
      bottom={
        <BottomBar>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex h-10 items-center gap-2 text-[17px] text-accent active:opacity-40"
          >
            <FolderPlus size={22} />
            Новая папка
          </button>
          <button
            type="button"
            onClick={onNewNote}
            aria-label="Новая заметка"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-on-accent shadow-sm transition-transform active:scale-90"
          >
            <SquarePen size={20} />
          </button>
        </BottomBar>
      }
    >
      <div className="grouped mx-4 overflow-hidden rounded-xl bg-card">
        <Row
          icon={<FolderIcon size={22} />}
          label="Все заметки"
          count={counts.all}
          onClick={() => onOpenFolder('all')}
        />
      </div>

      {sortedFolders.length > 0 && (
        <>
          <h2 className="px-8 pb-1.5 pt-6 text-[13px] font-semibold uppercase tracking-wide text-ink2">Мои папки</h2>
          <div className="grouped mx-4 space-y-2 overflow-hidden rounded-xl bg-card">
            {sortedFolders.map((f) => (
              <Row
                key={f.id}
                icon={<FolderIcon size={22} />}
                label={f.name}
                count={counts.byFolder.get(f.id) ?? 0}
                onClick={() => onOpenFolder(f.id)}
                onMenu={(anchor) => setMenu({ folderId: f.id, anchor })}
                renaming={renamingId === f.id}
                value={renameValue}
                onRenameChange={setRenameValue}
                onRenameCommit={commitRename}
                onRenameCancel={() => setRenamingId(null)}
              />
            ))}
          </div>
          <p className="px-8 pt-2 text-[12px] text-ink2">
            Нажмите «…», чтобы открыть действия с папкой.
          </p>
        </>
      )}

      <div className="grouped mx-4 space-y-2 overflow-hidden rounded-xl bg-card">
        <Row
          icon={<Trash2 size={22} />}
          label="Корзина"
          count={counts.trash}
          onClick={() => onOpenFolder('trash')}
        />
      </div>

      {creating && (
        <TextPromptModal
          title="Новая папка"
          message="Введите название для этой папки."
          placeholder="Название"
          confirmLabel="Сохранить"
          onSubmit={(name) => store.createFolder(name)}
          onClose={() => setCreating(false)}
        />
      )}
      {menu && menuFolder && (
        <FolderMenu
          anchor={menu.anchor}
          folderId={menu.folderId}
          folderName={menuFolder.name}
          sort={sort}
          onSort={onSort}
          onRename={() => {
            setMenu(null)
            setRenamingId(menu.folderId)
            setRenameValue(menuFolder.name)
          }}
          onDelete={() => {
            setMenu(null)
            void deleteFolder(menu.folderId)
          }}
          onNewFolder={() => setCreating(true)}
          onClose={() => setMenu(null)}
        />
      )}
    </Screen>
  )
}
