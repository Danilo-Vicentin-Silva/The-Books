import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Archive,
  Bell,
  BookOpen,
  Box,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  History,
  Maximize2,
  Palette,
  Pin,
  Plus,
  Quote,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { db } from '@/db/database'
import {
  exportStudioBackup,
  importStudioBackup,
  toggleBookPin,
  updateBookQuickMeta,
  updateSettings,
} from '@/db/repositories'
import { BookCoverCanvas } from '@/features/covers/BookCoverCanvas'
import { AllProjectsModal } from '@/features/library/AllProjectsModal'
import { HomeBook3DStage } from '@/features/library/HomeBook3DStage'
import {
  formatRelativeDate,
  getBookProgressPercent,
} from '@/features/library/libraryMeta'
import { SkinPopover } from '@/features/skins/SkinPopover'
import type { AppSettings, Book, StudioBackupPayload } from '@/types/studio'

const DAILY_QUOTES: ReadonlyArray<{ text: string; author: string }> = [
  {
    text: 'Liberdade é pouco. O que eu desejo ainda não tem nome.',
    author: 'Clarice Lispector',
  },
  {
    text: 'Escrever é procurar entender, é procurar reproduzir o irreproduzível.',
    author: 'Clarice Lispector',
  },
  {
    text: 'Um leitor vive mil vidas antes de morrer. Quem nunca lê vive apenas uma.',
    author: 'George R. R. Martin',
  },
  {
    text: 'Não espere por inspiração. Ela chega enquanto você trabalha na página.',
    author: 'Jack London',
  },
  {
    text: 'A verdadeira viagem de descoberta não está em buscar novas paisagens, mas em ter novos olhos.',
    author: 'Marcel Proust',
  },
]

interface LibraryViewProps {
  books: Book[]
  settings: AppSettings
  onCreateNew: () => void
  onOpenBook: (book: Book, initialTab?: 'manuscript' | 'typesetting') => void
  onEditBook: (book: Book) => void
  onOpenHistory: (book: Book | null) => void
  onDeleteBook: (book: Book) => void
  onOpen3D: (book: Book) => void
  onOpenSearch: () => void
  onOpenMusic: () => void
}

function formatShortDate(ts: number | null): string {
  if (!ts) return '—'
  return new Date(ts).toLocaleDateString('pt-BR')
}

