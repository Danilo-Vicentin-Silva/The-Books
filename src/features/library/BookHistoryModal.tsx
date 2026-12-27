import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  BookOpen,
  Download,
  FileEdit,
  Image as ImageIcon,
  Plus,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react'
import { db } from '@/db/database'
import { recordBookProgress } from '@/db/repositories'
import {
  formatFullDateTime,
  formatWritingDuration,
} from '@/features/library/libraryMeta'
import type { ActivityType, Book } from '@/types/studio'

interface BookHistoryModalProps {
  book: Book | null
  onClose: () => void
}

const ACTIVITY_ICON: Record<ActivityType, typeof BookOpen> = {
  criacao: Sparkles,
  edicao: FileEdit,
  abertura: BookOpen,
  progresso: TrendingUp,
  capa: ImageIcon,
  importacao: Sparkles,
  exportacao: Download,
}

export function BookHistoryModal({ book, onClose }: BookHistoryModalProps) {
  const activities = useLiveQuery(
    async () => {
      if (book) {
        const list = await db.activities
          .where('bookId')
          .equals(book.id)
          .toArray()
        return list.sort((a, b) => b.timestamp - a.timestamp)
      }
      return db.activities.orderBy('timestamp').reverse().limit(40).toArray()
    },
    [book?.id],
    [],
  )

  const [wordsDelta, setWordsDelta] = useState('500')
  const [minutesDelta, setMinutesDelta] = useState('30')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const handleLogProgress = async (event: FormEvent) => {
    event.preventDefault()
    if (!book) return
    setSaving(true)
    try {
      await recordBookProgress(
        book.id,
        Number(wordsDelta) || 0,
        Number(minutesDelta) || 0,
        note,
      )
      setNote('')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.65)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-modal-title"
    >
      <div
        className="studio-panel flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border p-6"
        style={{ boxShadow: '0 32px 64px -20px rgba(0, 0, 0, 0.7)' }}
      >
        <div
          className="flex items-start justify-between border-b pb-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2
              id="history-modal-title"
              className="font-display text-3xl font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              {book ? `Histórico — ${book.title}` : 'Histórico do Estúdio'}
            </h2>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              {book
                ? `Tempo total registrado: ${formatWritingDuration(book.totalWritingMinutes)}`
                : 'Linha do tempo recente de todos os livros'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar histórico"
            className="rounded-lg border p-2"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {book ? (
          <form
            onSubmit={(e) => void handleLogProgress(e)}
            className="mt-4 rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <p
              className="mb-2.5 text-[11px] font-semibold tracking-[0.12em] uppercase"
              style={{ color: 'var(--accent-primary)' }}
            >
              Registrar sessão de escrita
            </p>
            <div className="grid gap-2 sm:grid-cols-[110px_110px_1fr_auto]">
              <input
                type="number"
                aria-label="Palavras adicionadas"
                placeholder="Palavras"
                value={wordsDelta}
                onChange={(e) => setWordsDelta(e.target.value)}
                className="font-mono-meta rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
              <input
                type="number"
                min={0}
                aria-label="Minutos escritos"
                placeholder="Minutos"
                value={minutesDelta}
                onChange={(e) => setMinutesDelta(e.target.value)}
                className="font-mono-meta rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
              <input
                type="text"
                aria-label="Nota da sessão"
                placeholder="Nota rápida (ex.: Capítulo IV)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
              <button
                type="submit"
                disabled={saving}
                className="flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--ink-on-accent)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Registrar
              </button>
            </div>
          </form>
        ) : null}

        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {activities.length === 0 ? (
            <p
              className="py-10 text-center text-sm"
              style={{ color: 'var(--ink-muted)' }}
            >
              Nenhuma atividade registrada ainda.
            </p>
          ) : (
            <ol className="space-y-2.5">
              {activities.map((item) => {
                const Icon = ACTIVITY_ICON[item.type] ?? Sparkles
                return (
                  <li
                    key={item.id ?? `${item.bookId}-${item.timestamp}`}
                    className="flex items-start gap-3 rounded-xl border p-3"
                    style={{
                      backgroundColor: 'var(--surface-input)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <span
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {!book ? (
                          <span
                            className="text-xs font-semibold"
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {item.bookTitle}
                          </span>
                        ) : (
                          <span
                            className="text-[11px] font-semibold uppercase"
                            style={{ color: 'var(--accent-primary)' }}
                          >
                            {item.type}
                          </span>
                        )}
                        <span
                          className="font-mono-meta text-[10px]"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {formatFullDateTime(item.timestamp)}
                        </span>
                      </div>
                      <p
                        className="mt-0.5 text-xs leading-relaxed"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        {item.message}
                      </p>
                      {(item.wordsDelta !== undefined || item.minutesDelta) ? (
                        <div className="font-mono-meta mt-1.5 flex gap-3 text-[10px]">
                          {item.wordsDelta !== undefined ? (
                            <span style={{ color: 'var(--badge-success)' }}>
                              {item.wordsDelta >= 0 ? '+' : ''}
                              {item.wordsDelta.toLocaleString('pt-BR')} palavras
                            </span>
                          ) : null}
                          {item.minutesDelta ? (
                            <span style={{ color: 'var(--ink-muted)' }}>
                              {item.minutesDelta} min
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  )
}
