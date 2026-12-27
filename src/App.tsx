import { Suspense, lazy, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { LayoutGrid, BarChart3 } from 'lucide-react'
import { StudioLayout } from '@/app/StudioLayout'
import { db } from '@/db/database'
import {
  closeActiveBook,
  createBook,
  deleteBook,
  ensureInitialized,
  exportStudioBackup,
  openBook,
  setActiveChapterForBook,
  updateBook,
  updateSettings,
  type BookDraftInput,
} from '@/db/repositories'
import {
  estimatePages16x23,
  extractParagraphsFromHtml,
} from '@/features/editor/editorialMetrics'
import { BookEditorModal } from '@/features/library/BookEditorModal'
import { BookHistoryModal } from '@/features/library/BookHistoryModal'
import {
  BookWorkspaceView,
  type BookWorkspaceTab,
} from '@/features/library/BookWorkspaceView'
import { LibraryView } from '@/features/library/LibraryView'
import {
  formatWritingDuration,
  getBookProgressPercent,
} from '@/features/library/libraryMeta'
import { SkinProvider } from '@/features/skins/SkinProvider'
import {
  DEFAULT_DRIVE_FOLDER_NAME,
  getDefaultDriveClientId,
  getDriveSession,
  getSyncTimestamp,
  hasNewerRemoteBackup,
  pushBackupToDrive,
  refreshDriveRemoteMeta,
  subscribeDriveSession,
} from '@/features/sync/googleDriveArca'
import {
  getLastLocalEditAt,
  markLocalChangesSynced,
  subscribeLocalMutation,
} from '@/features/sync/localMutationTracker'
import {
  TRIM_FORMATS,
  calculateSpineSpec,
  createDefaultTypesettingConfig,
} from '@/features/typesetting/typesettingMeta'
import type { Book, StudioSection } from '@/types/studio'

const AgendaView = lazy(() =>
  import('@/features/agenda/AgendaView').then((m) => ({ default: m.AgendaView })),
)
const OutlineView = lazy(() =>
  import('@/features/outline/OutlineView').then((m) => ({ default: m.OutlineView })),
)
const GlobalSearchModal = lazy(() =>
  import('@/app/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal })),
)
const SettingsArcaModal = lazy(() =>
  import('@/app/SettingsArcaModal').then((m) => ({ default: m.SettingsArcaModal })),
)
const UniversalEchoesModal = lazy(() =>
  import('@/features/radio/UniversalEchoesModal').then((m) => ({
    default: m.UniversalEchoesModal,
  })),
)
const Book3DViewerModal = lazy(() =>
  import('@/features/covers/Book3DViewerModal').then((m) => ({
    default: m.Book3DViewerModal,
  })),
)
const BookFlipReaderModal = lazy(() =>
  import('@/features/typesetting/BookFlipReaderModal').then((m) => ({
    default: m.BookFlipReaderModal,
  })),
)

function BookShowcaseOverlays({
  bookId,
  mode,
  onClose,
  onSwitchMode,
}: {
  bookId: string
  mode: '3d' | 'flip'
  onClose: () => void
  onSwitchMode: (next: '3d' | 'flip') => void
}) {
  const book = useLiveQuery(() => db.books.get(bookId), [bookId])
  const chapters = useLiveQuery(
    async () => {
      const list = await db.chapters.where('bookId').equals(bookId).toArray()
      return list.sort((a, b) => a.order - b.order)
    },
    [bookId],
    [],
  )
  const typesetting = useLiveQuery(
    () => db.typesettingConfigs.get(bookId),
    [bookId],
  )
  const coverDesign = useLiveQuery(() => db.coverDesigns.get(bookId), [bookId])

  if (!book) return null

  const cfg = typesetting ?? createDefaultTypesettingConfig(book)
  const estimatedPages = Math.max(
    64,
    chapters.reduce(
      (sum, ch) =>
        sum +
        estimatePages16x23(
          extractParagraphsFromHtml(ch.contentHtml),
          Math.round(cfg.fontSizePt * 1.6),
          cfg.lineHeight,
        ),
      0,
    ) + 4,
  )
  const totalPages =
    cfg.manualPageOverride && cfg.manualPageOverride >= 16
      ? cfg.manualPageOverride
      : estimatedPages
  const spine = calculateSpineSpec(totalPages, cfg.paperStock, cfg.trimFormat)
  const trim = TRIM_FORMATS[cfg.trimFormat]

  if (mode === '3d') {
    return (
      <Book3DViewerModal
        book={book}
        spineWidthMm={spine.spineMm}
        totalPages={totalPages}
        trimLabel={trim.label}
        coverDesign={coverDesign ?? undefined}
        onClose={onClose}
        onOpenFlipReader={() => onSwitchMode('flip')}
      />
    )
  }

  return (
    <BookFlipReaderModal
      book={book}
      chapters={chapters}
      openingStyle={cfg.chapterOpening}
      useDropCap={cfg.useDropCap}
      onClose={onClose}
      onOpen3D={() => onSwitchMode('3d')}
    />
  )
}

function ProgressOverviewSection({ books }: { books: Book[] }) {
  const totalWords = books.reduce((s, b) => s + b.currentWords, 0)
  const totalTarget = books.reduce((s, b) => s + b.targetWords, 0)
  const totalMinutes = books.reduce((s, b) => s + b.totalWritingMinutes, 0)
  const pct = getBookProgressPercent(totalWords, totalTarget)

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-8">
      <header className="flex items-center gap-3">
        <span
          className="flex h-10 w-10 items-center justify-center rounded-xl border"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent-primary)',
          }}
        >
          <BarChart3 className="h-5 w-5" />
        </span>
        <div>
          <h1
            className="font-display text-3xl font-semibold tracking-wide uppercase"
            style={{ color: 'var(--ink-primary)' }}
          >
            Progresso
          </h1>
          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            Visão consolidada de palavras, metas e tempo dedicado no estúdio.
          </p>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-2xl border p-5">
          <span className="text-[10px] font-semibold tracking-widest uppercase" style={{ color: 'var(--ink-muted)' }}>
            Palavras escritas
          </span>
          <p className="font-mono-meta mt-1 text-3xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {totalWords.toLocaleString('pt-BR')}
          </p>
        </div>
        <div className="glass-card rounded-2xl border p-5">
          <span className="text-[10px] font-semibold tracking-widest uppercase" style={{ color: 'var(--ink-muted)' }}>
            Meta global
          </span>
          <p className="font-mono-meta mt-1 text-3xl font-semibold" style={{ color: 'var(--accent-primary)' }}>
            {pct}%
          </p>
          <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
            de {totalTarget.toLocaleString('pt-BR')} palavras
          </span>
        </div>
        <div className="glass-card rounded-2xl border p-5">
          <span className="text-[10px] font-semibold tracking-widest uppercase" style={{ color: 'var(--ink-muted)' }}>
            Tempo dedicado
          </span>
          <p className="font-mono-meta mt-1 text-3xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {formatWritingDuration(totalMinutes)}
          </p>
        </div>
      </div>

      <section className="glass-card space-y-3 rounded-2xl border p-5">
        <h2 className="text-xs font-semibold tracking-[0.16em] uppercase" style={{ color: 'var(--ink-muted)' }}>
          Andamento por obra
        </h2>
        <div className="space-y-3">
          {books.map((b) => {
            const p = getBookProgressPercent(b.currentWords, b.targetWords)
            return (
              <div key={b.id} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium" style={{ color: 'var(--ink-primary)' }}>
                    {b.title}
                  </span>
                  <span className="font-mono-meta text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {b.currentWords.toLocaleString('pt-BR')} / {b.targetWords.toLocaleString('pt-BR')} ({p}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--border-subtle)' }}>
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${p}%`, backgroundColor: 'var(--accent-primary)' }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function ComingSoonModule({
  icon: Icon,
  title,
  phase,
  description,
  onGoPlotboard,
}: {
  icon: typeof LayoutGrid
  title: string
  phase: string
  description: string
  onGoPlotboard?: () => void
}) {
  return (
    <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center p-6">
      <div className="glass-card max-w-md space-y-3 rounded-2xl border p-8 text-center">
        <span
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent-primary)',
          }}
        >
          <Icon className="h-6 w-6" />
        </span>
        <span
          className="font-mono-meta inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--accent-primary)',
          }}
        >
          {phase}
        </span>
        <h1 className="font-display text-3xl font-semibold uppercase" style={{ color: 'var(--ink-primary)' }}>
          {title}
        </h1>
        <p className="font-editorial text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          {description}
        </p>
        {onGoPlotboard ? (
          <button
            type="button"
            onClick={onGoPlotboard}
            className="mt-2 rounded-lg px-4 py-2 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--ink-on-accent)',
            }}
          >
            Abrir Enredo enquanto isso
          </button>
        ) : null}
      </div>
    </div>
  )
}

const BOOK_TAB_SECTIONS = new Set<StudioSection>([
  'manuscript',
  'universe',
  'plotboard',
  'maps',
  'novels',
  'typesetting',
])

function StudioContent() {
  const settings = useLiveQuery(() => db.settings.get('main'))
  const books = useLiveQuery(() => db.books.toArray(), [], [])

  const [editorState, setEditorState] = useState<{
    open: boolean
    book: Book | null
  }>({ open: false, book: null })
  const [historyState, setHistoryState] = useState<{
    open: boolean
    bookId: string | null
  }>({ open: false, bookId: null })
  const [showcaseState, setShowcaseState] = useState<{
    bookId: string
    mode: '3d' | 'flip'
  } | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [musicOpen, setMusicOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Book | null>(null)
  const [activeSection, setActiveSection] = useState<StudioSection>('library')
  const [initialWikiEntryId, setInitialWikiEntryId] = useState<string | null>(null)
  const [focusMode, setFocusMode] = useState(false)
  const [driveSession, setDriveSession] = useState(getDriveSession)
  const [lastLocalEditAt, setLastLocalEditAt] = useState(getLastLocalEditAt)
  const [driveToast, setDriveToast] = useState<string | null>(null)

  useEffect(() => subscribeDriveSession(setDriveSession), [])
  useEffect(() => subscribeLocalMutation(setLastLocalEditAt), [])

  // Atalho global Ctrl+K / Cmd+K
  useEffect(() => {
    const onGlobalKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onGlobalKey)
    return () => window.removeEventListener('keydown', onGlobalKey)
  }, [])

  useEffect(() => {
    if (!focusMode) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !editorState.open &&
        !historyState.open &&
        !deleteTarget &&
        !searchOpen &&
        !musicOpen &&
        !settingsOpen &&
        !showcaseState
      ) {
        setFocusMode(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    focusMode,
    editorState.open,
    historyState.open,
    deleteTarget,
    searchOpen,
    musicOpen,
    settingsOpen,
    showcaseState,
  ])

  // Backup automático periódico quando rodando no app Desktop (Electron)
  const arcaEnabled = settings?.arcaAuto?.enabled ?? true
  const arcaIntervalMinutes = settings?.arcaAuto?.intervalMinutes ?? 30
  const arcaMaxKeep = settings?.arcaAuto?.maxKeep ?? 8
  useEffect(() => {
    const desktop = typeof window !== 'undefined' ? window.thebooksDesktop : undefined
    if (!desktop || !arcaEnabled) return
    const ms = Math.max(5, arcaIntervalMinutes) * 60 * 1000
    const runBackup = async () => {
      try {
        const payload = await exportStudioBackup()
        const res = await desktop.writeArcaBackup(
          JSON.stringify(payload, null, 2),
          arcaMaxKeep,
        )
        await updateSettings({
          arcaAuto: {
            enabled: arcaEnabled,
            intervalMinutes: arcaIntervalMinutes,
            maxKeep: arcaMaxKeep,
            lastAutoBackupAt: res.timestamp,
          },
        })
      } catch {
        // Silencioso em background.
      }
    }
    const timer = window.setInterval(() => {
      void runBackup()
    }, ms)
    return () => window.clearInterval(timer)
  }, [arcaEnabled, arcaIntervalMinutes, arcaMaxKeep])

  // Sincronização automática debounced (~15s após editar) com Google Drive quando conectado
  const driveAutoSync = Boolean(settings?.arcaDrive?.autoSyncOnConnect)
  const driveClientId = (
    settings?.arcaDrive?.clientId ?? getDefaultDriveClientId()
  ).trim()
  const hasDriveClientId = Boolean(driveClientId)
  const driveFolderName = settings?.arcaDrive?.folderName ?? DEFAULT_DRIVE_FOLDER_NAME
  const driveLastSyncAt = settings?.arcaDrive?.lastSyncAt ?? null
  const driveLastRemoteModifiedAt = settings?.arcaDrive?.lastRemoteModifiedAt ?? null
  const driveAccountEmail =
    settings?.arcaDrive?.lastAccountEmail ?? driveSession.accountEmail ?? null
  const hasPendingDriveChanges = lastLocalEditAt > (driveLastSyncAt ?? 0) + 1500
  useEffect(() => {
    if (!driveSession.connected || !driveAutoSync || !hasPendingDriveChanges) return
    const timer = window.setTimeout(() => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return
      void (async () => {
        try {
          const remoteMeta = await refreshDriveRemoteMeta()
          if (
            hasNewerRemoteBackup(
              remoteMeta,
              driveLastSyncAt,
              driveLastRemoteModifiedAt,
            )
          ) {
            return
          }
          const payload = await exportStudioBackup()
          const uploaded = await pushBackupToDrive(
            JSON.stringify(payload),
            driveFolderName,
          )
          const syncedAt = getSyncTimestamp()
          markLocalChangesSynced(syncedAt)
          await updateSettings({
            arcaDrive: {
              clientId: driveClientId,
              folderName: driveFolderName,
              autoSyncOnConnect: driveAutoSync,
              lastSyncAt: syncedAt,
              lastRemoteModifiedAt: uploaded.modifiedTime,
              lastSyncDirection: 'push',
              lastAccountEmail: driveAccountEmail,
            },
          })
        } catch {
          // Silencioso em background.
        }
      })()
    }, 15_000)
    return () => window.clearTimeout(timer)
  }, [
    driveSession.connected,
    driveAutoSync,
    hasPendingDriveChanges,
    lastLocalEditAt,
    driveClientId,
    driveFolderName,
    driveLastSyncAt,
    driveLastRemoteModifiedAt,
    driveAccountEmail,
  ])

  if (!settings) {
    return (
      <div
        className="studio-canvas flex min-h-screen items-center justify-center"
        style={{ color: 'var(--ink-secondary)' }}
      >
        <p className="font-display text-2xl">Preparando seu ateliê...</p>
      </div>
    )
  }

  const activeBook = settings.activeBookId
    ? books.find((b) => b.id === settings.activeBookId) ?? null
    : null

  const featuredBook = settings.featuredBookId
    ? books.find((b) => b.id === settings.featuredBookId) ?? null
    : null
  const fallbackBook: Book | null = activeBook ?? featuredBook ?? books[0] ?? null

  const historyBook = historyState.bookId
    ? books.find((b) => b.id === historyState.bookId) ?? null
    : null

  const effectiveSection: StudioSection =
    activeSection === 'library' && activeBook ? 'manuscript' : activeSection

  const handleSelectSection = (section: StudioSection) => {
    setFocusMode(false)
    if (section === 'library') {
      setActiveSection('library')
      void closeActiveBook()
      return
    }
    if (BOOK_TAB_SECTIONS.has(section)) {
      const target = activeBook ?? fallbackBook
      if (!target) {
        setActiveSection('library')
        return
      }
      setActiveSection(section)
      if (!activeBook || activeBook.id !== target.id) {
        void openBook(target.id)
      }
      return
    }
    setActiveSection(section)
  }

  const handleOpenBook = (
    book: Book,
    initialTab: BookWorkspaceTab = 'manuscript',
  ) => {
    setFocusMode(false)
    setActiveSection(initialTab === 'overview' ? 'library' : initialTab)
    void openBook(book.id)
  }

  const handleSearchSelect = (
    bookId: string,
    tab: BookWorkspaceTab = 'manuscript',
    chapterId?: string,
    entryId?: string,
  ) => {
    setFocusMode(false)
    if (chapterId) {
      void setActiveChapterForBook(bookId, chapterId)
    }
    setInitialWikiEntryId(entryId ?? null)
    setActiveSection(tab === 'overview' ? 'library' : tab)
    void openBook(bookId)
  }

  const handleSaveBook = async (draft: BookDraftInput) => {
    if (editorState.book) {
      await updateBook(editorState.book.id, draft)
    } else {
      await createBook(draft)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    await deleteBook(deleteTarget.id)
    setDeleteTarget(null)
  }

  const handleQuickBackupArca = async () => {
    const payload = await exportStudioBackup()
    const jsonText = JSON.stringify(payload, null, 2)
    if (driveSession.connected) {
      try {
        const remoteMeta = await refreshDriveRemoteMeta()
        if (
          !hasNewerRemoteBackup(
            remoteMeta,
            driveLastSyncAt,
            driveLastRemoteModifiedAt,
          )
        ) {
          const uploaded = await pushBackupToDrive(
            JSON.stringify(payload),
            driveFolderName,
          )
          const syncedAt = getSyncTimestamp()
          markLocalChangesSynced(syncedAt)
          await updateSettings({
            arcaDrive: {
              clientId: driveClientId,
              folderName: driveFolderName,
              autoSyncOnConnect: driveAutoSync,
              lastSyncAt: syncedAt,
              lastRemoteModifiedAt: uploaded.modifiedTime,
              lastSyncDirection: 'push',
              lastAccountEmail: driveAccountEmail,
            },
          })
        }
      } catch {
        // Continua para o backup local mesmo se o Drive falhar.
      }
    }
    const desktop = typeof window !== 'undefined' ? window.thebooksDesktop : undefined
    if (desktop) {
      const res = await desktop.writeArcaBackup(jsonText, arcaMaxKeep)
      await updateSettings({
        arcaAuto: {
          enabled: arcaEnabled,
          intervalMinutes: arcaIntervalMinutes,
          maxKeep: arcaMaxKeep,
          lastAutoBackupAt: res.timestamp,
        },
      })
      return
    }
    const blob = new Blob([jsonText], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `thebooks-arca-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const showDriveToast = (message: string) => {
    setDriveToast(message)
    window.setTimeout(() => {
      setDriveToast((current) => (current === message ? null : current))
    }, 2800)
  }

  const handleTopbarDriveAction = async () => {
    if (!driveSession.connected || !hasPendingDriveChanges) {
      setSettingsOpen(true)
      return
    }
    try {
      const remoteMeta = await refreshDriveRemoteMeta()
      if (
        hasNewerRemoteBackup(
          remoteMeta,
          driveLastSyncAt,
          driveLastRemoteModifiedAt,
        )
      ) {
        setSettingsOpen(true)
        showDriveToast(
          'Versão mais recente encontrada no Drive — revise antes de enviar.',
        )
        return
      }
      const payload = await exportStudioBackup()
      const uploaded = await pushBackupToDrive(
        JSON.stringify(payload),
        driveFolderName,
      )
      const syncedAt = getSyncTimestamp()
      markLocalChangesSynced(syncedAt)
      await updateSettings({
        arcaDrive: {
          clientId: driveClientId,
          folderName: driveFolderName,
          autoSyncOnConnect: driveAutoSync,
          lastSyncAt: syncedAt,
          lastRemoteModifiedAt: uploaded.modifiedTime,
          lastSyncDirection: 'push',
          lastAccountEmail: driveAccountEmail,
        },
      })
      showDriveToast('Sincronizado com o Google Drive')
    } catch {
      setSettingsOpen(true)
    }
  }

  const isInFocus =
    focusMode && Boolean(activeBook) && effectiveSection === 'manuscript'

  const bookTab: BookWorkspaceTab = BOOK_TAB_SECTIONS.has(effectiveSection)
    ? (effectiveSection as BookWorkspaceTab)
    : 'manuscript'

  return (
    <StudioLayout
      settings={settings}
      activeBook={activeBook}
      activeSection={effectiveSection}
      focusMode={isInFocus}
      driveConnected={driveSession.connected}
      driveSyncing={driveSession.status === 'syncing'}
      driveAccountEmail={driveSession.accountEmail ?? driveAccountEmail}
      hasDriveClientId={hasDriveClientId}
      hasPendingDriveChanges={hasPendingDriveChanges}
      onDriveQuickAction={() => void handleTopbarDriveAction()}
      onExitFocusMode={() => setFocusMode(false)}
      onSelectSection={handleSelectSection}
      onOpenMusic={() => setMusicOpen(true)}
      onOpenSearch={() => setSearchOpen(true)}
      onOpenHistory={() => setHistoryState({ open: true, bookId: null })}
      onOpenSettings={() => setSettingsOpen(true)}
      onBackupArca={() => void handleQuickBackupArca()}
    >
      {effectiveSection === 'progress' ? (
        <ProgressOverviewSection books={books} />
      ) : effectiveSection === 'outline' ? (
        fallbackBook ? (
          <Suspense fallback={<div className="p-8 text-xs" style={{ color: 'var(--ink-muted)' }}>Carregando Roteiro...</div>}>
            <OutlineView book={fallbackBook} />
          </Suspense>
        ) : (
          <ComingSoonModule
            icon={LayoutGrid}
            title="Roteiro"
            phase="Crie um livro primeiro"
            description="Adicione um projeto na Biblioteca para estruturar suas cenas."
          />
        )
      ) : effectiveSection === 'agenda' ? (
        <Suspense fallback={<div className="p-8 text-xs" style={{ color: 'var(--ink-muted)' }}>Carregando Agenda...</div>}>
          <AgendaView books={books} activeBook={activeBook ?? fallbackBook} />
        </Suspense>
      ) : activeBook && BOOK_TAB_SECTIONS.has(effectiveSection) ? (
        <BookWorkspaceView
          book={activeBook}
          allBooks={books}
          settings={settings}
          activeTab={bookTab}
          focusMode={focusMode}
          initialWikiEntryId={initialWikiEntryId}
          onClearInitialWikiEntry={() => setInitialWikiEntryId(null)}
          onChangeTab={(tab) => {
            if (tab !== 'manuscript') setFocusMode(false)
            handleSelectSection(tab === 'overview' ? 'library' : tab)
          }}
          onToggleFocusMode={() => setFocusMode((prev) => !prev)}
          onBack={() => handleSelectSection('library')}
          onEdit={(book) => setEditorState({ open: true, book })}
          onHistory={(book) => setHistoryState({ open: true, bookId: book.id })}
          onOpen3D={() => setShowcaseState({ bookId: activeBook.id, mode: '3d' })}
          onOpenFlipReader={() =>
            setShowcaseState({ bookId: activeBook.id, mode: 'flip' })
          }
        />
      ) : (
        <LibraryView
          books={books}
          settings={settings}
          onCreateNew={() => setEditorState({ open: true, book: null })}
          onOpenBook={(book, tab) => handleOpenBook(book, tab ?? 'manuscript')}
          onEditBook={(book) => setEditorState({ open: true, book })}
          onOpenHistory={(book) =>
            setHistoryState({ open: true, bookId: book?.id ?? null })
          }
          onDeleteBook={(book) => setDeleteTarget(book)}
          onOpen3D={(book) => setShowcaseState({ bookId: book.id, mode: '3d' })}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenMusic={() => setMusicOpen(true)}
        />
      )}

      {musicOpen ? (
        <Suspense fallback={null}>
          <UniversalEchoesModal
            radioTrackId={settings.radioTrackId}
            radioVolume={settings.radioVolume}
            radioMuted={settings.radioMuted}
            onClose={() => setMusicOpen(false)}
          />
        </Suspense>
      ) : null}

      {settingsOpen ? (
        <Suspense fallback={null}>
          <SettingsArcaModal
            activeSkin={settings.activeSkin}
            bookCount={books.length}
            arcaAuto={settings.arcaAuto}
            arcaDrive={settings.arcaDrive}
            onClose={() => setSettingsOpen(false)}
          />
        </Suspense>
      ) : null}

      {searchOpen ? (
        <Suspense fallback={null}>
          <GlobalSearchModal
            onClose={() => setSearchOpen(false)}
            onSelectBook={handleSearchSelect}
          />
        </Suspense>
      ) : null}

      {showcaseState ? (
        <Suspense fallback={null}>
          <BookShowcaseOverlays
            bookId={showcaseState.bookId}
            mode={showcaseState.mode}
            onClose={() => setShowcaseState(null)}
            onSwitchMode={(next) =>
              setShowcaseState((prev) => (prev ? { ...prev, mode: next } : null))
            }
          />
        </Suspense>
      ) : null}

      {editorState.open ? (
        <BookEditorModal
          book={editorState.book}
          onClose={() => setEditorState({ open: false, book: null })}
          onSave={handleSaveBook}
        />
      ) : null}

      {historyState.open ? (
        <BookHistoryModal
          book={historyBook}
          onClose={() => setHistoryState({ open: false, bookId: null })}
        />
      ) : null}

      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.65)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-book-title"
        >
          <div
            className="glass-card w-full max-w-md rounded-2xl border p-6"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            <h2
              id="delete-book-title"
              className="font-display text-2xl font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              Excluir livro da estante?
            </h2>
            <p
              className="mt-2 text-xs leading-relaxed"
              style={{ color: 'var(--ink-secondary)' }}
            >
              O volume <strong>&ldquo;{deleteTarget.title}&rdquo;</strong> e seu
              histórico serão removidos permanentemente do IndexedDB.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border px-4 py-2 text-xs font-medium"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="rounded-lg px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--badge-danger)' }}
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {driveToast ? (
        <div
          role="status"
          className="glass-card fixed right-5 bottom-12 z-50 rounded-xl border px-3.5 py-2 text-xs shadow-xl"
          style={{
            borderColor: 'var(--border-strong)',
            color: 'var(--accent-primary)',
          }}
        >
          {driveToast}
        </div>
      ) : null}
    </StudioLayout>
  )
}

export function App() {
  const [ready, setReady] = useState(false)
  const [bootError, setBootError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ensureInitialized()
      .then(() => {
        if (active) setReady(true)
      })
      .catch((err) => {
        if (active) {
          setBootError(
            err instanceof Error
              ? err.message
              : 'Erro ao inicializar o IndexedDB.',
          )
        }
      })
    return () => {
      active = false
    }
  }, [])

  if (bootError) {
    return (
      <div className="studio-canvas flex min-h-screen items-center justify-center p-6 text-center">
        <div className="glass-card max-w-md rounded-2xl border p-6">
          <h1
            className="font-display text-2xl font-semibold"
            style={{ color: 'var(--ink-primary)' }}
          >
            Falha ao abrir o banco local
          </h1>
          <p className="mt-2 text-xs" style={{ color: 'var(--badge-danger)' }}>
            {bootError}
          </p>
        </div>
      </div>
    )
  }

  if (!ready) {
    return (
      <div
        className="studio-canvas flex min-h-screen items-center justify-center"
        style={{ color: 'var(--ink-secondary)' }}
      >
        <p className="font-display text-2xl">Abrindo TheBooks...</p>
      </div>
    )
  }

  return (
    <SkinProvider>
      <StudioContent />
    </SkinProvider>
  )
}

export default App
