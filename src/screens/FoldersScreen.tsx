import { useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, Ellipsis, FolderPlus, Settings, SquarePen, Trash2 } from 'lucide-react'
import { BottomBar, NavButton, Screen } from '../components/Nav'
import { FolderMenu, anchorFromElement, type MenuAnchor } from '../components/FolderMenu'
import { FolderIcon } from '../components/FolderIcon'
import { TextPromptModal } from '../components/Sheets'
import { useLongPress } from '../lib/useLongPress'
import type { NotesStore } from '../lib/store'
import type { FolderRef } from '../lib/types'
import type { SortMode } from '../lib/sort'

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

/**
 * Строка папки в стиле Apple Notes (iOS Inset Grouped List, мобильный экран < 768px).
 * min-h-[54px], иконка папки 28×28px, счётчик, кнопка меню 36×36px и шепврон вправо.
 * Разделитель начинается у текста (с отступом слева от иконки), как в iOS.
 */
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
  withDivider = true,
}: RowProps & { withDivider?: boolean }) {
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
      className={`folder-row group relative flex w-full min-h-[54px] items-center gap-3.5 px-4 py-3.5 text-left transition-colors active:bg-fill bg-card ${renaming ? 'bg-fill' : ''}`}
    >
      {withDivider && (
        <div className="absolute left-[58px] right-0 bottom-0 h-[0.5px] bg-sep" />
      )}
      <div className="flex shrink-0 items-center">{icon}</div>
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
        <span className="flex-1 min-w-0 truncate text-[17px] font-normal text-ink">{label}</span>
      )}
      <div className="flex items-center gap-2 shrink-0">
        <span className="min-w-[1.25rem] text-right text-[17px] text-ink2">{count}</span>
        {onMenu && (
          <button
            type="button"
            data-folder-menu-trigger
            aria-label={`Действия с папкой ${label}`}
            onClick={(e) => {
              e.stopPropagation()
              onMenu(anchorFromElement(e.currentTarget))
            }}
            className="folder-menu-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink2/15 text-ink2 transition-colors hover:bg-ink2/25 active:bg-ink2/30"
          >
            <Ellipsis size={17} />
          </button>
        )}
        <ChevronRight size={18} className="shrink-0 text-mute" />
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
  const menuFolder = menu ? store.folders.find((f) => f.id === menu.folderId) : null

  return (
    <Screen
      title="Папки"
      left={<img src="./logo.png" alt="JustNotes" className="ml-1.5 h-8 w-8 rounded-lg" />}
      right={
        <>
          <NavButton onClick={() => setCreating(true)} label="Создать папку">
            <FolderPlus size={22} />
          </NavButton>
          <NavButton onClick={onSettings} label="Настройки">
            <Settings size={22} />
          </NavButton>
        </>
      }
      bottom={
        <BottomBar>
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
      {/* Группа 1: «Все заметки» */}
      <div className="mx-4 mb-6 overflow-hidden rounded-2xl">
        <Row
          icon={<FolderIcon size={28} />}
          label="Все заметки"
          count={counts.all}
          onClick={() => onOpenFolder('all')}
          withDivider={false}
        />
      </div>

      {/* Группа 2: пользовательские папки */}
      {sortedFolders.length > 0 && (
        <>
          <h2 className="px-4 mb-2 text-[13px] font-semibold uppercase tracking-wide text-ink2">
            ПАПКИ
          </h2>
          <div className="mx-4 mb-6 overflow-hidden rounded-2xl">
            {sortedFolders.map((f, i) => (
              <Row
                key={f.id}
                icon={<FolderIcon size={28} />}
                label={f.name}
                count={counts.byFolder.get(f.id) ?? 0}
                onClick={() => onOpenFolder(f.id)}
                onMenu={(anchor) => setMenu({ folderId: f.id, anchor })}
                renaming={renamingId === f.id}
                value={renameValue}
                onRenameChange={setRenameValue}
                onRenameCommit={commitRename}
                onRenameCancel={() => setRenamingId(null)}
                withDivider={i < sortedFolders.length - 1}
              />
            ))}
          </div>
        </>
      )}

      {/* Группа 3: «Корзина» */}
      <div className="mx-4 overflow-hidden rounded-2xl">
        <Row
          icon={<Trash2 size={28} className="text-coral" />}
          label="Корзина"
          count={counts.trash}
          onClick={() => onOpenFolder('trash')}
          withDivider={false}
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
