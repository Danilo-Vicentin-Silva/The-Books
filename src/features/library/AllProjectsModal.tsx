import { useMemo, useState } from 'react'
import { Pin, Search, X } from 'lucide-react'
import { toggleBookPin } from '@/db/repositories'
import type { Book } from '@/types/studio'

interface AllProjectsModalProps {
  books: Book[]
  chapterCounts: Record<string, number>
  selectedBookId: string | null
  onSelect: (book: Book) => void
  onOpen: (book: Book) => void
  onClose: () => void
}

export function AllProjectsModal({
  books,
  chapterCounts,
  selectedBookId,
  onSelect,
  onOpen,
  onClose,
}: AllProjectsModalProps) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = books.filter(
      (b) =>
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.genre.toLowerCase().includes(q),
    )
    return [...list].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
      return (b.lastOpenedAt ?? b.updatedAt) - (a.lastOpenedAt ?? a.updatedAt)
    })
  }, [books, query])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.62)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Todos os projetos"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="glass-card flex max-h-[78vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        <header
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span
            className="text-[11px] font-semibold tracking-[0.2em] uppercase"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Todos os projetos ({books.length})
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar lista de projetos"
            className="rounded p-1"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="px-4 pt-3.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--ink-muted)' }}
            />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por título ou autor..."
              className="w-full rounded-lg border py-2 pr-3 pl-9 text-xs outline-none"
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            />
          </div>
        </div>

        <ul className="mt-3 flex-1 space-y-1 overflow-y-auto px-4 pb-3">
          {filtered.length === 0 ? (
            <li
              className="py-10 text-center text-xs"
              style={{ color: 'var(--ink-muted)' }}
            >
              Nenhum projeto encontrado.
            </li>
          ) : (
            filtered.map((book) => {
              const active = book.id === selectedBookId
              const capCount = chapterCounts[book.id] ?? 0
              return (
                <li
                  key={book.id}
                  className="flex items-center gap-1 rounded-lg border px-2.5 py-2 transition-colors"
                  style={{
                    backgroundColor: active
                      ? 'var(--accent-soft)'
                      : 'transparent',
                    borderColor: active
                      ? 'var(--border-strong)'
                      : 'transparent',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(book)
                      onClose()
                    }}
                    onDoubleClick={() => {
                      onOpen(book)
                      onClose()
                    }}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                  >
                    <span
                      className="truncate text-xs font-semibold tracking-[0.04em] uppercase"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {book.title}
                    </span>
                    <span
                      className="font-mono-meta shrink-0 text-[10px]"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {capCount} cap. · {book.currentWords.toLocaleString('pt-BR')} pal.
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleBookPin(book.id)}
                    aria-label={book.pinned ? `Desafixar ${book.title}` : `Fixar ${book.title}`}
                    title={book.pinned ? 'Fixado' : 'Fixar no topo'}
                    className="shrink-0 rounded p-1"
                    style={{
                      color: book.pinned
                        ? 'var(--accent-primary)'
                        : 'var(--ink-muted)',
                    }}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                </li>
              )
            })
          )}
        </ul>

        <footer
          className="flex justify-end border-t px-5 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border px-4 py-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            Fechar
          </button>
        </footer>
      </div>
    </div>
  )
}
