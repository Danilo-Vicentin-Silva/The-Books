import { BookOpen, Box, Clock, History, Pencil, Trash2 } from 'lucide-react'
import { BookCoverCanvas } from '@/features/covers/BookCoverCanvas'
import {
  BOOK_STATUS_META,
  formatRelativeDate,
  getBookProgressPercent,
} from '@/features/library/libraryMeta'
import type { Book, LibraryViewMode } from '@/types/studio'

interface BookCardProps {
  book: Book
  viewMode: LibraryViewMode
  onOpen: (book: Book) => void
  onEdit: (book: Book) => void
  onHistory: (book: Book) => void
  onDelete: (book: Book) => void
  onOpen3D?: (book: Book) => void
}

export function BookCard({
  book,
  viewMode,
  onOpen,
  onEdit,
  onHistory,
  onDelete,
  onOpen3D,
}: BookCardProps) {
  const progress = getBookProgressPercent(book.currentWords, book.targetWords)
  const statusMeta = BOOK_STATUS_META[book.status]

  if (viewMode === 'shelf') {
    return (
      <article className="book-shelf-item group flex w-full max-w-[178px] flex-col items-center">
        <div className="relative">
          <button
            type="button"
            onClick={() => onOpen(book)}
            className="relative block focus:outline-none"
            aria-label={`Abrir livro ${book.title}`}
          >
            <BookCoverCanvas
              title={book.title}
              subtitle={book.subtitle}
              author={book.author}
              genre={book.genre}
              cover={book.cover}
              width={158}
              height={237}
            />
            <span
              className="font-mono-meta pointer-events-none absolute right-2 bottom-2 rounded px-1.5 py-0.5 text-[10px] font-medium backdrop-blur-sm"
              style={{
                backgroundColor: 'rgba(0, 0, 0, 0.62)',
                color: '#f8f4ed',
              }}
            >
              {progress}%
            </span>
          </button>
          {onOpen3D ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onOpen3D(book)
              }}
              aria-label={`Ver ${book.title} em 3D`}
              title="Visualizar capa em 3D"
              className="font-mono-meta absolute top-2 right-2 flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-semibold backdrop-blur-sm transition-opacity hover:opacity-100"
              style={{
                backgroundColor: 'rgba(0, 0, 0, 0.72)',
                color: '#f8f4ed',
                border: '1px solid rgba(255,255,255,0.28)',
              }}
            >
              <Box className="h-2.5 w-2.5" />
              3D
            </button>
          ) : null}
        </div>

        {/* Informações abaixo da capa, sobre a base da prateleira */}
        <div className="mt-3 w-full px-1 text-center">
          <button
            type="button"
            onClick={() => onOpen(book)}
            className="font-display line-clamp-2 min-h-[2.45rem] w-full text-lg font-semibold leading-tight transition-opacity hover:opacity-80"
            style={{ color: 'var(--ink-primary)' }}
          >
            {book.title}
          </button>
          <p
            className="mt-0.5 truncate text-[11px]"
            style={{ color: 'var(--ink-muted)' }}
          >
            {book.author} · {book.currentWords.toLocaleString('pt-BR')} palavras
          </p>

          <div
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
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

          <div className="mt-2 flex items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => onOpen(book)}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--ink-on-accent)',
              }}
            >
              <BookOpen className="h-3 w-3" />
              Abrir
            </button>
            <button
              type="button"
              onClick={() => onEdit(book)}
              aria-label={`Editar ${book.title}`}
              title="Editar livro e capa"
              className="rounded-md border p-1.5 transition-colors"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onHistory(book)}
              aria-label={`Histórico de ${book.title}`}
              title="Histórico e progresso"
              className="rounded-md border p-1.5 transition-colors"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              <History className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(book)}
              aria-label={`Excluir ${book.title}`}
              title="Excluir livro"
              className="rounded-md border p-1.5 transition-colors"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--badge-danger)',
              }}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      </article>
    )
  }

  return (
    <article
      className="book-shelf-item studio-panel flex flex-col gap-4 rounded-xl border p-4 sm:flex-row"
      style={{
        boxShadow: '0 8px 24px -14px rgba(0, 0, 0, 0.35)',
      }}
    >
      <button
        type="button"
        onClick={() => onOpen(book)}
        className="shrink-0 self-center focus:outline-none sm:self-start"
        aria-label={`Abrir livro ${book.title}`}
      >
        <BookCoverCanvas
          title={book.title}
          subtitle={book.subtitle}
          author={book.author}
          genre={book.genre}
          cover={book.cover}
          width={116}
          height={174}
        />
      </button>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              {book.genre}
            </span>
            <span
              className="font-mono-meta text-[10px] font-medium"
              style={{ color: statusMeta.colorVar }}
            >
              • {statusMeta.label}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpen(book)}
            className="font-display mt-1.5 block text-left text-2xl font-semibold leading-tight transition-opacity hover:opacity-80"
            style={{ color: 'var(--ink-primary)' }}
          >
            {book.title}
          </button>
          <p
            className="text-xs font-medium"
            style={{ color: 'var(--ink-secondary)' }}
          >
            {book.author}
          </p>

          {book.synopsis ? (
            <p
              className="font-editorial mt-2 line-clamp-2 text-xs leading-relaxed"
              style={{ color: 'var(--ink-muted)' }}
            >
              {book.synopsis}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span style={{ color: 'var(--ink-secondary)' }}>
              <strong
                className="font-mono-meta"
                style={{ color: 'var(--ink-primary)' }}
              >
                {book.currentWords.toLocaleString('pt-BR')}
              </strong>{' '}
              / {book.targetWords.toLocaleString('pt-BR')} palavras
            </span>
            <span
              className="font-mono-meta font-semibold"
              style={{ color: 'var(--accent-primary)' }}
            >
              {progress}%
            </span>
          </div>

          <div
            className="h-1.5 w-full overflow-hidden rounded-full"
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

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span
              className="font-mono-meta flex items-center gap-1 text-[10px]"
              style={{ color: 'var(--ink-muted)' }}
            >
              <Clock className="h-3 w-3" />
              Atualizado {formatRelativeDate(book.updatedAt)}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpen(book)}
                className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--ink-on-accent)',
                }}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Abrir
              </button>
              {onOpen3D ? (
                <button
                  type="button"
                  onClick={() => onOpen3D(book)}
                  aria-label={`Ver ${book.title} em 3D`}
                  className="flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-semibold"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <Box className="h-3 w-3" />
                  3D
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => onEdit(book)}
                className="flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11px]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <Pencil className="h-3 w-3" />
                Editar
              </button>
              <button
                type="button"
                onClick={() => onHistory(book)}
                aria-label={`Histórico de ${book.title}`}
                className="rounded-md border p-1.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <History className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(book)}
                aria-label={`Excluir ${book.title}`}
                className="rounded-md border p-1.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--badge-danger)',
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
