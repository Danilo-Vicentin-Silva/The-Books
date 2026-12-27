import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { History, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { db } from '@/db/database'
import {
  createChapterSnapshot,
  deleteChapterSnapshot,
  restoreChapterSnapshot,
} from '@/db/repositories'
import { formatFullDateTime } from '@/features/library/libraryMeta'
import type { Chapter } from '@/types/studio'

interface ChapterVersionsModalProps {
  chapter: Chapter
  onClose: () => void
  onRestored: () => void
}

export function ChapterVersionsModal({
  chapter,
  onClose,
  onRestored,
}: ChapterVersionsModalProps) {
  const snapshots = useLiveQuery(
    async () => {
      const list = await db.chapterSnapshots
        .where('chapterId')
        .equals(chapter.id)
        .toArray()
      return list.sort((a, b) => b.createdAt - a.createdAt)
    },
    [chapter.id],
    [],
  )

  const [label, setLabel] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const selected =
    snapshots.find((s) => s.id === selectedId) ?? snapshots[0] ?? null

  const handleSaveSnapshot = async () => {
    setBusy(true)
    setNotice(null)
    try {
      const created = await createChapterSnapshot(chapter, label)
      setLabel('')
      if (created.id !== undefined) setSelectedId(created.id)
      setNotice('Versão salva no IndexedDB.')
    } finally {
      setBusy(false)
    }
  }

  const handleRestore = async (id: number) => {
    setBusy(true)
    try {
      const restored = await restoreChapterSnapshot(id)
      if (restored) {
        setNotice(`Capítulo restaurado para "${restored.label}".`)
        onRestored()
      }
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (id: number) => {
    await deleteChapterSnapshot(id)
    if (selectedId === id) setSelectedId(null)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ backgroundColor: 'rgba(0,0,0,0.65)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="versions-modal-title"
    >
      <div className="studio-panel flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl">
        <header
          className="flex items-start justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <span
              className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] uppercase"
              style={{ color: 'var(--accent-primary)' }}
            >
              <History className="h-3.5 w-3.5" />
              Histórico de snapshots
            </span>
            <h2
              id="versions-modal-title"
              className="font-display mt-1 text-3xl font-semibold leading-none"
              style={{ color: 'var(--ink-primary)' }}
            >
              Versões de {chapter.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar versões"
            className="rounded-lg p-1.5"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* Criar novo snapshot */}
        <div
          className="flex flex-wrap items-center gap-2 border-b px-5 py-3"
          style={{
            backgroundColor: 'var(--surface-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void handleSaveSnapshot()
              }
            }}
            placeholder="Rótulo opcional (ex.: Antes de cortar cena do cais)..."
            className="min-w-[220px] flex-1 rounded-lg border px-3 py-1.5 text-xs outline-none"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSaveSnapshot()}
            className="flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--ink-on-accent)',
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Salvar versão agora
          </button>
          {notice ? (
            <span
              className="font-mono-meta text-[11px]"
              style={{ color: 'var(--badge-success)' }}
            >
              {notice}
            </span>
          ) : null}
        </div>

        {/* Lista + prévia */}
        <div className="grid min-h-0 flex-1 overflow-hidden md:grid-cols-[260px_1fr]">
          <div
            className="overflow-y-auto border-r p-3"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {snapshots.length === 0 ? (
              <p
                className="px-2 py-8 text-center text-xs leading-relaxed"
                style={{ color: 'var(--ink-muted)' }}
              >
                Nenhuma versão salva ainda. Salve um snapshot antes de reescrever
                um trecho importante.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {snapshots.map((snap) => {
                  const isActive = snap.id === selected?.id
                  return (
                    <li key={snap.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(snap.id ?? null)}
                        className="w-full rounded-xl border p-2.5 text-left transition-colors"
                        style={{
                          backgroundColor: isActive
                            ? 'var(--accent-soft)'
                            : 'var(--surface-input)',
                          borderColor: isActive
                            ? 'var(--accent-primary)'
                            : 'var(--border-subtle)',
                        }}
                      >
                        <p
                          className="truncate text-xs font-semibold"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {snap.label}
                        </p>
                        <span
                          className="font-mono-meta mt-1 block text-[10px]"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {snap.wordCount.toLocaleString('pt-BR')} pal. ·{' '}
                          {formatFullDateTime(snap.createdAt)}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="flex min-h-0 flex-col p-4">
            {selected ? (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3
                      className="text-sm font-semibold"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {selected.label}
                    </h3>
                    <span
                      className="font-mono-meta text-[10px]"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {selected.wordCount.toLocaleString('pt-BR')} palavras ·{' '}
                      {formatFullDateTime(selected.createdAt)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy || selected.id === undefined}
                      onClick={() =>
                        selected.id !== undefined &&
                        void handleRestore(selected.id)
                      }
                      className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--accent-primary)',
                        color: 'var(--ink-on-accent)',
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restaurar esta versão
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        selected.id !== undefined &&
                        void handleDelete(selected.id)
                      }
                      aria-label="Excluir versão"
                      className="rounded-lg border p-1.5"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--badge-danger)',
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div
                  className="font-editorial min-h-[200px] flex-1 overflow-y-auto rounded-xl border p-4 text-sm leading-relaxed"
                  style={{
                    backgroundColor: 'var(--surface-paper)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                  dangerouslySetInnerHTML={{
                    __html: selected.contentHtml || '<p>(Vazio)</p>',
                  }}
                />
              </>
            ) : (
              <div
                className="flex flex-1 items-center justify-center text-xs"
                style={{ color: 'var(--ink-muted)' }}
              >
                Selecione uma versão à esquerda para pré-visualizar.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
