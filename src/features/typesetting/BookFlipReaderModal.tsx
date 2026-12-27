import { useMemo, useState } from 'react'
import { Box, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { extractParagraphsFromHtml } from '@/features/editor/editorialMetrics'
import { ChapterOrnamentSvg } from '@/features/typesetting/ChapterOrnamentSvg'
import type { Book, Chapter, ChapterOpeningStyle } from '@/types/studio'

interface BookFlipReaderModalProps {
  book: Book
  chapters: Chapter[]
  openingStyle: ChapterOpeningStyle
  useDropCap: boolean
  onClose: () => void
  onOpen3D: () => void
}

interface ReaderPage {
  kind: 'title' | 'toc' | 'chapter-start' | 'chapter-cont' | 'blank'
  pageNumber: number
  chapterIndex?: number
  chapterTitle?: string
  paragraphs?: string[]
  tocEntries?: Array<{ title: string; number: number; pageNum: number; spreadIndex: number }>
}

function paginateBookForReader(book: Book, chapters: Chapter[]): ReaderPage[] {
  const pages: ReaderPage[] = []
  const charsPerPage = 760

  const titlePage: ReaderPage = { kind: 'title', pageNumber: 1 }
  const tocPage: ReaderPage = { kind: 'toc', pageNumber: 2, tocEntries: [] }
  pages.push(titlePage, tocPage)

  const tocEntries: NonNullable<ReaderPage['tocEntries']> = []
  const list = chapters.length > 0 ? chapters : []

  list.forEach((chapter, chIdx) => {
    const paragraphs = extractParagraphsFromHtml(chapter.contentHtml)
    const startPageNum = pages.length + 1
    tocEntries.push({
      title: chapter.title,
      number: chIdx + 1,
      pageNum: startPageNum,
      spreadIndex: Math.floor((startPageNum - 1) / 2),
    })

    if (paragraphs.length === 0) {
      pages.push({
        kind: 'chapter-start',
        pageNumber: pages.length + 1,
        chapterIndex: chIdx,
        chapterTitle: chapter.title,
        paragraphs: ['(Capítulo em branco)'],
      })
      return
    }

    let bucket: string[] = []
    let len = 0
    let firstChunk = true

    for (const para of paragraphs) {
      if (bucket.length > 0 && len + para.length > charsPerPage) {
        pages.push({
          kind: firstChunk ? 'chapter-start' : 'chapter-cont',
          pageNumber: pages.length + 1,
          chapterIndex: chIdx,
          chapterTitle: chapter.title,
          paragraphs: bucket,
        })
        bucket = []
        len = 0
        firstChunk = false
      }
      bucket.push(para)
      len += para.length + 18
    }

    if (bucket.length > 0) {
      pages.push({
        kind: firstChunk ? 'chapter-start' : 'chapter-cont',
        pageNumber: pages.length + 1,
        chapterIndex: chIdx,
        chapterTitle: chapter.title,
        paragraphs: bucket,
      })
    }
  })

  if (pages.length % 2 === 1) {
    pages.push({ kind: 'blank', pageNumber: pages.length + 1 })
  }

  // Vincula sumário
  tocPage.tocEntries = tocEntries
  // Mantém referência de livro usada na folha de rosto
  void book.title
  return pages
}

function RenderedSheet({
  page,
  side,
  book,
  openingStyle,
  useDropCap,
  onJumpSpread,
}: {
  page: ReaderPage
  side: 'left' | 'right'
  book: Book
  openingStyle: ChapterOpeningStyle
  useDropCap: boolean
  onJumpSpread: (spreadIndex: number) => void
}) {
  const gutterShadow =
    side === 'left'
      ? 'inset -18px 0 28px -18px rgba(0,0,0,0.28)'
      : 'inset 18px 0 28px -18px rgba(0,0,0,0.28)'

  if (page.kind === 'title') {
    return (
      <div
        className="flex h-full flex-col items-center justify-between bg-[#f8f3e9] px-10 py-14 text-center text-[#1d1712]"
        style={{ boxShadow: gutterShadow }}
      >
        <p className="text-[11px] font-semibold tracking-[0.26em] text-[#6a5b4d] uppercase">
          {book.author}
        </p>
        <div className="space-y-4">
          <h2 className="font-display text-4xl font-bold leading-tight">
            {book.title}
          </h2>
          <ChapterOrnamentSvg
            style={openingStyle}
            className="mx-auto h-5 w-28"
            color="#6e4b30"
          />
          {book.subtitle ? (
            <p className="font-editorial text-sm italic text-[#5f5043]">
              {book.subtitle}
            </p>
          ) : null}
        </div>
        <span className="font-mono-meta text-[10px] tracking-widest text-[#7a6b5c] uppercase">
          TheBooks Studio
        </span>
      </div>
    )
  }

  if (page.kind === 'toc') {
    return (
      <div
        className="flex h-full flex-col overflow-y-auto bg-[#171516] px-10 py-12 text-[#f1e9dc]"
        style={{
          boxShadow: gutterShadow,
          backgroundImage:
            'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.06), transparent 45%), radial-gradient(circle at 80% 70%, rgba(255,255,255,0.05), transparent 45%)',
        }}
      >
        <h2 className="font-display text-center text-3xl font-semibold tracking-[0.18em] uppercase">
          Sumário
        </h2>
        <ol className="mt-7 space-y-2.5 text-xs">
          {(page.tocEntries ?? []).map((entry) => (
            <li key={`${entry.number}-${entry.pageNum}`}>
              <button
                type="button"
                onClick={() => onJumpSpread(entry.spreadIndex)}
                className="flex w-full items-baseline justify-between gap-2 text-left transition-opacity hover:opacity-75"
              >
                <span className="truncate font-editorial tracking-wide uppercase">
                  {entry.number}. {entry.title}
                </span>
                <span className="font-mono-meta shrink-0 text-[11px] text-[#c8bba7]">
                  {entry.pageNum}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    )
  }

  if (page.kind === 'blank') {
    return (
      <div
        className="flex h-full items-center justify-center bg-[#f8f3e9] text-[#a59686]"
        style={{ boxShadow: gutterShadow }}
      >
        <ChapterOrnamentSvg style={openingStyle} className="h-5 w-24 opacity-40" />
      </div>
    )
  }

  const isStart = page.kind === 'chapter-start'
  const paras = page.paragraphs ?? []

  return (
    <div
      className="flex h-full flex-col bg-[#f8f3e9] px-10 py-10 text-[#1d1712]"
      style={{ boxShadow: gutterShadow }}
    >
      <div className="mb-4 flex items-center justify-between text-[9px] tracking-[0.2em] text-[#7a6b5c] uppercase">
        <span>{side === 'left' ? book.author : book.title}</span>
        {!isStart ? (
          <span className="font-mono-meta">Cap. {(page.chapterIndex ?? 0) + 1}</span>
        ) : null}
      </div>

      {isStart ? (
        <header className="mb-5 text-center">
          <ChapterOrnamentSvg
            style={openingStyle}
            className="mx-auto mb-2 h-4 w-24"
            color="#6e4b30"
          />
          <span className="font-mono-meta text-[9px] tracking-[0.22em] text-[#7a6b5c] uppercase">
            Capítulo {(page.chapterIndex ?? 0) + 1}
          </span>
          <h3 className="font-display mt-1 text-2xl font-bold leading-tight">
            {page.chapterTitle}
          </h3>
        </header>
      ) : null}

      <div className="font-editorial flex-1 space-y-2 overflow-hidden text-[12.5px] leading-[1.68] text-justify">
        {paras.map((para, idx) => {
          const applyDrop = isStart && useDropCap && idx === 0 && para.length > 1
          return (
            <p key={idx} className={applyDrop ? '' : 'indent-5'}>
              {applyDrop ? (
                <>
                  <span className="font-display float-left pr-1.5 pt-0.5 text-4xl font-bold leading-[0.76] text-[#6e4b30]">
                    {para.charAt(0)}
                  </span>
                  {para.slice(1)}
                </>
              ) : (
                para
              )}
            </p>
          )
        })}
      </div>

      <span
        className={`font-mono-meta mt-4 text-[10px] text-[#7a6b5c] ${
          side === 'left' ? 'text-left' : 'text-right'
        }`}
      >
        {page.pageNumber}
      </span>
    </div>
  )
}

export function BookFlipReaderModal({
  book,
  chapters,
  openingStyle,
  useDropCap,
  onClose,
  onOpen3D,
}: BookFlipReaderModalProps) {
  const pages = useMemo(
    () => paginateBookForReader(book, chapters),
    [book, chapters],
  )
  const totalSpreads = Math.max(1, Math.ceil(pages.length / 2))
  const [spreadIndex, setSpreadIndex] = useState(0)

  const goPrev = () => setSpreadIndex((i) => Math.max(0, i - 1))
  const goNext = () => setSpreadIndex((i) => Math.min(totalSpreads - 1, i + 1))

  const leftPage = pages[spreadIndex * 2]
  const rightPage = pages[spreadIndex * 2 + 1]

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col justify-between text-[#f4ede2]"
      style={{
        background:
          'radial-gradient(ellipse 80% 60% at 50% 45%, #554738 0%, #2a221a 70%, #16110d 100%)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Folhear ${book.title}`}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') goPrev()
        if (e.key === 'ArrowRight') goNext()
        if (e.key === 'Escape') onClose()
      }}
    >
      {/* Topo */}
      <header className="flex flex-wrap items-center justify-between gap-2 bg-black/35 px-5 py-3 backdrop-blur-sm">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-xl font-semibold">{book.title}</h2>
          <span className="text-[11px] text-[#c8bba7]">{book.author}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="hidden text-[11px] text-[#b9ab97] lg:inline">
            Clique nas bordas · setas do teclado
          </span>
          <button
            type="button"
            disabled={spreadIndex === 0}
            onClick={goPrev}
            className="flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 disabled:opacity-35"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Voltar
          </button>
          <span className="font-mono-meta text-[11px] text-[#d8cdbc]">
            {spreadIndex + 1} / {totalSpreads}
          </span>
          <button
            type="button"
            disabled={spreadIndex >= totalSpreads - 1}
            onClick={goNext}
            className="flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 disabled:opacity-35"
          >
            Avançar
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpen3D}
            className="flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-1 font-medium hover:bg-white/20"
          >
            <Box className="h-3.5 w-3.5" />
            Ver em capa dura
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-full px-3 py-1 font-semibold"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--ink-on-accent)',
            }}
          >
            <X className="h-3.5 w-3.5" />
            Fechar o livro
          </button>
        </div>
      </header>

      {/* Livro aberto sobre a mesa */}
      <div className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <div
          className="relative grid h-[min(76vh,590px)] w-full max-w-[920px] grid-cols-2 overflow-hidden rounded-[6px] border-[6px] border-[#1f1712]"
          style={{
            boxShadow: '0 32px 72px -18px rgba(0,0,0,0.82)',
          }}
        >
          <div className="relative h-full overflow-hidden">
            {leftPage ? (
              <RenderedSheet
                page={leftPage}
                side="left"
                book={book}
                openingStyle={openingStyle}
                useDropCap={useDropCap}
                onJumpSpread={setSpreadIndex}
              />
            ) : null}
            <button
              type="button"
              onClick={goPrev}
              disabled={spreadIndex === 0}
              aria-label="Página anterior"
              className="absolute inset-y-0 left-0 w-16 cursor-w-resize opacity-0"
            />
          </div>

          <div className="relative h-full overflow-hidden">
            {rightPage ? (
              <RenderedSheet
                page={rightPage}
                side="right"
                book={book}
                openingStyle={openingStyle}
                useDropCap={useDropCap}
                onJumpSpread={setSpreadIndex}
              />
            ) : null}
            <button
              type="button"
              onClick={goNext}
              disabled={spreadIndex >= totalSpreads - 1}
              aria-label="Próxima página"
              className="absolute inset-y-0 right-0 w-16 cursor-e-resize opacity-0"
            />
          </div>

          {/* Dobra central da lombada */}
          <div
            className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-black/40"
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  )
}
