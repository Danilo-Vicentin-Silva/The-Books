import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, BookText, Library, Search, X } from 'lucide-react'
import { db } from '@/db/database'
import { getCategoryMeta } from '@/features/encyclopedia/universeMeta'
import type { BookWorkspaceTab } from '@/features/library/BookWorkspaceView'

interface GlobalSearchModalProps {
  onClose: () => void
  onSelectBook: (bookId: string, tab?: BookWorkspaceTab, chapterId?: string, entryId?: string) => void
}

export function GlobalSearchModal({
  onClose,
  onSelectBook,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('')

  const books = useLiveQuery(() => db.books.toArray(), [], [])
  const chapters = useLiveQuery(() => db.chapters.toArray(), [], [])
  const entries = useLiveQuery(
    async () => {
      const all = await db.universeEntries.toArray()
      return all.filter((e) => !e.deletedAt)
    },
    [],
    [],
  )

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matchedBooks = books
      .filter(
        (b) =>
          !q ||
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.genre.toLowerCase().includes(q),
      )
      .slice(0, 6)

    const matchedChapters = q
      ? chapters
          .filter(
            (c) =>
              c.title.toLowerCase().includes(q) ||
              c.contentHtml.toLowerCase().includes(q),
          )
          .slice(0, 8)
      : chapters.slice(0, 4)

    const matchedEntries = q
      ? entries
          .filter(
            (e) =>
              e.name.toLowerCase().includes(q) ||
              e.summary.toLowerCase().includes(q) ||
              e.aliases.some((a) => a.toLowerCase().includes(q)),
          )
          .slice(0, 8)
      : entries.slice(0, 4)

    return { matchedBooks, matchedChapters, matchedEntries }
  }, [query, books, chapters, entries])

  const hasAny =
    results.matchedBooks.length > 0 ||
    results.matchedChapters.length > 0 ||
    results.matchedEntries.length > 0

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-16 backdrop-blur-sm"
      style={{ backgroundColor: 'rgba(0,0,0,0.62)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Busca global do estúdio"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="studio-panel w-full max-w-2xl overflow-hidden rounded-2xl border shadow-2xl">
        <div
          className="flex items-center gap-2.5 border-b px-4 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
            }}
            placeholder="Buscar livros, capítulos ou fichas do Universo..."
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: 'var(--ink-primary)' }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca"
            className="rounded p-1"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto p-4">
          {!hasAny ? (
            <p className="py-10 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
              Nenhum resultado para &ldquo;{query}&rdquo;.
            </p>
          ) : null}

          {results.matchedBooks.length > 0 ? (
            <section className="space-y-1.5">
              <h3
                className="flex items-center gap-1.5 px-2 text-[10px] font-semibold tracking-[0.14em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                <Library className="h-3 w-3" />
                Livros ({results.matchedBooks.length})
              </h3>
              {results.matchedBooks.map((book) => (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => {
                    onSelectBook(book.id, 'manuscript')
                    onClose()
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:opacity-90"
                  style={{ backgroundColor: 'var(--surface-input)' }}
                >
                  <div>
                    <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                      {book.title}
                    </p>
                    <p className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      {book.author} · {book.genre}
                    </p>
                  </div>
                  <span
                    className="font-mono-meta text-[10px]"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    {book.currentWords.toLocaleString('pt-BR')} pal.
                  </span>
                </button>
              ))}
            </section>
          ) : null}

          {results.matchedChapters.length > 0 ? (
            <section className="space-y-1.5">
              <h3
                className="flex items-center gap-1.5 px-2 text-[10px] font-semibold tracking-[0.14em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                <BookText className="h-3 w-3" />
                Capítulos ({results.matchedChapters.length})
              </h3>
              {results.matchedChapters.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    onSelectBook(ch.bookId, 'manuscript', ch.id)
                    onClose()
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:opacity-90"
                  style={{ backgroundColor: 'var(--surface-input)' }}
                >
                  <div className="min-w-0">
                    <p
                      className="truncate text-xs font-semibold"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {ch.title}
                    </p>
                    <p className="truncate text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      {bookMap.get(ch.bookId)?.title ?? 'Livro'}
                    </p>
                  </div>
                  <span className="font-mono-meta text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                    {ch.wordCount.toLocaleString('pt-BR')} pal.
                  </span>
                </button>
              ))}
            </section>
          ) : null}

          {results.matchedEntries.length > 0 ? (
            <section className="space-y-1.5">
              <h3
                className="flex items-center gap-1.5 px-2 text-[10px] font-semibold tracking-[0.14em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                <BookOpen className="h-3 w-3" />
                Universo ({results.matchedEntries.length})
              </h3>
              {results.matchedEntries.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    onSelectBook(entry.bookId, 'universe', undefined, entry.id)
                    onClose()
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:opacity-90"
                  style={{ backgroundColor: 'var(--surface-input)' }}
                >
                  <div className="min-w-0">
                    <p
                      className="truncate text-xs font-semibold"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {entry.name}
                    </p>
                    <p className="truncate text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      {getCategoryMeta(entry.category).singular} ·{' '}
                      {bookMap.get(entry.bookId)?.title ?? 'Livro'}
                    </p>
                  </div>
                </button>
              ))}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  )
}
