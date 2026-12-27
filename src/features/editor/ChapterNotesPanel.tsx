import { useState } from 'react'
import { FileText, Plus, StickyNote, Trash2, X } from 'lucide-react'
import {
  DEFAULT_NOTE_BLOCK_TEMPLATES,
  addNoteBlockTemplate,
  removeNoteBlockTemplate,
  updateChapterMeta,
} from '@/db/repositories'
import type { Book, Chapter } from '@/types/studio'

interface ChapterNotesPanelProps {
  book: Book
  chapter: Chapter
  onClose: () => void
}

export function ChapterNotesPanel({
  book,
  chapter,
  onClose,
}: ChapterNotesPanelProps) {
  const [tab, setTab] = useState<'notas' | 'resumo'>('notas')
  const [newBlockTitle, setNewBlockTitle] = useState('')
  const [draftBlocks, setDraftBlocks] = useState<Record<string, string>>(
    () => chapter.notesBlocks ?? {},
  )
  const [draftSummary, setDraftSummary] = useState<string>(
    () => chapter.summary ?? '',
  )

  const templates =
    book.noteBlockTemplates && book.noteBlockTemplates.length > 0
      ? book.noteBlockTemplates
      : [...DEFAULT_NOTE_BLOCK_TEMPLATES]

  const handleBlockChange = (blockId: string, value: string) => {
    setDraftBlocks((prev) => {
      const next = { ...prev, [blockId]: value }
      void updateChapterMeta(chapter.id, { notesBlocks: next })
      return next
    })
  }

  const handleSummaryChange = (value: string) => {
    setDraftSummary(value)
    void updateChapterMeta(chapter.id, { summary: value })
  }

  const handleAddBlock = async () => {
    const title = newBlockTitle.trim()
    if (!title) return
    await addNoteBlockTemplate(book.id, title)
    setNewBlockTitle('')
  }

  const handleRemoveBlock = async (blockId: string) => {
    await removeNoteBlockTemplate(book.id, blockId)
  }

  return (
    <aside
      aria-label="Anotações e resumo do capítulo"
      className="studio-panel flex flex-col gap-3 rounded-2xl border p-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2
            className="font-display text-2xl font-semibold leading-none"
            style={{ color: 'var(--ink-primary)' }}
          >
            Anotações
          </h2>
          <span
            className="font-mono-meta mt-1 block truncate text-[10px]"
            style={{ color: 'var(--ink-muted)' }}
          >
            {chapter.title}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar painel de anotações"
          className="rounded-lg p-1"
          style={{ color: 'var(--ink-muted)' }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Abas internas */}
      <div
        className="grid grid-cols-2 rounded-lg border p-0.5"
        style={{
          backgroundColor: 'var(--surface-input)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <button
          type="button"
          onClick={() => setTab('notas')}
          className="flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold"
          style={{
            backgroundColor: tab === 'notas' ? 'var(--accent-soft)' : 'transparent',
            color: tab === 'notas' ? 'var(--accent-primary)' : 'var(--ink-muted)',
          }}
        >
          <StickyNote className="h-3.5 w-3.5" />
          Notas ({templates.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('resumo')}
          className="flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold"
          style={{
            backgroundColor: tab === 'resumo' ? 'var(--accent-soft)' : 'transparent',
            color: tab === 'resumo' ? 'var(--accent-primary)' : 'var(--ink-muted)',
          }}
        >
          <FileText className="h-3.5 w-3.5" />
          Resumo
        </button>
      </div>

      {tab === 'notas' ? (
        <div className="space-y-3">
          <div className="max-h-[54vh] space-y-2.5 overflow-y-auto pr-0.5">
            {templates.map((block) => (
              <div
                key={block.id}
                className="rounded-xl border p-2.5"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span
                    className="text-[10px] font-semibold tracking-[0.12em] uppercase"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    {block.title}
                  </span>
                  {templates.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => void handleRemoveBlock(block.id)}
                      aria-label={`Remover bloco ${block.title}`}
                      className="rounded p-0.5 opacity-70 hover:opacity-100"
                      style={{ color: 'var(--badge-danger)' }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  ) : null}
                </div>
                <textarea
                  rows={3}
                  value={draftBlocks[block.id] ?? ''}
                  onChange={(e) => handleBlockChange(block.id, e.target.value)}
                  placeholder={`Escreva ${block.title.toLowerCase()} deste capítulo...`}
                  className="w-full resize-y rounded-lg border bg-transparent px-2 py-1.5 text-xs leading-relaxed outline-none"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
              </div>
            ))}
          </div>

          <div
            className="space-y-2 border-t pt-2.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <p
              className="text-[10px] leading-snug"
              style={{ color: 'var(--ink-muted)' }}
            >
              Blocos modulares se repetem em todos os capítulos do livro (ex.:
              Objetivo da cena, Pistas, Clima).
            </p>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newBlockTitle}
                onChange={(e) => setNewBlockTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void handleAddBlock()
                  }
                }}
                placeholder="Novo bloco..."
                className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
              <button
                type="button"
                onClick={() => void handleAddBlock()}
                disabled={!newBlockTitle.trim()}
                aria-label="Adicionar bloco de anotação"
                className="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--ink-on-accent)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Bloco
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p
            className="text-[11px] leading-relaxed"
            style={{ color: 'var(--ink-muted)' }}
          >
            Sintetize o arco, a virada e a consequência deste capítulo para
            consulta rápida durante a revisão.
          </p>
          <textarea
            rows={10}
            value={draftSummary}
            onChange={(e) => handleSummaryChange(e.target.value)}
            placeholder="Resumo executivo do capítulo..."
            className="font-editorial w-full resize-y rounded-xl border p-3 text-xs leading-relaxed outline-none"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          />
          <span
            className="font-mono-meta block text-right text-[10px]"
            style={{ color: 'var(--ink-muted)' }}
          >
            {draftSummary.trim() ? draftSummary.trim().split(/\s+/).length : 0}{' '}
            palavras no resumo · salvo localmente
          </span>
        </div>
      )}
    </aside>
  )
}
