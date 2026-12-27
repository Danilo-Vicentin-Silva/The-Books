import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  History,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react'
import {
  DEFAULT_NOTE_BLOCK_TEMPLATES,
  addNoteBlockTemplate,
  removeNoteBlockTemplate,
  updateChapterMeta,
} from '@/db/repositories'
import type { RepetitionReport } from '@/features/editor/repetitionDetector'
import type { ContinuityIssue } from '@/features/encyclopedia/continuityChecker'
import type { Book, Chapter } from '@/types/studio'

interface ManuscriptRightRailProps {
  book: Book
  chapter: Chapter
  report: RepetitionReport
  highlightEnabled: boolean
  minLength: number
  activeWord: string | null
  ignoredWords: string[]
  continuityIssues: ContinuityIssue[] | null
  inDrawer?: boolean
  onToggleHighlight: () => void
  onChangeMinLength: (next: number) => void
  onSelectWord: (normalized: string) => void
  onIgnoreWord: (normalized: string) => void
  onResetIgnored: () => void
  onCheckContinuity: () => void
  onOpenEntryPill: (entryId: string) => void
  onOpenVersions: () => void
}

export function ManuscriptRightRail({
  book,
  chapter,
  report,
  highlightEnabled,
  minLength,
  activeWord,
  ignoredWords,
  continuityIssues,
  inDrawer = false,
  onToggleHighlight,
  onChangeMinLength,
  onSelectWord,
  onIgnoreWord,
  onResetIgnored,
  onCheckContinuity,
  onOpenEntryPill,
  onOpenVersions,
}: ManuscriptRightRailProps) {
  const [addingBlock, setAddingBlock] = useState(false)
  const [newBlockTitle, setNewBlockTitle] = useState('')
  const [draftBlocks, setDraftBlocks] = useState<Record<string, string>>(
    () => chapter.notesBlocks ?? {},
  )
  const [draftSummary, setDraftSummary] = useState(() => chapter.summary ?? '')
  const [reviewTab, setReviewTab] = useState<'repetitions' | 'continuity'>(
    'repetitions',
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
    setAddingBlock(false)
  }

  return (
    <aside
      aria-label="Notas, resumo e revisão local"
      className={`flex flex-col gap-3 overflow-y-auto border-l px-3 py-3 ${inDrawer ? 'h-full' : 'h-[calc(100vh-2rem)]'}`}
      style={{
        backgroundColor: 'color-mix(in srgb, var(--surface-sidebar) 88%, transparent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* + NOVO BLOCO */}
      {addingBlock ? (
        <div className="flex gap-1.5">
          <input
            type="text"
            autoFocus
            value={newBlockTitle}
            onChange={(e) => setNewBlockTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleAddBlock()
              if (e.key === 'Escape') setAddingBlock(false)
            }}
            placeholder="Nome do bloco..."
            className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-[11px] outline-none"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--accent-primary)',
              color: 'var(--ink-primary)',
            }}
          />
          <button
            type="button"
            onClick={() => void handleAddBlock()}
            className="rounded-lg px-2.5 py-1.5 text-[10px] font-semibold"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--ink-on-accent)',
            }}
          >
            Ok
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAddingBlock(true)}
          className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed py-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors hover:opacity-90"
          style={{
            borderColor: 'var(--border-strong)',
            color: 'var(--ink-secondary)',
          }}
        >
          <Plus className="h-3 w-3" />
          Novo bloco
        </button>
      )}

      {/* Blocos Modulares (AUTOR, LEITOR, customizados) */}
      <div className="space-y-3">
        {templates.map((block) => (
          <div key={block.id} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span
                className="text-[9.5px] font-semibold tracking-[0.16em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                — {block.title}
              </span>
              {templates.length > 1 ? (
                <button
                  type="button"
                  onClick={() => void removeNoteBlockTemplate(book.id, block.id)}
                  aria-label={`Remover bloco ${block.title}`}
                  className="opacity-50 hover:opacity-100"
                  style={{ color: 'var(--badge-danger)' }}
                >
                  <Trash2 className="h-2.5 w-2.5" />
                </button>
              ) : null}
            </div>
            <textarea
              rows={3}
              value={draftBlocks[block.id] ?? ''}
              onChange={(e) => handleBlockChange(block.id, e.target.value)}
              placeholder="Escreva aqui..."
              className="font-editorial w-full resize-y rounded-lg border px-2.5 py-2 text-[11.5px] italic leading-relaxed outline-none"
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            />
          </div>
        ))}
      </div>

      {/* RESUMO DO CAPÍTULO */}
      <div
        className="space-y-1.5 border-t pt-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span
          className="block text-[9.5px] font-semibold tracking-[0.16em] uppercase"
          style={{ color: 'var(--ink-muted)' }}
        >
          — Resumo do capítulo
        </span>
        <textarea
          rows={4}
          value={draftSummary}
          onChange={(e) => handleSummaryChange(e.target.value)}
          placeholder="Registre o que aconteceu, viradas e consequências..."
          className="w-full resize-y rounded-lg border px-2.5 py-2 text-[11px] leading-relaxed outline-none"
          style={{
            backgroundColor: 'var(--surface-input)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-primary)',
          }}
        />
      </div>

      {/* REVISÃO LOCAL (100% determinística / offline) */}
      <div
        className="space-y-2.5 border-t pt-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span
          className="block text-[9.5px] font-semibold tracking-[0.16em] uppercase"
          style={{ color: 'var(--ink-muted)' }}
        >
          — Revisão local
        </span>

        <div
          className="grid grid-cols-2 gap-1 rounded-lg border p-0.5"
          style={{
            backgroundColor: 'var(--surface-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setReviewTab('repetitions')}
            className="rounded px-1.5 py-1 text-[10px] font-semibold"
            style={{
              backgroundColor:
                reviewTab === 'repetitions' ? 'var(--accent-soft)' : 'transparent',
              color:
                reviewTab === 'repetitions'
                  ? 'var(--accent-primary)'
                  : 'var(--ink-muted)',
            }}
          >
            Repetições ({report.totalRepeatedWords})
          </button>
          <button
            type="button"
            onClick={() => setReviewTab('continuity')}
            className="rounded px-1.5 py-1 text-[10px] font-semibold"
            style={{
              backgroundColor:
                reviewTab === 'continuity' ? 'var(--accent-soft)' : 'transparent',
              color:
                reviewTab === 'continuity'
                  ? 'var(--accent-primary)'
                  : 'var(--ink-muted)',
            }}
          >
            Continuidade
          </button>
        </div>

        {reviewTab === 'repetitions' ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <button
                type="button"
                onClick={onToggleHighlight}
                aria-pressed={highlightEnabled}
                className="flex items-center gap-1 rounded border px-2 py-0.5 font-medium"
                style={{
                  borderColor: highlightEnabled
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                  color: highlightEnabled
                    ? 'var(--accent-primary)'
                    : 'var(--ink-muted)',
                }}
              >
                {highlightEnabled ? (
                  <Eye className="h-3 w-3" />
                ) : (
                  <EyeOff className="h-3 w-3" />
                )}
                {highlightEnabled ? 'Destaque ativo' : 'Oculto'}
              </button>

              <div className="flex gap-0.5">
                {[4, 5, 6].map((len) => (
                  <button
                    key={len}
                    type="button"
                    onClick={() => onChangeMinLength(len)}
                    className="font-mono-meta rounded border px-1.5 py-0.5 text-[9.5px]"
                    style={{
                      borderColor:
                        minLength === len
                          ? 'var(--accent-primary)'
                          : 'var(--border-subtle)',
                      color:
                        minLength === len
                          ? 'var(--accent-primary)'
                          : 'var(--ink-muted)',
                    }}
                  >
                    {len}+
                  </button>
                ))}
              </div>
            </div>

            {ignoredWords.length > 0 ? (
              <button
                type="button"
                onClick={onResetIgnored}
                className="flex items-center gap-1 text-[10px] hover:underline"
                style={{ color: 'var(--accent-primary)' }}
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Restaurar ignoradas ({ignoredWords.length})
              </button>
            ) : null}

            {report.entries.length === 0 ? (
              <p
                className="rounded-lg border border-dashed px-2.5 py-3 text-center text-[10.5px]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-muted)',
                }}
              >
                Nenhuma repetição relevante.
              </p>
            ) : (
              <ul className="max-h-48 space-y-1 overflow-y-auto pr-0.5">
                {report.entries.map((entry) => {
                  const selected = activeWord === entry.normalized
                  return (
                    <li
                      key={entry.normalized}
                      className="flex items-center gap-1 rounded-lg border px-2 py-1.5"
                      style={{
                        backgroundColor: selected
                          ? 'var(--accent-soft)'
                          : 'var(--surface-input)',
                        borderColor: selected
                          ? 'var(--accent-primary)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectWord(entry.normalized)}
                        className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left text-[11px]"
                      >
                        <span
                          className="truncate font-medium"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {entry.word}
                        </span>
                        <span
                          className="font-mono-meta shrink-0 text-[10px] font-semibold"
                          style={{ color: 'var(--accent-primary)' }}
                        >
                          {entry.count}×
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onIgnoreWord(entry.normalized)}
                        aria-label={`Ignorar ${entry.word}`}
                        className="opacity-55 hover:opacity-100"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={onCheckContinuity}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[10.5px] font-semibold"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Checar furos
            </button>

            {continuityIssues === null ? (
              <p className="text-[10.5px] leading-snug" style={{ color: 'var(--ink-muted)' }}>
                Cruza o texto com olhos, cabelos e status vivo/morto das fichas do
                Universo.
              </p>
            ) : continuityIssues.length === 0 ? (
              <div
                className="flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10.5px]"
                style={{
                  borderColor: 'var(--badge-success)',
                  color: 'var(--badge-success)',
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                Nenhum furo encontrado.
              </div>
            ) : (
              <ul className="max-h-52 space-y-1.5 overflow-y-auto pr-0.5">
                {continuityIssues.map((issue) => (
                  <li
                    key={issue.id}
                    className="space-y-1 rounded-lg border p-2 text-[10.5px]"
                    style={{
                      backgroundColor: 'var(--surface-input)',
                      borderColor:
                        issue.severity === 'alta'
                          ? 'var(--badge-danger)'
                          : 'var(--badge-warning)',
                    }}
                  >
                    <div className="flex items-start gap-1 font-semibold" style={{ color: 'var(--ink-primary)' }}>
                      <AlertTriangle
                        className="mt-0.5 h-3 w-3 shrink-0"
                        style={{
                          color:
                            issue.severity === 'alta'
                              ? 'var(--badge-danger)'
                              : 'var(--badge-warning)',
                        }}
                      />
                      <span>{issue.title}</span>
                    </div>
                    <p style={{ color: 'var(--ink-secondary)' }}>{issue.detail}</p>
                    <button
                      type="button"
                      onClick={() => onOpenEntryPill(issue.entryId)}
                      className="text-[10px] font-semibold underline"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      Ver ficha de {issue.entryName}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Botão Versões (Snapshots) no rodapé */}
      <button
        type="button"
        onClick={onOpenVersions}
        className="mt-auto flex w-full items-center justify-center gap-1.5 rounded-lg border py-2 text-[10.5px] font-semibold"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--surface-input)',
          color: 'var(--ink-secondary)',
        }}
      >
        <History className="h-3.5 w-3.5" />
        Versões do capítulo
      </button>
    </aside>
  )
}
