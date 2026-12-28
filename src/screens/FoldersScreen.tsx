import { useMemo, useState, type ReactNode } from 'react'
import { ChevronRight, Folder as FolderIcon, FolderMinus, FolderPlus, Settings, SquarePen, Trash2 } from 'lucide-react'
import { BottomBar, NavButton, Screen } from '../components/Nav'
import { ActionSheet, TextPromptModal } from '../components/Sheets'
import { useLongPress } from '../lib/useLongPress'
import type { NotesStore } from '../lib/store'
import type { FolderRef } from '../lib/types'

function Row({
  icon,
  label,
  count,
  onClick,
  onLong,
  onDelete,
}: {
  icon: ReactNode
  label: string
  count: number
  onClick: () => void
  onLong?: () => void
  onDelete?: () => void
}) {
  const lp = useLongPress(() => onLong?.())
  return (
    <button
      type="button"
      {...(onLong ? lp.handlers : {})}
      onClick={() => {
        if (onLong && lp.consumeFired()) return
        onClick()
      }}
      className="flex w-full items-center pl-4 text-left transition-colors active:bg-fill"
    >
      <span className="flex w-8 shrink-0 items-center text-accent">{icon}</span>
      <span className="row-body flex min-h-[46px] min-w-0 flex-1 items-center border-b border-sep py-2 pr-3">
        <span className="flex-1 truncate text-[17px]">{label}</span>
        <span className="mr-1 text-[17px] text-ink2">{count}</span>
        <ChevronRight size={18} className="text-ink2/60" />
      </span>
      {onDelete && (
        <span
          role="button"
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
          className="flex w-11 shrink-0 items-center justify-center text-ink2"
          title="Удалить папку"
        >
          <FolderMinus size={18} />
        </span>
      )}
    </button>
  )
}

export function FoldersScreen({
  store,
  onOpenFolder,
  onNewNote,
  onSettings,
}: {
  store: NotesStore
  onOpenFolder: (f: FolderRef) => void
  onNewNote: () => void
  onSettings: () => void
}) {
  const [creating, setCreating] = useState(false)
  const [menuFolder, setMenuFolder] = useState<string | null>(null)

  const counts = useMemo(() => {
    const byFolder = new Map<string, number>()
    let all = 0
    let trash = 0
    for (const n of store.notes) {
      if (n.deletedAt) {
        trash++
        continue
      }
      all++
      if (n.folderId) byFolder.set(n.folderId, (byFolder.get(n.folderId) ?? 0) + 1)
    }
    return { all, trash, byFolder }
  }, [store.notes])

  const sortedFolders = useMemo(
    () => [...store.folders].sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [store.folders],
  )
  const menu = store.folders.find((f) => f.id === menuFolder)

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
        <Row icon={<FolderIcon size={22} />} label="Все заметки" count={counts.all} onClick={() => onOpenFolder('all')} />
      </div>

      {sortedFolders.length > 0 && (
        <>
          <h2 className="px-8 pb-1.5 pt-6 text-[13px] font-semibold uppercase tracking-wide text-ink2">Мои папки</h2>
          <div className="grouped mx-4 overflow-hidden rounded-xl bg-card">
            {sortedFolders.map((f) => (
              <Row
                key={f.id}
                icon={<FolderIcon size={22} />}
                label={f.name}
                count={counts.byFolder.get(f.id) ?? 0}
                onClick={() => onOpenFolder(f.id)}
                onLong={() => setMenuFolder(f.id)}
                onDelete={async () => {
                  const confirmText = `Удалить папку "${f.name}"?\nЗаметки из неё останутся во «Всех заметках» (без папки).`
                  if (window.confirm(confirmText)) {
                    await store.deleteFolder(f.id)
                    onOpenFolder('all')
                  }
                }}
              />
            ))}
          </div>
          <p className="px-8 pt-2 text-[12px] text-ink2">Удерживайте папку, чтобы удалить её.</p>
        </>
      )}

      <div className="grouped mx-4 overflow-hidden rounded-xl bg-card">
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
      {menu && (
        <ActionSheet
          title={menu.name}
          onClose={() => setMenuFolder(null)}
          actions={[
            {
              label: 'Удалить папку',
              destructive: true,
              icon: <FolderMinus size={20} />,
              onSelect: async () => {
                const confirmText = `Удалить папку "${menu.name}"?\nЗаметки из неё останутся во «Всех заметках» (без папки).`
                if (window.confirm(confirmText)) {
                  await store.deleteFolder(menu.id)
                  onOpenFolder('all')
                  setMenuFolder(null)
                }
              },
            },
          ]}
        />
      )}
    </Screen>
  )
}
