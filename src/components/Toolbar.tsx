import { FC } from 'react'
import { PanelLeft, Files, FolderPlus, SquarePen, RefreshCw, Settings, Search, X } from 'lucide-react'

interface ToolbarProps {
  sidebarOpen: boolean
  onToggleSidebar: () => void
  onAllNotes: () => void
  onNewFolder: () => void
  onNewNote: () => void
  onSync: () => void
  syncing: boolean
  onSettings: () => void
  search: string
  setSearch: (q: string) => void
}

export const Toolbar: FC<ToolbarProps> = ({
  sidebarOpen,
  onToggleSidebar,
  onAllNotes,
  onNewFolder,
  onNewNote,
  onSync,
  syncing,
  onSettings,
  search,
  setSearch,
}) => {
  return (
    <header className="fixed top-0 left-0 right-0 z-20 h-12 border-b border-sep bg-bg/90 backdrop-blur-xl pt-safe">
      <div className="flex h-12 items-center gap-2 px-2 max-w-7xl mx-auto">
        <div className="relative z-20 flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleSidebar}
            className={`relative z-20 flex h-10 min-h-[44px] w-10 min-w-[44px] shrink-0 touch-manipulation items-center justify-center rounded-lg px-1 transition-colors active:bg-fill ${sidebarOpen ? 'bg-fill' : 'text-ink2'}`}
            title="Скрыть/показать панель папок"
          >
            <PanelLeft size={18} />
          </button>
          <button
            type="button"
            onClick={onAllNotes}
            className={`relative z-20 flex h-10 min-h-[44px] w-10 min-w-[44px] shrink-0 touch-manipulation items-center justify-center rounded-lg px-1.5 text-accent transition-colors active:bg-fill`}
            title="Все заметки"
          >
            <Files size={18} className="text-ink" />
          </button>
          <button
            type="button"
            onClick={onNewFolder}
            className={`relative z-20 flex h-10 min-h-[44px] w-10 min-w-[44px] shrink-0 touch-manipulation items-center justify-center rounded-lg px-1.5 text-accent transition-colors active:bg-fill`}
            title="Новая папка"
          >
            <FolderPlus size={18} className="text-ink" />
          </button>
          <button
            type="button"
            onClick={onNewNote}
            className="relative z-20 flex h-9 min-h-[44px] w-9 min-w-[44px] shrink-0 touch-manipulation items-center justify-center rounded-full new-note-fab transition-transform active:scale-90"
            title="Новая заметка"
          >
            <SquarePen size={18} className="text-on-accent" />
          </button>
          <button
            type="button"
            onClick={onSync}
            className={`relative z-20 flex h-10 min-h-[44px] w-10 min-w-[44px] shrink-0 touch-manipulation items-center justify-center rounded-lg px-1.5 transition-colors active:bg-fill ${syncing ? 'animate-spin' : ''}`}
            title="Синхронизация"
          >
            <RefreshCw size={18} className="text-ink" />
          </button>
          <button
            type="button"
            onClick={onSettings}
            className={`relative z-20 flex h-10 min-h-[44px] w-10 min-w-[44px] shrink-0 touch-manipulation items-center justify-center rounded-lg px-1.5 text-ink2 transition-colors active:bg-fill`}
            title="Настройки"
          >
            <Settings size={18} className="text-ink2" />
          </button>
        </div>
        <div className="flex flex-1 items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink2/60" />
            <input
              type="text"
              placeholder="Поиск заметок…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-full rounded-[10px] bg-card pl-9 pr-9 text-[17px] text-ink outline-none placeholder:text-ink2 focus:border-accent focus:outline-none focus:ring-0 search-field"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink2/60 transition-colors active:bg-fill"
                title="Очистить поиск"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
