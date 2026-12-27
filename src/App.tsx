// @ts-ignore
import { useState, useMemo } from 'react'
import { useAuth } from './lib/auth'
import { useNotesStore } from './lib/store'
import { AuthScreen } from './screens/AuthScreen'
import { ListScreen } from './screens/ListScreen'
import { NoteScreen } from './screens/NoteScreen'
import { FolderPlus } from 'lucide-react'
import { NavButton } from './components/Nav'

export function App() {
  const { auth } = useAuth()

  // Initialize notes store when we have a user
  const userId = auth.mode === 'cloud' ? auth.userId : null
  const store = useNotesStore(userId)

  // If not authenticated, show auth screen
  if (auth.mode === 'out') return <AuthScreen />

  const [selectedFolder, setSelectedFolder] = useState<string>('all')
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null)

  const allNotes = useMemo(() => store.notes, [store.notes])

  // Filter notes based on selected folder
  const visibleNotes = useMemo(() => {
    return allNotes.filter((n: any) => {
      if (n.deletedAt) return false
      if (selectedFolder === 'trash') return false
      if (selectedFolder !== 'all' && n.folderId !== selectedFolder) return false
      return true
    })
  }, [allNotes, selectedFolder])

  // Find selected note
  const selectedNote = useMemo(() => {
    if (!selectedNoteId) return null
    return allNotes.find((n: any) => n.id === selectedNoteId) ?? null
  }, [allNotes, selectedNoteId])

  return (
    <div className="min-h-screen bg-bg pb-safe pl-safe pr-safe">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-sep bg-card/85 backdrop-blur-xl px-6">
        <h1 className="text-[32px] font-bold tracking-tight">JustNotes</h1>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => store.sync()}
            className="flex h-10 items-center gap-2 text-[17px] text-ink2 active:opacity-40"
            title="Ручная синхронизация"
          >
            Синхронизировать
          </button>
          <button
            type="button"
            onClick={() => {
              const id = store.createFolder('Новая папка')
              setSelectedFolder(id)
            }}
            className="flex h-10 items-center gap-2 text-[17px] text-accent active:opacity-40"
          >
            <FolderPlus size={20} /> Новая папка
          </button>
        </div>
      </header>

      {/* Three-column adaptive layout:
          - Sidebar (folders): w-64 on lg, full width on mobile
          - Notes list: w-80 on lg, full width on mobile
          - Note editor: w-80 on lg */}
      <main className="flex flex-col lg:flex-row max-w-[1200px] mx-auto w-full gap-4 p-4">
        {/* Column 1: Sidebar with folders */}
        <aside className="w-full lg:w-64 lg:flex-shrink-0 border-r border-sep pr-4 lg:pl-safe">
          <nav className="flex flex-col gap-2 py-4">
            <NavButton onClick={() => setSelectedFolder('all')} label="Все заметки" strong={!selectedFolder} children="Все заметки" />
            <NavButton onClick={() => setSelectedFolder('trash')} label="Недавно удалённые" strong={selectedFolder === 'trash'} children="Недавно удалённые" />
            <NavButton onClick={() => setSelectedFolder('all')} label={`Папки (${allNotes.length})`} strong={false} children="Папки" />
            <NavButton onClick={() => {}} label="Настройки" strong={false} children="Настройки" />
          </nav>
          <div className="pt-3">
            {store.folders.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedFolder(f.id)}
                className={`w-full py-2 px-3 text-left text-[15px] transition-colors active:bg-fill ${
                  selectedFolder === f.id ? 'text-accent font-medium' : 'text-ink'
                }`}
              >
                {f.name}
              </button>
            ))}
          </div>
        </aside>

        {/* Column 2: Notes list */}
        <section className="w-full lg:w-80 lg:flex-1 min-h-0 overflow-y-auto">
          <ListScreen notes={visibleNotes} onSelectNote={(id: string) => setSelectedNoteId(id)} />
        </section>

        {/* Column 3: Note editor */}
        <section className="w-full lg:w-80 lg:flex-1 min-h-0 flex flex-col border-l border-sep lg:pl-safe">
          {selectedNoteId ? (
            <NoteScreen note={selectedNote} store={store} />
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-center text-ink2">
              <p>Выберите заметку для редактирования</p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}