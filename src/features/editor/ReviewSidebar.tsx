import { useRef, useState, type ChangeEvent } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  RotateCcw,
  SearchCheck,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react'
import type { ContinuityIssue } from '@/features/encyclopedia/continuityChecker'
import type { RepetitionReport } from '@/features/editor/repetitionDetector'

interface ReviewSidebarProps {
  report: RepetitionReport
  highlightEnabled: boolean
  minLength: number
  activeWord: string | null
  ignoredWords: string[]
  continuityIssues: ContinuityIssue[] | null
  importing: boolean
  importFeedback: { kind: 'ok' | 'error'; text: string } | null
  onToggleHighlight: () => void
  onChangeMinLength: (next: number) => void
  onSelectWord: (normalized: string) => void
  onIgnoreWord: (normalized: string) => void
  onResetIgnored: () => void
  onCheckContinuity: () => void
  onOpenEntryPill: (entryId: string) => void
  onImportDocx: (file: File) => void
  onClose: () => void
}

export function ReviewSidebar({
  report,
  highlightEnabled,
  minLength,
  activeWord,
  ignoredWords,
  continuityIssues,
  importing,
  importFeedback,
  onToggleHighlight,
  onChangeMinLength,
  onSelectWord,
  onIgnoreWord,
  onResetIgnored,
  onCheckContinuity,
  onOpenEntryPill,
  onImportDocx,
  onClose,
}: ReviewSidebarProps) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [subTab, setSubTab] = useState<'repetitions' | 'continuity'>('repetitions')

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    onImportDocx(file)
  }

  return (
    <aside
      aria-label="Revisão e continuidade"
      className="studio-panel flex flex-col gap-3 rounded-2xl border p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2
            className="flex items-center gap-1.5 text-sm font-semibold"
            style={{ color: 'var(--ink-primary)' }}
          >
            <SearchCheck
              className="h-4 w-4"
              style={{ color: 'var(--accent-primary)' }}
            />
            Revisão Local
          </h2>
          <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Repetições e furos de continuidade
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar painel de revisão"
          className="rounded-md p-1"
          style={{ color: 'var(--ink-muted)' }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Sub-abas: Repetições / Continuidade */}
      <div
        className="grid grid-cols-2 gap-1 rounded-lg border p-0.5"
        style={{
          backgroundColor: 'var(--surface-input)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <button
          type="button"
          onClick={() => setSubTab('repetitions')}
          className="rounded-md px-2 py-1 text-[11px] font-semibold"
          style={{
            backgroundColor:
              subTab === 'repetitions' ? 'var(--accent-soft)' : 'transparent',
            color:
              subTab === 'repetitions'
                ? 'var(--accent-primary)'
                : 'var(--ink-muted)',
          }}
        >
          Repetições ({report.totalRepeatedWords})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('continuity')}
          className="rounded-md px-2 py-1 text-[11px] font-semibold"
          style={{
            backgroundColor:
              subTab === 'continuity' ? 'var(--accent-soft)' : 'transparent',
            color:
              subTab === 'continuity'
                ? 'var(--accent-primary)'
                : 'var(--ink-muted)',
          }}
        >
          Continuidade
          {continuityIssues && continuityIssues.length > 0
            ? ` (${continuityIssues.length})`
            : ''}
        </button>
      </div>

      {subTab === 'continuity' ? (
        <div className="space-y-3">
          <button
            type="button"
            onClick={onCheckContinuity}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--ink-on-accent)',
            }}
          >
            <ShieldAlert className="h-4 w-4" />
            Checar furos
          </button>

          {continuityIssues === null ? (
            <div
              className="rounded-xl border border-dashed px-3 py-6 text-center text-[11px]"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-muted)',
              }}
            >
              Cruza o texto do capítulo com atributos de personagens da Wiki
              (cor dos olhos, cabelos e status vivo/morto).
            </div>
          ) : continuityIssues.length === 0 ? (
            <div
              className="flex items-center gap-2 rounded-xl border px-3 py-3 text-xs"
              style={{
                borderColor: 'var(--badge-success)',
                color: 'var(--badge-success)',
                backgroundColor: 'rgba(121, 180, 115, 0.1)',
              }}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Nenhum furo detectado neste capítulo.
            </div>
          ) : (
            <ul className="max-h-[40vh] space-y-2 overflow-y-auto pr-0.5">
              {continuityIssues.map((issue) => (
                <li
                  key={issue.id}
                  className="space-y-1.5 rounded-xl border p-2.5"
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor:
                      issue.severity === 'alta'
                        ? 'var(--badge-danger)'
                        : 'var(--badge-warning)',
                  }}
                >
                  <div className="flex items-start gap-1.5">
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      style={{
                        color:
                          issue.severity === 'alta'
                            ? 'var(--badge-danger)'
                            : 'var(--badge-warning)',
                      }}
                    />
                    <span
                      className="text-xs font-semibold leading-tight"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {issue.title}
                    </span>
                  </div>
                  <p
                    className="text-[11px] leading-snug"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {issue.detail}
                  </p>
                  <blockquote
                    className="font-editorial border-l-2 pl-2 text-[10px] italic"
                    style={{
                      borderColor: 'var(--border-strong)',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    &ldquo;{issue.excerpt}&rdquo;
                  </blockquote>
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
      ) : (
        <>
          <div
            className="space-y-2.5 rounded-xl border p-3"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-medium"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Destacar no texto
              </span>
              <button
                type="button"
                onClick={onToggleHighlight}
                aria-pressed={highlightEnabled}
                className="flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold"
                style={{
                  backgroundColor: highlightEnabled
                    ? 'var(--accent-soft)'
                    : 'transparent',
                  borderColor: highlightEnabled
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                  color: highlightEnabled
                    ? 'var(--accent-primary)'
                    : 'var(--ink-muted)',
                }}
              >
                {highlightEnabled ? (
                  <>
                    <Eye className="h-3 w-3" />
                    Ativo
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3 w-3" />
                    Oculto
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                Tamanho mínimo
              </span>
              <div className="flex gap-1">
                {[4, 5, 6].map((len) => {
                  const active = minLength === len
                  return (
                    <button
                      key={len}
                      type="button"
                      onClick={() => onChangeMinLength(len)}
                      className="font-mono-meta rounded border px-2 py-0.5 text-[10px] font-medium"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent-primary)'
                          : 'transparent',
                        borderColor: active
                          ? 'var(--accent-primary)'
                          : 'var(--border-subtle)',
                        color: active
                          ? 'var(--ink-on-accent)'
                          : 'var(--ink-secondary)',
                      }}
                    >
                      {len}+
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between px-0.5 text-[11px]">
            <span style={{ color: 'var(--ink-secondary)' }}>
              <strong
                className="font-mono-meta"
                style={{ color: 'var(--ink-primary)' }}
              >
                {report.totalRepeatedWords}
              </strong>{' '}
              {report.totalRepeatedWords === 1
                ? 'termo repetido'
                : 'termos repetidos'}
            </span>
            {ignoredWords.length > 0 ? (
              <button
                type="button"
                onClick={onResetIgnored}
                className="flex items-center gap-1 text-[10px] hover:underline"
                style={{ color: 'var(--accent-primary)' }}
              >
                <RotateCcw className="h-3 w-3" />
                Restaurar ({ignoredWords.length})
              </button>
            ) : null}
          </div>

          <div className="max-h-[36vh] flex-1 space-y-1.5 overflow-y-auto pr-0.5">
            {report.entries.length === 0 ? (
              <div
                className="rounded-xl border border-dashed px-3 py-6 text-center text-[11px]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-muted)',
                }}
              >
                Nenhuma repetição relevante detectada neste capítulo.
              </div>
            ) : (
              report.entries.map((entry) => {
                const isSelected = activeWord === entry.normalized
                return (
                  <div
                    key={entry.normalized}
                    className="flex items-center gap-1 rounded-lg border px-2.5 py-2 transition-colors"
                    style={{
                      backgroundColor: isSelected
                        ? 'var(--accent-soft)'
                        : 'var(--surface-input)',
                      borderColor: isSelected
                        ? 'var(--accent-primary)'
                        : 'var(--border-subtle)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectWord(entry.normalized)}
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                    >
                      <div className="min-w-0">
                        <span
                          className="block truncate text-xs font-semibold"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {entry.word}
                        </span>
                        <span
                          className="font-mono-meta text-[10px]"
                          style={{
                            color: entry.isNearby
                              ? 'var(--badge-warning)'
                              : 'var(--ink-muted)',
                          }}
                        >
                          {entry.isNearby
                            ? `Próximas (dist. ${entry.minGapWords} pal.)`
                            : `Menor dist. ${entry.minGapWords} pal.`}
                        </span>
                      </div>
                      <span
                        className="font-mono-meta shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-primary)',
                        }}
                      >
                        {entry.count}×
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onIgnoreWord(entry.normalized)}
                      title="Ignorar nesta sessão"
                      aria-label={`Ignorar palavra ${entry.word}`}
                      className="rounded p-1 hover:opacity-100"
                      style={{ color: 'var(--ink-muted)', opacity: 0.75 }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )
              })
            )}
          </div>
        </>
      )}

      {/* Importação rápida de .docx */}
      <div
        className="space-y-2 border-t pt-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <input
          ref={fileRef}
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={handleFile}
          className="hidden"
        />
        <button
          type="button"
          disabled={importing}
          onClick={() => fileRef.current?.click()}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-medium disabled:opacity-60"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-secondary)',
            backgroundColor: 'var(--surface-input)',
          }}
        >
          <Upload className="h-3.5 w-3.5" />
          {importing ? 'Lendo documento...' : 'Importar capítulo (.docx)'}
        </button>

        {importFeedback ? (
          <p
            role="status"
            className="rounded-lg px-2.5 py-1.5 text-[10px]"
            style={{
              backgroundColor:
                importFeedback.kind === 'ok'
                  ? 'rgba(121, 180, 115, 0.14)'
                  : 'rgba(217, 93, 93, 0.14)',
              color:
                importFeedback.kind === 'ok'
                  ? 'var(--badge-success)'
                  : 'var(--badge-danger)',
            }}
          >
            {importFeedback.text}
          </p>
        ) : null}
      </div>
    </aside>
  )
}