export function LibraryView({
  books,
  settings,
  onCreateNew,
  onOpenBook,
  onEditBook,
  onOpenHistory,
  onDeleteBook,
  onOpen3D,
  onOpenSearch,
  onOpenMusic,
}: LibraryViewProps) {
  const importRef = useRef<HTMLInputElement | null>(null)
  const [search, setSearch] = useState('')
  const [skinOpen, setSkinOpen] = useState(false)
  const [allProjectsOpen, setAllProjectsOpen] = useState(false)
  const [quoteIdx, setQuoteIdx] = useState(0)
  const [progressPage, setProgressPage] = useState(0)
  const [quickModal, setQuickModal] = useState<
    null | { kind: 'rename' | 'goal' | 'tagline'; value: string }
  >(null)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  )

  const allChapters = useLiveQuery(() => db.chapters.toArray(), [], [])
  const allEntries = useLiveQuery(() => db.universeEntries.toArray(), [], [])
  const allPlotBoards = useLiveQuery(() => db.plotBoards.toArray(), [], [])
  const allMaps = useLiveQuery(() => db.fantasyMaps.toArray(), [], [])
  const coverDesigns = useLiveQuery(() => db.coverDesigns.toArray(), [], [])
  const recentActivities = useLiveQuery(
    () => db.activities.orderBy('timestamp').reverse().limit(5).toArray(),
    [],
    [],
  )

  const chapterCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const ch of allChapters) {
      counts[ch.bookId] = (counts[ch.bookId] ?? 0) + 1
    }
    return counts
  }, [allChapters])

  const entryCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const entry of allEntries) {
      if (entry.deletedAt) continue
      counts[entry.bookId] = (counts[entry.bookId] ?? 0) + 1
    }
    return counts
  }, [allEntries])

  const sceneCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const board of allPlotBoards) {
      counts[board.bookId] = board.nodes.length
    }
    return counts
  }, [allPlotBoards])

  const activeEntries = useMemo(
    () => allEntries.filter((e) => !e.deletedAt),
    [allEntries],
  )
  const characterCount = useMemo(
    () => activeEntries.filter((e) => e.category === 'personagem').length,
    [activeEntries],
  )

  const sortedBooks = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = books.filter(
      (b) =>
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.genre.toLowerCase().includes(q),
    )
    return [...filtered].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
      return (b.lastOpenedAt ?? b.updatedAt) - (a.lastOpenedAt ?? a.updatedAt)
    })
  }, [books, search])

  const selectedBook = useMemo(() => {
    if (books.length === 0) return null
    if (settings.featuredBookId) {
      const found = books.find((b) => b.id === settings.featuredBookId)
      if (found) return found
    }
    return sortedBooks[0] ?? books[0]
  }, [books, settings.featuredBookId, sortedBooks])

  const selectedCoverDesign = useMemo(
    () =>
      selectedBook
        ? coverDesigns.find((c) => c.bookId === selectedBook.id)
        : undefined,
    [coverDesigns, selectedBook],
  )

  const recentFour = useMemo(() => sortedBooks.slice(0, 4), [sortedBooks])
  const extraCount = Math.max(0, sortedBooks.length - 4)

  const totalWords = useMemo(
    () => books.reduce((sum, b) => sum + b.currentWords, 0),
    [books],
  )
  const totalTarget = useMemo(
    () => books.reduce((sum, b) => sum + b.targetWords, 0),
    [books],
  )
  const booksWithGoal = useMemo(
    () => books.filter((b) => b.targetWords > 0).length,
    [books],
  )
  const overallProgress = getBookProgressPercent(totalWords, totalTarget)

  const booksPerPage = 4
  const totalProgressPages = Math.max(1, Math.ceil(books.length / booksPerPage))
  const safeProgressPage = Math.min(progressPage, totalProgressPages - 1)
  const progressSlice = books.slice(
    safeProgressPage * booksPerPage,
    safeProgressPage * booksPerPage + booksPerPage,
  )

  const quote = DAILY_QUOTES[quoteIdx % DAILY_QUOTES.length]

  const selectBook = (book: Book) => {
    void updateSettings({ featuredBookId: book.id })
  }

  const handleBackupSingle = async () => {
    try {
      const payload = await exportStudioBackup()
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `thebooks-arca-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      setNotice({ kind: 'ok', text: 'Backup salvo na Arca (JSON baixado).' })
    } catch {
      setNotice({ kind: 'error', text: 'Falha ao gerar backup local.' })
    }
  }

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text()) as StudioBackupPayload
      const count = await importStudioBackup(parsed)
      setNotice({ kind: 'ok', text: `${count} livro(s) restaurado(s).` })
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Arquivo inválido.',
      })
    }
  }

  const handleCommitQuickModal = async () => {
    if (!selectedBook || !quickModal) return
    if (quickModal.kind === 'rename' && quickModal.value.trim()) {
      await updateBookQuickMeta(selectedBook.id, { title: quickModal.value.trim() })
    } else if (quickModal.kind === 'goal') {
      const num = Number(quickModal.value)
      if (Number.isFinite(num) && num >= 100) {
        await updateBookQuickMeta(selectedBook.id, { targetWords: Math.round(num) })
      }
    } else if (quickModal.kind === 'tagline') {
      await updateBookQuickMeta(selectedBook.id, { tagline: quickModal.value.trim() })
    }
    setQuickModal(null)
  }

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {})
    } else {
      void document.exitFullscreen?.().catch(() => {})
    }
  }

  // Gauge SVG math
  const r = 24
  const circ = 2 * Math.PI * r
  const offset = circ - (overallProgress / 100) * circ

  return (
    <div className="relative min-h-[calc(100vh-2rem)] overflow-x-hidden">
      {/* Fundo Panorâmico Atmosférico Offline (silhuetas de floresta & ruína sob névoa) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <svg
          viewBox="0 0 1440 860"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full opacity-[0.26]"
          style={{ color: 'var(--accent-primary)' }}
        >
          <defs>
            <radialGradient id="lib-mist-sun" cx="62%" cy="22%" r="54%">
              <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.32" />
              <stop offset="55%" stopColor="var(--surface-canvas)" stopOpacity="0.06" />
              <stop offset="100%" stopColor="var(--surface-canvas)" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="lib-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--surface-canvas)" stopOpacity="0" />
              <stop offset="100%" stopColor="var(--surface-canvas)" stopOpacity="0.96" />
            </linearGradient>
          </defs>
          <rect width="1440" height="860" fill="url(#lib-mist-sun)" />
          <path
            d="M0 640 Q180 540 360 610 T740 570 T1120 620 T1440 560 L1440 860 L0 860 Z"
            fill="currentColor"
            fillOpacity="0.08"
          />
          <path
            d="M960 590 L960 390 L995 390 L995 355 L1035 355 L1035 390 L1085 390 L1085 340 L1115 315 L1145 340 L1145 590 Z"
            fill="currentColor"
            fillOpacity="0.11"
          />
          <path
            d="M1010 590 V495 Q1045 450 1080 495 V590 Z"
            fill="var(--surface-canvas)"
            fillOpacity="0.55"
          />
          <path
            d="M0 710 Q280 650 560 720 T1160 690 T1440 710 L1440 860 L0 860 Z"
            fill="url(#lib-fade)"
          />
        </svg>
      </div>

      <div className="starfield-bg relative z-10 mx-auto max-w-[1480px] space-y-5 px-4 py-4 sm:px-6">
        {/* Topo da Biblioteca */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {/* Emblema SVG Editorial */}
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              <svg viewBox="0 0 40 40" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.3">
                <circle cx="20" cy="20" r="14" strokeOpacity="0.5" />
                <path d="M20 4 L22 10 L20 12 L18 10 Z" fill="currentColor" />
                <path d="M20 36 L22 30 L20 28 L18 30 Z" fill="currentColor" />
                <path d="M4 20 L10 18 L12 20 L10 22 Z" fill="currentColor" />
                <path d="M36 20 L30 18 L28 20 L30 22 Z" fill="currentColor" />
                <path d="M11 20 Q20 11 29 20 Q20 29 11 20 Z" />
                <circle cx="20" cy="20" r="3" fill="currentColor" />
              </svg>
            </div>
            <div>
              <h1
                className="font-display text-3xl font-semibold tracking-[0.14em] uppercase leading-none sm:text-4xl"
                style={{ color: 'var(--ink-primary)' }}
              >
                Biblioteca
              </h1>
              <p
                className="font-editorial mt-1 text-xs italic"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Seus mundos. Suas histórias. Seu legado.
              </p>
            </div>
          </div>

          {/* Orbe orbital de Música no centro (visível em telas largas) */}
          <button
            type="button"
            onClick={onOpenMusic}
            title="Ecos Universais — acenda uma estrela"
            aria-label="Abrir Ecos Universais"
            className="hidden h-10 w-10 items-center justify-center rounded-full border transition-transform hover:scale-110 xl:flex"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.2">
              <circle cx="14" cy="14" r="9" strokeOpacity="0.45" />
              <ellipse cx="14" cy="14" rx="12" ry="4.5" transform="rotate(-24 14 14)" />
              <circle cx="14" cy="14" r="2" fill="currentColor" />
            </svg>
          </button>

          {/* Barra direita: Busca + ícones rápidos + ABRIR PROJETO + + NOVO PROJETO */}
          <div className="relative flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                style={{ color: 'var(--ink-muted)' }}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && search.trim()) onOpenSearch()
                }}
                placeholder="Buscar por título ou autor..."
                className="glass-card w-44 rounded-lg border py-1.5 pr-2.5 pl-8 text-[11px] outline-none sm:w-52"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
            </div>

            <input
              ref={importRef}
              type="file"
              accept="application/json"
              onChange={(e) => void handleImport(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => onOpenHistory(null)}
              title="Atividades recentes"
              aria-label="Ver histórico"
              className="glass-card rounded-lg border p-1.5 transition-opacity hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
            >
              <Bell className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              title="Importar backup JSON"
              aria-label="Importar backup"
              className="glass-card rounded-lg border p-1.5 transition-opacity hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
            >
              <Upload className="h-3.5 w-3.5" />
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setSkinOpen((p) => !p)}
                title="Trocar skin"
                aria-label="Trocar skin"
                aria-expanded={skinOpen}
                className="glass-card rounded-lg border p-1.5 transition-colors"
                style={{
                  borderColor: skinOpen ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: skinOpen ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                }}
              >
                <Palette className="h-3.5 w-3.5" />
              </button>
              {skinOpen ? (
                <div className="absolute top-full right-0 z-50 mt-2">
                  <SkinPopover
                    activeSkin={settings.activeSkin}
                    onClose={() => setSkinOpen(false)}
                  />
                </div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={toggleFullscreen}
              title="Tela cheia"
              aria-label="Tela cheia"
              className="glass-card rounded-lg border p-1.5 transition-opacity hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setAllProjectsOpen(true)}
              className="glass-card flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[10.5px] font-semibold tracking-[0.08em] uppercase"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Abrir projeto
            </button>

            <button
              type="button"
              onClick={onCreateNew}
              className="flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[10.5px] font-semibold tracking-[0.08em] uppercase shadow-sm transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--ink-on-accent)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Novo projeto
            </button>
          </div>
        </header>

        {notice ? (
          <div
            role="status"
            className="glass-card flex items-center justify-between rounded-xl border px-4 py-2 text-xs"
            style={{
              borderColor:
                notice.kind === 'ok' ? 'var(--badge-success)' : 'var(--badge-danger)',
              color:
                notice.kind === 'ok' ? 'var(--badge-success)' : 'var(--badge-danger)',
            }}
          >
            <span>{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="underline">
              Fechar
            </button>
          </div>
        ) : null}

        {books.length === 0 ? (
          <section className="glass-card flex flex-col items-center justify-center rounded-2xl border px-6 py-20 text-center">
            <BookOpen className="h-10 w-10" style={{ color: 'var(--accent-primary)' }} />
            <h2
              className="font-display mt-3 text-3xl font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              Sua estante está pronta
            </h2>
            <p className="mt-1 max-w-md text-xs" style={{ color: 'var(--ink-muted)' }}>
              Crie seu primeiro projeto para começar a escrever, organizar o
              universo e visualizar o livro em 3D.
            </p>
            <button
              type="button"
              onClick={onCreateNew}
              className="mt-5 flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--ink-on-accent)',
              }}
            >
              <Plus className="h-4 w-4" />
              Criar primeiro projeto
            </button>
          </section>
        ) : (
          /* Grid Principal 3 Colunas estilo AUTOR */
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_286px]">
            {/* Lado Esquerdo + Centro + Projetos Recentes */}
            <div className="space-y-5">
              {selectedBook ? (
                <div className="grid items-center gap-5 lg:grid-cols-[310px_minmax(240px,1fr)]">
                  {/* Card Projeto Selecionado */}
                  <section
                    aria-label="Projeto selecionado"
                    className="glass-card overflow-hidden rounded-2xl border"
                    style={{ boxShadow: 'var(--shadow-card)' }}
                  >
                    {/* Mini Banner da Capa */}
                    <div
                      className="relative h-24 w-full overflow-hidden"
                      style={{
                        background: `linear-gradient(135deg, ${selectedBook.cover.backgroundColor}, ${selectedBook.cover.secondaryColor})`,
                      }}
                    >
                      {selectedBook.cover.customImageDataUrl ? (
                        <img
                          src={selectedBook.cover.customImageDataUrl}
                          alt={selectedBook.title}
                          className="h-full w-full object-cover opacity-85"
                        />
                      ) : null}
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.58) 100%)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => onEditBook(selectedBook)}
                        className="absolute right-2.5 bottom-2.5 rounded-full border border-white/25 bg-black/55 px-2.5 py-0.5 text-[9.5px] font-semibold tracking-[0.12em] text-white uppercase backdrop-blur-sm transition-colors hover:bg-black/75"
                      >
                        Trocar capa
                      </button>
                    </div>

                    <div className="space-y-3 p-4">
                      <div>
                        <span
                          className="block text-[9px] font-semibold tracking-[0.18em] uppercase"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          Projeto selecionado
                        </span>
                        <h2
                          className="font-display mt-0.5 truncate text-xl font-semibold uppercase"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {selectedBook.title}
                        </h2>
                        <p
                          className="text-[11px] font-medium"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          {selectedBook.author}
                        </p>
                        <p
                          className="font-mono-meta text-[9.5px]"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {selectedBook.title.toLowerCase().replace(/\s+/g, '-')}.thebooks
                        </p>
                      </div>

                      {/* Barra de progresso fina */}
                      <div
                        className="h-1 w-full overflow-hidden rounded-full"
                        style={{ backgroundColor: 'var(--border-subtle)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${getBookProgressPercent(
                              selectedBook.currentWords,
                              selectedBook.targetWords,
                            )}%`,
                            backgroundColor: 'var(--accent-primary)',
                          }}
                        />
                      </div>

                      {/* 4 contadores */}
                      <div className="grid grid-cols-4 gap-1.5 text-center">
                        {(
                          [
                            {
                              label: 'Palavras',
                              val: selectedBook.currentWords.toLocaleString('pt-BR'),
                            },
                            {
                              label: 'Capítulos',
                              val: String(chapterCounts[selectedBook.id] ?? 0),
                            },
                            {
                              label: 'Cenas',
                              val: String(sceneCounts[selectedBook.id] ?? 0),
                            },
                            {
                              label: 'Mundo',
                              val: String(entryCounts[selectedBook.id] ?? 0),
                            },
                          ] as const
                        ).map((metric) => (
                          <div
                            key={metric.label}
                            className="rounded-lg border px-1 py-1.5"
                            style={{
                              borderColor: 'var(--border-subtle)',
                              backgroundColor: 'var(--surface-input)',
                            }}
                          >
                            <span
                              className="font-mono-meta block text-[11px] font-semibold"
                              style={{ color: 'var(--ink-primary)' }}
                            >
                              {metric.val}
                            </span>
                            <span
                              className="block text-[7.5px] font-semibold tracking-wider uppercase"
                              style={{ color: 'var(--ink-muted)' }}
                            >
                              {metric.label}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div
                        className="flex justify-between text-[9.5px]"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        <span>Aberto {formatShortDate(selectedBook.lastOpenedAt)}</span>
                        <span>Modificado {formatShortDate(selectedBook.updatedAt)}</span>
                      </div>

                      {/* Botões principais */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenBook(selectedBook, 'manuscript')}
                          className="rounded-lg py-2 text-[10.5px] font-semibold tracking-[0.14em] uppercase transition-transform active:scale-[0.98]"
                          style={{
                            backgroundColor: 'var(--accent-primary)',
                            color: 'var(--ink-on-accent)',
                          }}
                        >
                          Continuar
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditBook(selectedBook)}
                          className="rounded-lg border py-2 text-[10.5px] font-semibold tracking-[0.14em] uppercase"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--ink-primary)',
                          }}
                        >
                          Editar
                        </button>
                      </div>

                      {/* Ações rápidas 2x3 */}
                      <div className="grid grid-cols-2 gap-1.5 text-[9px] font-semibold tracking-[0.08em] uppercase">
                        <button
                          type="button"
                          onClick={() => void handleBackupSingle()}
                          className="rounded-lg border py-1.5 transition-colors hover:opacity-90"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--ink-secondary)',
                          }}
                        >
                          Backup na Arca
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setQuickModal({ kind: 'rename', value: selectedBook.title })
                          }
                          className="rounded-lg border py-1.5 transition-colors hover:opacity-90"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--ink-secondary)',
                          }}
                        >
                          Renomear
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpen3D(selectedBook)}
                          className="rounded-lg border py-1.5 transition-colors hover:opacity-90"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--ink-secondary)',
                          }}
                        >
                          Visualizar 3D
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setQuickModal({
                              kind: 'goal',
                              value: String(selectedBook.targetWords),
                            })
                          }
                          className="rounded-lg border py-1.5 transition-colors hover:opacity-90"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--ink-secondary)',
                          }}
                        >
                          Meta do livro
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setQuickModal({
                              kind: 'tagline',
                              value: selectedBook.tagline ?? '',
                            })
                          }
                          className="rounded-lg border py-1.5 transition-colors hover:opacity-90"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--ink-secondary)',
                          }}
                        >
                          Frase do livro
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBook(selectedBook)}
                          className="flex items-center justify-center gap-1 rounded-lg border py-1.5 transition-colors hover:opacity-90"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--badge-danger)',
                          }}
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                          Excluir
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* Palco Central: Livro 3D vivo */}
                  <HomeBook3DStage
                    key={selectedBook.id}
                    book={selectedBook}
                    coverDesign={selectedCoverDesign}
                    onOpenDiagramCover={() => onOpenBook(selectedBook, 'typesetting')}
                    onOpenFull3D={() => onOpen3D(selectedBook)}
                  />
                </div>
              ) : null}

              {/* Fileira PROJETOS RECENTES */}
              <section aria-label="Projetos recentes" className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3
                    className="text-[10.5px] font-semibold tracking-[0.18em] uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Projetos recentes
                  </h3>
                  {extraCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => setAllProjectsOpen(true)}
                      className="font-mono-meta rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      + {extraCount}
                    </button>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                  {recentFour.map((book) => {
                    const isSelected = selectedBook?.id === book.id
                    const pct = getBookProgressPercent(book.currentWords, book.targetWords)
                    return (
                      <article
                        key={book.id}
                        className="glass-card group flex flex-col overflow-hidden rounded-xl border p-2 transition-all hover:-translate-y-0.5"
                        style={{
                          borderColor: isSelected
                            ? 'var(--accent-primary)'
                            : 'var(--border-subtle)',
                          boxShadow: isSelected
                            ? '0 0 0 1px var(--accent-primary), var(--shadow-card)'
                            : undefined,
                        }}
                      >
                        <div className="relative flex justify-center overflow-hidden rounded-lg">
                          <button
                            type="button"
                            onClick={() => selectBook(book)}
                            onDoubleClick={() => onOpenBook(book, 'manuscript')}
                            aria-label={`Selecionar ${book.title}`}
                            className="block focus:outline-none"
                          >
                            <BookCoverCanvas
                              title={book.title}
                              subtitle={book.subtitle}
                              author={book.author}
                              genre={book.genre}
                              cover={book.cover}
                              width={142}
                              height={212}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              void toggleBookPin(book.id)
                            }}
                            aria-label={book.pinned ? 'Desafixar' : 'Fixar'}
                            className="absolute top-1.5 left-1.5 rounded-full bg-black/60 p-1 text-white/85 backdrop-blur-sm hover:text-white"
                          >
                            <Pin
                              className="h-2.5 w-2.5"
                              style={{
                                color: book.pinned ? 'var(--accent-primary)' : undefined,
                              }}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onOpen3D(book)
                            }}
                            aria-label={`Abrir ${book.title} em 3D`}
                            className="absolute top-1.5 right-1.5 flex items-center gap-0.5 rounded-full border border-white/25 bg-black/65 px-1.5 py-0.5 text-[8.5px] font-semibold text-white backdrop-blur-sm"
                          >
                            <Box className="h-2.5 w-2.5" />
                            3D
                          </button>
                        </div>

                        <div className="mt-2.5 space-y-1 px-0.5">
                          <button
                            type="button"
                            onClick={() => selectBook(book)}
                            onDoubleClick={() => onOpenBook(book, 'manuscript')}
                            className="block w-full truncate text-left text-[11px] font-semibold tracking-[0.04em] uppercase"
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {book.title}
                          </button>
                          <p
                            className="truncate text-[9.5px]"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            {book.author}
                          </p>
                          <p
                            className="font-mono-meta truncate text-[9px]"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {chapterCounts[book.id] ?? 0} cap. ·{' '}
                            {book.currentWords.toLocaleString('pt-BR')} p.
                          </p>
                          <div className="flex items-center gap-2 pt-0.5">
                            <div
                              className="h-1 flex-1 overflow-hidden rounded-full"
                              style={{ backgroundColor: 'var(--border-subtle)' }}
                            >
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: 'var(--accent-primary)',
                                }}
                              />
                            </div>
                            <span
                              className="font-mono-meta text-[9px]"
                              style={{ color: 'var(--ink-muted)' }}
                            >
                              {pct}%
                            </span>
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              </section>
            </div>

            {/* Coluna Direita: 4 Widgets Empilhados */}
            <aside className="space-y-4">
              {/* 1. RESUMO DA BIBLIOTECA */}
              <section className="glass-card rounded-2xl border p-4">
                <h3
                  className="mb-3 text-[10px] font-semibold tracking-[0.18em] uppercase"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Resumo da biblioteca
                </h3>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {(
                    [
                      { label: 'Projetos', value: books.length.toLocaleString('pt-BR') },
                      { label: 'Capítulos', value: allChapters.length.toLocaleString('pt-BR') },
                      { label: 'Palavras', value: totalWords.toLocaleString('pt-BR') },
                      { label: 'Mundo', value: activeEntries.length.toLocaleString('pt-BR') },
                      { label: 'Personagens', value: characterCount.toLocaleString('pt-BR') },
                      { label: 'Mapas', value: allMaps.length.toLocaleString('pt-BR') },
                    ] as const
                  ).map((item) => (
                    <div
                      key={item.label}
                      className="rounded-lg border px-1 py-2"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: 'var(--surface-input)',
                      }}
                    >
                      <span
                        className="font-mono-meta block text-sm font-semibold"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        {item.value}
                      </span>
                      <span
                        className="mt-0.5 block text-[7.5px] font-semibold tracking-wider uppercase"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* 2. INSPIRAÇÃO DO DIA */}
              <section className="glass-card rounded-2xl border p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span
                    className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.18em] uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <Quote className="h-3 w-3" style={{ color: 'var(--accent-primary)' }} />
                    Inspiração do dia
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuoteIdx((i) => i + 1)}
                    aria-label="Próxima citação"
                    className="rounded p-1 opacity-70 hover:opacity-100"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <RefreshCw className="h-3 w-3" />
                  </button>
                </div>
                <p
                  className="font-editorial text-xs italic leading-relaxed"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  &ldquo;{quote.text}&rdquo;
                </p>
                <span
                  className="mt-2 block text-[9.5px] font-semibold tracking-[0.12em] uppercase"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  — {quote.author}
                </span>
              </section>

              {/* 3. PROGRESSO GERAL */}
              <section className="glass-card rounded-2xl border p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span
                    className="text-[10px] font-semibold tracking-[0.18em] uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Progresso geral
                  </span>
                  {totalProgressPages > 1 ? (
                    <div className="flex items-center gap-1 text-[9.5px]" style={{ color: 'var(--ink-muted)' }}>
                      <button
                        type="button"
                        onClick={() =>
                          setProgressPage((p) => (p - 1 + totalProgressPages) % totalProgressPages)
                        }
                        aria-label="Página anterior"
                      >
                        <ChevronLeft className="h-3 w-3" />
                      </button>
                      <span className="font-mono-meta">
                        {safeProgressPage + 1}/{totalProgressPages}
                      </span>
                      <button
                        type="button"
                        onClick={() => setProgressPage((p) => (p + 1) % totalProgressPages)}
                        aria-label="Próxima página"
                      >
                        <ChevronRight className="h-3 w-3" />
                      </button>
                    </div>
                  ) : null}
                </div>

                <div className="mb-3 flex items-center gap-3.5">
                  <div className="relative h-14 w-14 shrink-0">
                    <svg viewBox="0 0 60 60" className="h-full w-full -rotate-90">
                      <circle
                        cx="30"
                        cy="30"
                        r={r}
                        fill="none"
                        stroke="var(--border-subtle)"
                        strokeWidth="4.5"
                      />
                      <circle
                        cx="30"
                        cy="30"
                        r={r}
                        fill="none"
                        stroke="var(--accent-primary)"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeDasharray={circ}
                        strokeDashoffset={offset}
                      />
                    </svg>
                    <span
                      className="font-mono-meta absolute inset-0 flex flex-col items-center justify-center text-xs font-bold leading-none"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {overallProgress}%
                      <span
                        className="mt-0.5 text-[6px] font-medium uppercase"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        geral
                      </span>
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p
                      className="font-mono-meta text-base font-semibold"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {totalWords.toLocaleString('pt-BR')}
                    </p>
                    <p className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      {booksWithGoal} de {books.length} livros com meta definida
                    </p>
                  </div>
                </div>

                <ul className="space-y-2">
                  {progressSlice.map((b) => {
                    const pct = getBookProgressPercent(b.currentWords, b.targetWords)
                    return (
                      <li key={b.id} className="space-y-1">
                        <div className="flex justify-between gap-2 text-[10px]">
                          <span
                            className="truncate"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            {b.title}
                          </span>
                          <span
                            className="font-mono-meta shrink-0"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {pct}%
                          </span>
                        </div>
                        <div
                          className="h-1 w-full overflow-hidden rounded-full"
                          style={{ backgroundColor: 'var(--border-subtle)' }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: 'var(--accent-primary)',
                            }}
                          />
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </section>

              {/* 4. ATIVIDADE RECENTE */}
              <section className="glass-card rounded-2xl border p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span
                    className="text-[10px] font-semibold tracking-[0.18em] uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Atividade recente
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenHistory(null)}
                    className="text-[10px] hover:underline"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    Ver tudo
                  </button>
                </div>
                {recentActivities.length === 0 ? (
                  <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    Nenhuma atividade registrada ainda.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {recentActivities.map((act) => (
                      <li key={act.id ?? act.timestamp} className="flex items-start gap-2">
                        <span
                          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--accent-primary)',
                          }}
                        >
                          {act.type === 'exportacao' ? (
                            <Archive className="h-2.5 w-2.5" />
                          ) : (
                            <History className="h-2.5 w-2.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p
                            className="line-clamp-1 text-[11px]"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            {act.message}
                          </p>
                          <span
                            className="font-mono-meta text-[9px]"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {formatRelativeDate(act.timestamp)} · {act.bookTitle}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </aside>
          </div>
        )}
      </div>

      {/* Modal Todos os Projetos */}
      {allProjectsOpen ? (
        <AllProjectsModal
          books={books}
          chapterCounts={chapterCounts}
          selectedBookId={selectedBook?.id ?? null}
          onSelect={selectBook}
          onOpen={(b) => onOpenBook(b, 'manuscript')}
          onClose={() => setAllProjectsOpen(false)}
        />
      ) : null}

      {/* Modal rápido para Renomear / Meta / Frase */}
      {quickModal && selectedBook ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          style={{ backgroundColor: 'rgba(0,0,0,0.62)' }}
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickModal(null)
          }}
        >
          <div
            className="glass-card w-full max-w-sm space-y-3 rounded-2xl border p-5 shadow-2xl"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            <h3
              className="font-display text-2xl font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              {quickModal.kind === 'rename'
                ? 'Renomear livro'
                : quickModal.kind === 'goal'
                  ? 'Meta de palavras'
                  : 'Frase do livro'}
            </h3>
            <input
              type={quickModal.kind === 'goal' ? 'number' : 'text'}
              autoFocus
              min={quickModal.kind === 'goal' ? 100 : undefined}
              value={quickModal.value}
              onChange={(e) =>
                setQuickModal((prev) => (prev ? { ...prev, value: e.target.value } : null))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleCommitQuickModal()
                if (e.key === 'Escape') setQuickModal(null)
              }}
              placeholder={
                quickModal.kind === 'tagline' ? 'Ex.: O gelo queima como o fogo.' : undefined
              }
              className="w-full rounded-lg border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                className="rounded-lg border px-3 py-1.5 text-xs"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleCommitQuickModal()}
                className="rounded-lg px-4 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--ink-on-accent)',
                }}
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
