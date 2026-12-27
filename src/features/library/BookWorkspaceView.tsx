import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Clock,
  History,
  Printer,
  TrendingUp,
  X,
} from 'lucide-react'
import { db } from '@/db/database'
import {
  createChapter,
  deleteChapter,
  ensureFirstChapter,
  importChaptersIntoBook,
  renameChapter,
  reorderChapters,
  resolveEditorPrefs,
  saveChapterContent,
  setActiveChapterForBook,
  updateEditorPrefs,
} from '@/db/repositories'
import { BookCoverCanvas } from '@/features/covers/BookCoverCanvas'
import { ChapterSidebar } from '@/features/editor/ChapterSidebar'
import { parseDocxFile } from '@/features/editor/docxImporter'
import {
  estimatePages16x23,
  extractParagraphsFromHtml,
  formatEstimatedPages,
} from '@/features/editor/editorialMetrics'
import { ManuscriptEditor } from '@/features/editor/ManuscriptEditor'
import { ManuscriptRightRail } from '@/features/editor/ManuscriptRightRail'
import type { RepetitionReport } from '@/features/editor/repetitionDetector'
import {
  checkChapterContinuity,
  type ContinuityIssue,
} from '@/features/encyclopedia/continuityChecker'
import {
  BOOK_STATUS_META,
  formatFullDateTime,
  formatWritingDuration,
  getBookProgressPercent,
} from '@/features/library/libraryMeta'
import type { AppSettings, Book, EditorPreferences } from '@/types/studio'

const ChapterVersionsModal = lazy(() =>
  import('@/features/editor/ChapterVersionsModal').then((m) => ({
    default: m.ChapterVersionsModal,
  })),
)
const NovelsExportView = lazy(() =>
  import('@/features/editor/NovelsExportView').then((m) => ({
    default: m.NovelsExportView,
  })),
)
const UniverseWikiView = lazy(() =>
  import('@/features/encyclopedia/UniverseWikiView').then((m) => ({
    default: m.UniverseWikiView,
  })),
)
const MapEditorView = lazy(() =>
  import('@/features/maps/MapEditorView').then((m) => ({
    default: m.MapEditorView,
  })),
)
const PlotBoardView = lazy(() =>
  import('@/features/plotboard/PlotBoardView').then((m) => ({
    default: m.PlotBoardView,
  })),
)
const TypesettingStudioView = lazy(() =>
  import('@/features/typesetting/TypesettingStudioView').then((m) => ({
    default: m.TypesettingStudioView,
  })),
)

function TabFallback({ label }: { label: string }) {
  return (
    <div className="studio-panel flex min-h-[420px] items-center justify-center rounded-2xl border p-8">
      <p className="font-display text-2xl" style={{ color: 'var(--ink-secondary)' }}>
        {label}
      </p>
    </div>
  )
}

export type BookWorkspaceTab =
  | 'manuscript'
  | 'universe'
  | 'plotboard'
  | 'maps'
  | 'novels'
  | 'typesetting'
  | 'overview'

interface BookWorkspaceViewProps {
  book: Book
  allBooks: Book[]
  settings: AppSettings
  activeTab: BookWorkspaceTab
  focusMode: boolean
  initialWikiEntryId?: string | null
  onClearInitialWikiEntry?: () => void
  onChangeTab: (tab: BookWorkspaceTab) => void
  onToggleFocusMode: () => void
  onBack: () => void
  onEdit: (book: Book) => void
  onHistory: (book: Book) => void
  onOpen3D: () => void
  onOpenFlipReader: () => void
}

const ROADMAP_MODULES: ReadonlyArray<{
  phase: string
  title: string
  desc: string
  icon: typeof Printer
}> = []

const EMPTY_REPORT: RepetitionReport = {
  entries: [],
  totalRepeatedWords: 0,
  totalOccurrences: 0,
}

export function BookWorkspaceView({
  book,
  allBooks,
  settings,
  activeTab,
  focusMode,
  initialWikiEntryId,
  onClearInitialWikiEntry,
  onChangeTab,
  onToggleFocusMode,
  onBack: _onBack,
  onEdit: _onEdit,
  onHistory,
  onOpen3D,
  onOpenFlipReader,
}: BookWorkspaceViewProps) {
  void _onBack
  void _onEdit
  const chaptersQuery = useLiveQuery(
    async () => {
      const list = await db.chapters.where('bookId').equals(book.id).toArray()
      return list.sort((a, b) => a.order - b.order)
    },
    [book.id],
  )
  const chapters = useMemo(() => chaptersQuery ?? [], [chaptersQuery])
  const chaptersLoaded = chaptersQuery !== undefined

  const relatedBookIds = useMemo(() => {
    if (!book.universeGroupId) return [book.id]
    const ids = allBooks
      .filter((b) => b.universeGroupId === book.universeGroupId)
      .map((b) => b.id)
    return ids.length > 0 ? ids : [book.id]
  }, [allBooks, book.id, book.universeGroupId])

  const universeRawQuery = useLiveQuery(
    async () => {
      const list = await db.universeEntries
        .where('bookId')
        .anyOf(relatedBookIds)
        .toArray()
      return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    },
    [relatedBookIds.join('|')],
    [],
  )
  const universeEntries = useMemo(
    () => (universeRawQuery ?? []).filter((e) => !e.deletedAt),
    [universeRawQuery],
  )
  const trashedUniverseEntries = useMemo(
    () => (universeRawQuery ?? []).filter((e) => Boolean(e.deletedAt)),
    [universeRawQuery],
  )

  const universeAssetsQuery = useLiveQuery(
    async () => {
      if (activeTab !== 'universe') return []
      const list = await db.universeAssets
        .where('bookId')
        .anyOf(relatedBookIds)
        .toArray()
      return list.sort((a, b) => b.createdAt - a.createdAt)
    },
    [relatedBookIds.join('|'), activeTab === 'universe'],
    [],
  )
  const universeAssets = useMemo(
    () => universeAssetsQuery ?? [],
    [universeAssetsQuery],
  )

  const plotBoardQuery = useLiveQuery(
    async () => {
      if (activeTab !== 'plotboard' && activeTab !== 'overview') return null
      return (await db.plotBoards.get(book.id)) ?? null
    },
    [book.id, activeTab === 'plotboard' || activeTab === 'overview'],
  )

  const fantasyMapQuery = useLiveQuery(
    async () => {
      if (activeTab !== 'maps' && activeTab !== 'overview') return null
      return (await db.fantasyMaps.get(book.id)) ?? null
    },
    [book.id, activeTab === 'maps' || activeTab === 'overview'],
  )

  const typesettingQuery = useLiveQuery(
    async () => {
      if (activeTab !== 'typesetting') return null
      return (await db.typesettingConfigs.get(book.id)) ?? null
    },
    [book.id, activeTab === 'typesetting'],
  )

  const coverDesignQuery = useLiveQuery(
    async () => {
      if (activeTab !== 'typesetting') return null
      return (await db.coverDesigns.get(book.id)) ?? null
    },
    [book.id, activeTab === 'typesetting'],
  )

  const recentActivity = useLiveQuery(
    async () => {
      if (activeTab !== 'overview') return []
      const items = await db.activities
        .where('bookId')
        .equals(book.id)
        .toArray()
      return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 6)
    },
    [book.id, activeTab === 'overview'],
    [],
  )

  const editorPrefs = useMemo(
    () => resolveEditorPrefs(settings),
    [settings],
  )

  const [versionsOpen, setVersionsOpen] = useState(false)
  const [mobileDrawer, setMobileDrawer] = useState<'chapters' | 'right' | null>(
    null,
  )
  const [editorRevisionKey, setEditorRevisionKey] = useState(0)
  const [focusedWikiEntryId, setFocusedWikiEntryId] = useState<string | null>(
    null,
  )
  const [repetitionReport, setRepetitionReport] =
    useState<RepetitionReport>(EMPTY_REPORT)
  const [continuityIssues, setContinuityIssues] = useState<
    ContinuityIssue[] | null
  >(null)
  const [activeRepetitionWord, setActiveRepetitionWord] = useState<string | null>(
    null,
  )
  const [ignoredWords, setIgnoredWords] = useState<string[]>([])
  const [importing, setImporting] = useState(false)
  const [importFeedback, setImportFeedback] = useState<{
    kind: 'ok' | 'error'
    text: string
  } | null>(null)

  const jumpFnRef = useRef<((normalized: string) => void) | null>(null)
  const autoSeededBooksRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!chaptersLoaded) return
    if (chapters.length > 0) return
    if (autoSeededBooksRef.current.has(book.id)) return
    autoSeededBooksRef.current.add(book.id)
    void ensureFirstChapter(book.id)
  }, [chaptersLoaded, chapters.length, book.id])

  const storedActiveChapterId = settings.activeChapterByBook?.[book.id] ?? null
  const activeChapter = useMemo(() => {
    if (chapters.length === 0) return null
    return (
      chapters.find((ch) => ch.id === storedActiveChapterId) ?? chapters[0]
    )
  }, [chapters, storedActiveChapterId])

  const activeChapterIndex = useMemo(() => {
    if (!activeChapter) return 0
    return Math.max(
      0,
      chapters.findIndex((c) => c.id === activeChapter.id),
    )
  }, [chapters, activeChapter])

  const otherChaptersStats = useMemo(() => {
    let words = 0
    let pages = 0
    for (const ch of chapters) {
      if (ch.id === activeChapter?.id) continue
      words += ch.wordCount
      pages += estimatePages16x23(
        extractParagraphsFromHtml(ch.contentHtml),
        editorPrefs.fontSize,
        editorPrefs.lineHeight,
      )
    }
    return { words, pages }
  }, [chapters, activeChapter?.id, editorPrefs.fontSize, editorPrefs.lineHeight])

  const totalBookPages = useMemo(() => {
    return chapters.reduce(
      (sum, ch) =>
        sum +
        estimatePages16x23(
          extractParagraphsFromHtml(ch.contentHtml),
          editorPrefs.fontSize,
          editorPrefs.lineHeight,
        ),
      0,
    )
  }, [chapters, editorPrefs.fontSize, editorPrefs.lineHeight])
  void formatEstimatedPages
  void totalBookPages

  const handleChangePrefs = useCallback((patch: Partial<EditorPreferences>) => {
    void updateEditorPrefs(patch)
  }, [])

  const handleSaveContent = useCallback(
    async (chapterId: string, html: string, words: number) => {
      await saveChapterContent(chapterId, html, words)
    },
    [],
  )

  const handleSelectChapter = (chapterId: string) => {
    setActiveRepetitionWord(null)
    setContinuityIssues(null)
    setMobileDrawer(null)
    void setActiveChapterForBook(book.id, chapterId)
  }

  const handleCreateChapter = () => {
    void createChapter(book.id)
  }

  const handleImportDocx = async (file: File) => {
    setImporting(true)
    setImportFeedback(null)
    try {
      const drafts = await parseDocxFile(file)
      const created = await importChaptersIntoBook(book.id, drafts, file.name)
      const totalImportedWords = created.reduce((sum, c) => sum + c.wordCount, 0)
      setImportFeedback({
        kind: 'ok',
        text: `${created.length} capítulo(s) importado(s) (${totalImportedWords.toLocaleString('pt-BR')} palavras).`,
      })
      setActiveRepetitionWord(null)
      onChangeTab('manuscript')
    } catch (err) {
      setImportFeedback({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Não foi possível importar o arquivo .docx.',
      })
    } finally {
      setImporting(false)
    }
  }

  const handleSelectRepetitionWord = (normalized: string) => {
    setActiveRepetitionWord(normalized)
    if (!editorPrefs.repetitionHighlight) {
      void updateEditorPrefs({ repetitionHighlight: true })
    }
    jumpFnRef.current?.(normalized)
  }

  const handleCheckContinuity = () => {
    if (!activeChapter) return
    const issues = checkChapterContinuity(
      activeChapter.contentHtml,
      universeEntries,
    )
    setContinuityIssues(issues)
  }

  const handleOpenUniverseEntry = (entryId: string) => {
    setMobileDrawer(null)
    setFocusedWikiEntryId(entryId)
    onChangeTab('universe')
  }

  const handleOpenChapterFromNovels = (chapterId: string) => {
    void setActiveChapterForBook(book.id, chapterId)
    onChangeTab('manuscript')
  }

  const handleRegisterJump = useCallback((fn: (normalized: string) => void) => {
    jumpFnRef.current = fn
  }, [])

  const progress = getBookProgressPercent(book.currentWords, book.targetWords)
  const remaining = Math.max(0, book.targetWords - book.currentWords)
  const statusMeta = BOOK_STATUS_META[book.status]

  if (focusMode && activeTab === 'manuscript' && activeChapter) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-4xl flex-col justify-center">
        <ManuscriptEditor
          key={`${activeChapter.id}-${editorRevisionKey}`}
          book={book}
          chapter={activeChapter}
          chapterIndex={activeChapterIndex}
          otherChaptersWords={otherChaptersStats.words}
          otherChaptersPages={otherChaptersStats.pages}
          editorPrefs={editorPrefs}
          universeEntries={universeEntries}
          dailyWritingWords={settings.dailyWritingWords}
          focusMode
          ignoredWords={ignoredWords}
          activeRepetitionWord={activeRepetitionWord}
          onChangePrefs={handleChangePrefs}
          onSaveContent={handleSaveContent}
          onRenameChapter={(id, title) => void renameChapter(id, title)}
          onToggleFocusMode={onToggleFocusMode}
          onOpenUniverseEntry={handleOpenUniverseEntry}
          onRepetitionReport={setRepetitionReport}
          onRegisterJump={handleRegisterJump}
        />
      </div>
    )
  }

  const effectiveFocusedWikiId = focusedWikiEntryId ?? initialWikiEntryId ?? null
  const isEdgeToEdge = activeTab === 'manuscript' || activeTab === 'novels'

  return (
    <div className={isEdgeToEdge ? 'w-full' : 'mx-auto max-w-[1540px] space-y-4 px-4 py-4 sm:px-6'}>
      {/* Feedback global de importação .docx */}
      {importFeedback ? (
        <div
          role="status"
          className="m-3 flex items-center justify-between rounded-xl border px-4 py-2 text-xs"
          style={{
            backgroundColor: 'var(--surface-elevated)',
            borderColor:
              importFeedback.kind === 'ok'
                ? 'var(--badge-success)'
                : 'var(--badge-danger)',
            color:
              importFeedback.kind === 'ok'
                ? 'var(--badge-success)'
                : 'var(--badge-danger)',
          }}
        >
          <span>{importFeedback.text}</span>
          <button
            type="button"
            onClick={() => setImportFeedback(null)}
            className="underline"
          >
            Fechar
          </button>
        </div>
      ) : null}

      {/* ABA: MANUSCRITO (3 Colunas Edge-to-Edge) */}
      {activeTab === 'manuscript' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[188px_minmax(0,1fr)] xl:grid-cols-[192px_minmax(0,1fr)_242px] 2xl:grid-cols-[206px_minmax(0,1fr)_264px]">
          <div className="hidden lg:block">
            <ChapterSidebar
              chapters={chapters}
              activeChapterId={activeChapter?.id ?? null}
              editorPrefs={editorPrefs}
              importing={importing}
              onSelectChapter={handleSelectChapter}
              onCreateChapter={handleCreateChapter}
              onRenameChapter={(id, title) => void renameChapter(id, title)}
              onReorderChapters={(ids) => void reorderChapters(book.id, ids)}
              onDeleteChapter={(id) => void deleteChapter(id)}
              onImportDocx={(file) => void handleImportDocx(file)}
            />
          </div>

          {activeChapter ? (
            <ManuscriptEditor
              key={`${activeChapter.id}-${editorRevisionKey}`}
              book={book}
              chapter={activeChapter}
              chapterIndex={activeChapterIndex}
              otherChaptersWords={otherChaptersStats.words}
              otherChaptersPages={otherChaptersStats.pages}
              editorPrefs={editorPrefs}
              universeEntries={universeEntries}
              dailyWritingWords={settings.dailyWritingWords}
              focusMode={false}
              ignoredWords={ignoredWords}
              activeRepetitionWord={activeRepetitionWord}
              onChangePrefs={handleChangePrefs}
              onSaveContent={handleSaveContent}
              onRenameChapter={(id, title) => void renameChapter(id, title)}
              onToggleFocusMode={onToggleFocusMode}
              onOpenUniverseEntry={handleOpenUniverseEntry}
              onRepetitionReport={setRepetitionReport}
              onRegisterJump={handleRegisterJump}
              onOpenChaptersDrawer={() => setMobileDrawer('chapters')}
              onOpenRightDrawer={() => setMobileDrawer('right')}
            />
          ) : (
            <div className="flex h-[calc(100dvh-2rem)] items-center justify-center p-8 text-center">
              <p className="font-display text-2xl" style={{ color: 'var(--ink-secondary)' }}>
                Preparando primeiro capítulo...
              </p>
            </div>
          )}

          {activeChapter ? (
            <div className="hidden xl:block">
              <ManuscriptRightRail
                key={activeChapter.id}
                book={book}
                chapter={activeChapter}
                report={repetitionReport}
                highlightEnabled={editorPrefs.repetitionHighlight}
                minLength={editorPrefs.repetitionMinLength}
                activeWord={activeRepetitionWord}
                ignoredWords={ignoredWords}
                continuityIssues={continuityIssues}
                onToggleHighlight={() =>
                  handleChangePrefs({
                    repetitionHighlight: !editorPrefs.repetitionHighlight,
                  })
                }
                onChangeMinLength={(len) =>
                  handleChangePrefs({ repetitionMinLength: len })
                }
                onSelectWord={handleSelectRepetitionWord}
                onIgnoreWord={(word) =>
                  setIgnoredWords((prev) =>
                    prev.includes(word) ? prev : [...prev, word],
                  )
                }
                onResetIgnored={() => setIgnoredWords([])}
                onCheckContinuity={handleCheckContinuity}
                onOpenEntryPill={handleOpenUniverseEntry}
                onOpenVersions={() => setVersionsOpen(true)}
              />
            </div>
          ) : null}

          {mobileDrawer === 'chapters' ? (
            <div
              className="fixed inset-0 z-50 flex lg:hidden"
              style={{ backgroundColor: 'rgba(0,0,0,0.62)' }}
              role="dialog"
              aria-modal="true"
              aria-label="Capítulos"
            >
              <div
                className="flex h-full w-[min(290px,86vw)] flex-col shadow-2xl"
                style={{ backgroundColor: 'var(--surface-sidebar)' }}
              >
                <div
                  className="flex items-center justify-between border-b px-3 py-2"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <span
                    className="text-[10px] font-semibold tracking-[0.18em] uppercase"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    Capítulos
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileDrawer(null)}
                    aria-label="Fechar capítulos"
                    className="rounded p-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="min-h-0 flex-1">
                  <ChapterSidebar
                    chapters={chapters}
                    activeChapterId={activeChapter?.id ?? null}
                    editorPrefs={editorPrefs}
                    importing={importing}
                    inDrawer
                    onSelectChapter={handleSelectChapter}
                    onCreateChapter={() => {
                      handleCreateChapter()
                      setMobileDrawer(null)
                    }}
                    onRenameChapter={(id, title) => void renameChapter(id, title)}
                    onReorderChapters={(ids) => void reorderChapters(book.id, ids)}
                    onDeleteChapter={(id) => void deleteChapter(id)}
                    onImportDocx={(file) => {
                      setMobileDrawer(null)
                      void handleImportDocx(file)
                    }}
                  />
                </div>
              </div>
              <button
                type="button"
                className="flex-1"
                aria-label="Fechar painel de capítulos"
                onClick={() => setMobileDrawer(null)}
              />
            </div>
          ) : null}

          {mobileDrawer === 'right' && activeChapter ? (
            <div
              className="fixed inset-0 z-50 flex justify-end xl:hidden"
              style={{ backgroundColor: 'rgba(0,0,0,0.62)' }}
              role="dialog"
              aria-modal="true"
              aria-label="Notas e revisão"
            >
              <button
                type="button"
                className="flex-1"
                aria-label="Fechar painel de notas e revisão"
                onClick={() => setMobileDrawer(null)}
              />
              <div
                className="flex h-full w-[min(320px,90vw)] flex-col shadow-2xl"
                style={{ backgroundColor: 'var(--surface-sidebar)' }}
              >
                <div
                  className="flex items-center justify-between border-b px-3 py-2"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <span
                    className="text-[10px] font-semibold tracking-[0.18em] uppercase"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    Notas & Revisão
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileDrawer(null)}
                    aria-label="Fechar notas e revisão"
                    className="rounded p-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="min-h-0 flex-1">
                  <ManuscriptRightRail
                    key={`drawer-${activeChapter.id}`}
                    book={book}
                    chapter={activeChapter}
                    report={repetitionReport}
                    highlightEnabled={editorPrefs.repetitionHighlight}
                    minLength={editorPrefs.repetitionMinLength}
                    activeWord={activeRepetitionWord}
                    ignoredWords={ignoredWords}
                    continuityIssues={continuityIssues}
                    inDrawer
                    onToggleHighlight={() =>
                      handleChangePrefs({
                        repetitionHighlight: !editorPrefs.repetitionHighlight,
                      })
                    }
                    onChangeMinLength={(len) =>
                      handleChangePrefs({ repetitionMinLength: len })
                    }
                    onSelectWord={(normalized) => {
                      handleSelectRepetitionWord(normalized)
                      setMobileDrawer(null)
                    }}
                    onIgnoreWord={(word) =>
                      setIgnoredWords((prev) =>
                        prev.includes(word) ? prev : [...prev, word],
                      )
                    }
                    onResetIgnored={() => setIgnoredWords([])}
                    onCheckContinuity={handleCheckContinuity}
                    onOpenEntryPill={handleOpenUniverseEntry}
                    onOpenVersions={() => {
                      setMobileDrawer(null)
                      setVersionsOpen(true)
                    }}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {versionsOpen && activeChapter ? (
            <Suspense fallback={null}>
              <ChapterVersionsModal
                chapter={activeChapter}
                onClose={() => setVersionsOpen(false)}
                onRestored={() => {
                  setEditorRevisionKey((n) => n + 1)
                  setVersionsOpen(false)
                }}
              />
            </Suspense>
          ) : null}
        </div>
      ) : null}

      {/* ABA: UNIVERSO (Wiki) */}
      {activeTab === 'universe' ? (
        <Suspense fallback={<TabFallback label="Carregando Universo..." />}>
          <UniverseWikiView
            book={book}
            allBooks={allBooks}
            chapters={chapters}
            entries={universeEntries}
            trashedEntries={trashedUniverseEntries}
            assets={universeAssets}
            focusedEntryId={effectiveFocusedWikiId}
            onClearFocus={() => {
              setFocusedWikiEntryId(null)
              onClearInitialWikiEntry?.()
            }}
          />
        </Suspense>
      ) : null}

      {/* ABA: ENREDO (React Flow) */}
      {activeTab === 'plotboard' ? (
        plotBoardQuery !== undefined ? (
          <Suspense fallback={<TabFallback label="Carregando quadro de enredo..." />}>
            <PlotBoardView
              bookId={book.id}
              record={plotBoardQuery ?? undefined}
              universeEntries={universeEntries}
              onOpenUniverseEntry={handleOpenUniverseEntry}
            />
          </Suspense>
        ) : (
          <TabFallback label="Carregando quadro de enredo..." />
        )
      ) : null}

      {/* ABA: MAPAS (React Konva) */}
      {activeTab === 'maps' ? (
        fantasyMapQuery !== undefined ? (
          <Suspense fallback={<TabFallback label="Carregando mapa..." />}>
            <MapEditorView
              key={book.id}
              bookId={book.id}
              bookTitle={book.title}
              record={fantasyMapQuery ?? undefined}
              universeEntries={universeEntries}
              onOpenUniverseEntry={handleOpenUniverseEntry}
            />
          </Suspense>
        ) : (
          <TabFallback label="Carregando mapa..." />
        )
      ) : null}

      {/* ABA: NOVELS (Multi-Idioma / Wattpad / Spirit) */}
      {activeTab === 'novels' ? (
        <Suspense fallback={<TabFallback label="Carregando Novels..." />}>
          <NovelsExportView
            book={book}
            chapters={chapters}
            onOpenChapterInManuscript={handleOpenChapterFromNovels}
          />
        </Suspense>
      ) : null}

      {/* ABA: DIAGRAMAÇÃO & EXPORTAÇÃO (PDF / EPUB / Capa Canva) */}
      {activeTab === 'typesetting' ? (
        typesettingQuery !== undefined && coverDesignQuery !== undefined ? (
          <Suspense fallback={<TabFallback label="Carregando estúdio de diagramação..." />}>
            <TypesettingStudioView
              key={book.id}
              book={book}
              chapters={chapters}
              storedConfig={typesettingQuery ?? undefined}
              storedCoverDesign={coverDesignQuery ?? undefined}
              onOpen3D={onOpen3D}
              onOpenFlipReader={onOpenFlipReader}
            />
          </Suspense>
        ) : (
          <div className="studio-panel flex min-h-[420px] items-center justify-center rounded-2xl border p-8">
            <p className="font-display text-2xl" style={{ color: 'var(--ink-secondary)' }}>
              Carregando estúdio de diagramação...
            </p>
          </div>
        )
      ) : null}

      {/* ABA: VISÃO GERAL */}
      {activeTab === 'overview' ? (
        <div className="space-y-8">
          <section className="studio-panel grid gap-6 rounded-2xl border p-6 md:grid-cols-[200px_1fr]">
            <div className="flex justify-center md:justify-start">
              <BookCoverCanvas
                title={book.title}
                subtitle={book.subtitle}
                author={book.author}
                genre={book.genre}
                cover={book.cover}
                width={192}
                height={288}
              />
            </div>

            <div className="flex flex-col justify-between gap-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    {book.genre}
                  </span>
                  <span
                    className="font-mono-meta text-xs font-medium"
                    style={{ color: statusMeta.colorVar }}
                  >
                    • {statusMeta.label}
                  </span>
                </div>

                <h2
                  className="font-display mt-2 text-4xl font-semibold leading-tight"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {book.title}
                </h2>
                {book.subtitle ? (
                  <p
                    className="font-editorial mt-1 text-base italic"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {book.subtitle}
                  </p>
                ) : null}
                <p
                  className="mt-1 text-sm font-medium"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  por {book.author}
                </p>

                {book.synopsis ? (
                  <p
                    className="font-editorial mt-4 max-w-2xl text-sm leading-relaxed"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {book.synopsis}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div
                    className="rounded-xl border px-3.5 py-2.5"
                    style={{
                      backgroundColor: 'var(--surface-input)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <span
                      className="text-[10px] uppercase tracking-wider"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      Palavras
                    </span>
                    <p
                      className="font-mono-meta mt-0.5 text-lg font-semibold"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {book.currentWords.toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <div
                    className="rounded-xl border px-3.5 py-2.5"
                    style={{
                      backgroundColor: 'var(--surface-input)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <span
                      className="text-[10px] uppercase tracking-wider"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      Meta restante
                    </span>
                    <p
                      className="font-mono-meta mt-0.5 text-lg font-semibold"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {remaining.toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <div
                    className="col-span-2 rounded-xl border px-3.5 py-2.5 sm:col-span-1"
                    style={{
                      backgroundColor: 'var(--surface-input)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <span
                      className="flex items-center gap-1 text-[10px] uppercase tracking-wider"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      <Clock className="h-3 w-3" />
                      Tempo de escrita
                    </span>
                    <p
                      className="font-mono-meta mt-0.5 text-lg font-semibold"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {formatWritingDuration(book.totalWritingMinutes)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex-1">
                    <div className="mb-1 flex justify-between text-xs">
                      <span style={{ color: 'var(--ink-secondary)' }}>
                        Progresso ({book.targetWords.toLocaleString('pt-BR')} palavras)
                      </span>
                      <span
                        className="font-mono-meta font-semibold"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        {progress}%
                      </span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: 'var(--border-subtle)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${progress}%`,
                          backgroundColor: 'var(--accent-primary)',
                        }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onHistory(book)}
                    className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--ink-on-accent)',
                    }}
                  >
                    <TrendingUp className="h-3.5 w-3.5" />
                    Registrar progresso
                  </button>
                </div>
              </div>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
            <section className="space-y-3">
              <h2
                className="font-display text-2xl font-semibold"
                style={{ color: 'var(--ink-primary)' }}
              >
                Resumo do Universo e Enredo
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => onChangeTab('universe')}
                  className="studio-panel rounded-xl border p-4 text-left transition-colors hover:opacity-90"
                >
                  <span className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                    Fichas no Universo
                  </span>
                  <p className="font-display mt-1 text-3xl font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    {universeEntries.length}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTab('plotboard')}
                  className="studio-panel rounded-xl border p-4 text-left transition-colors hover:opacity-90"
                >
                  <span className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                    Cartões no Enredo
                  </span>
                  <p className="font-display mt-1 text-3xl font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    {plotBoardQuery?.nodes.length ?? 0}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTab('maps')}
                  className="studio-panel rounded-xl border p-4 text-left transition-colors hover:opacity-90"
                >
                  <span className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                    Marcadores no Mapa
                  </span>
                  <p className="font-display mt-1 text-3xl font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    {fantasyMapQuery?.stamps.length ?? 0}
                  </p>
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-1">
                {ROADMAP_MODULES.map((mod) => {
                  const Icon = mod.icon
                  return (
                    <div
                      key={mod.title}
                      className="studio-panel flex items-start gap-4 rounded-xl border p-4"
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-primary)',
                        }}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3
                            className="text-sm font-semibold"
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {mod.title}
                          </h3>
                          <span
                            className="font-mono-meta rounded-full border px-2 py-0.5 text-[10px]"
                            style={{
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--ink-muted)',
                            }}
                          >
                            {mod.phase}
                          </span>
                        </div>
                        <p
                          className="mt-1 text-xs leading-relaxed"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {mod.desc}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="studio-panel rounded-2xl border p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2
                  className="flex items-center gap-1.5 text-sm font-semibold"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <History
                    className="h-4 w-4"
                    style={{ color: 'var(--accent-primary)' }}
                  />
                  Atividade recente
                </h2>
                <button
                  type="button"
                  onClick={() => onHistory(book)}
                  className="text-xs font-medium hover:underline"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  Ver tudo
                </button>
              </div>
              <ol className="space-y-3">
                {recentActivity.map((item) => (
                  <li
                    key={item.id ?? `${item.bookId}-${item.timestamp}`}
                    className="border-l-2 pl-3"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {item.message}
                    </p>
                    <span
                      className="font-mono-meta mt-0.5 block text-[10px]"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {formatFullDateTime(item.timestamp)}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  )
}
