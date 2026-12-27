import { useState } from 'react'
import { ArrowRight, Check, Pencil, X } from 'lucide-react'
import { updateUniverseEntry } from '@/db/repositories'
import {
  VITAL_STATUS_META,
  getCategoryMeta,
  getInitials,
} from '@/features/encyclopedia/universeMeta'
import type { UniverseEntry } from '@/types/studio'

interface InlineUniversePillPopoverProps {
  entry: UniverseEntry
  anchor: { x: number; y: number }
  onClose: () => void
  onOpenInUniverse: (entryId: string) => void
}

export function InlineUniversePillPopover({
  entry,
  anchor,
  onClose,
  onOpenInUniverse,
}: InlineUniversePillPopoverProps) {
  const [editing, setEditing] = useState(false)
  const [summary, setSummary] = useState(entry.summary)
  const [catchphrase, setCatchphrase] = useState(entry.catchphrase ?? '')
  const [subdivision, setSubdivision] = useState(entry.subdivision ?? '')
  const [notes, setNotes] = useState(entry.notes)
  const [saving, setSaving] = useState(false)

  const catMeta = getCategoryMeta(entry.category)

  const popoverW = 324
  const maxLeft =
    typeof window !== 'undefined' ? window.innerWidth - popoverW - 16 : 800
  const maxTop = typeof window !== 'undefined' ? window.innerHeight - 440 : 300
  const left = Math.max(16, Math.min(anchor.x + 12, maxLeft))
  const top = Math.max(48, Math.min(anchor.y + 12, maxTop))

  const handleSave = async () => {
    setSaving(true)
    try {
      await updateUniverseEntry(entry.id, {
        summary,
        catchphrase,
        subdivision,
        notes,
      })
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-label={`Ficha rápida: ${entry.name}`}
      className="glass-card fixed z-[60] flex max-h-[460px] w-[324px] flex-col overflow-hidden rounded-2xl border shadow-2xl"
      style={{
        left,
        top,
        borderColor: 'var(--border-strong)',
        backgroundColor: 'color-mix(in srgb, var(--surface-elevated) 94%, transparent)',
      }}
    >
      {/* Topo estilo pílula */}
      <div
        className="flex items-center justify-between gap-2 border-b px-3 py-2"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--surface-input)',
        }}
      >
        <div className="flex min-w-0 items-center gap-1.5 text-[10px]">
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          />
          <span
            className="truncate font-semibold"
            style={{ color: 'var(--ink-primary)' }}
          >
            {entry.name}
          </span>
          <span style={{ color: 'var(--ink-muted)' }}>|</span>
          <span
            className="shrink-0 text-[9px] font-semibold tracking-wider uppercase"
            style={{ color: 'var(--accent-primary)' }}
          >
            {catMeta.singular}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar pílula"
          className="rounded p-0.5 hover:opacity-80"
          style={{ color: 'var(--ink-muted)' }}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Corpo */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        <div className="flex items-start gap-3">
          <div
            className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            {entry.imageDataUrl ? (
              <img
                src={entry.imageDataUrl}
                alt={entry.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="font-display text-xl font-bold">
                {getInitials(entry.name)}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <span
              className="block text-[9px] font-semibold tracking-[0.14em] uppercase"
              style={{ color: 'var(--accent-primary)' }}
            >
              {catMeta.singular}
            </span>
            <h3
              className="font-display truncate text-xl font-semibold uppercase leading-tight"
              style={{ color: 'var(--ink-primary)' }}
            >
              {entry.name}
            </h3>
            {entry.summary ? (
              <p
                className="font-editorial mt-0.5 line-clamp-2 text-[11px] italic"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {entry.summary}
              </p>
            ) : null}
          </div>
        </div>

        {editing ? (
          <div className="space-y-2 text-[11px]">
            <label className="block" style={{ color: 'var(--ink-muted)' }}>
              Subdivisão / Grupo
              <input
                type="text"
                value={subdivision}
                onChange={(e) => setSubdivision(e.target.value)}
                className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
            </label>
            <label className="block" style={{ color: 'var(--ink-muted)' }}>
              Resumo curto
              <input
                type="text"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
            </label>
            <label className="block" style={{ color: 'var(--ink-muted)' }}>
              Frase marcante
              <input
                type="text"
                value={catchphrase}
                onChange={(e) => setCatchphrase(e.target.value)}
                className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
            </label>
            <label className="block" style={{ color: 'var(--ink-muted)' }}>
              Notas
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
            </label>
          </div>
        ) : (
          <>
            {entry.catchphrase ? (
              <blockquote
                className="font-editorial border-l-2 pl-2.5 text-[11.5px] italic leading-relaxed"
                style={{
                  borderColor: 'var(--accent-primary)',
                  color: 'var(--ink-primary)',
                }}
              >
                &ldquo;{entry.catchphrase}&rdquo;
              </blockquote>
            ) : null}

            {/* Chips */}
            <div className="flex flex-wrap gap-1.5">
              {entry.subdivision ? (
                <span
                  className="rounded-md border px-2 py-0.5 text-[10px]"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--surface-input)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  Grupo: <strong style={{ color: 'var(--ink-primary)' }}>{entry.subdivision}</strong>
                </span>
              ) : null}
              {entry.vitalStatus ? (
                <span
                  className="rounded-md border px-2 py-0.5 text-[10px]"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--surface-input)',
                    color: VITAL_STATUS_META[entry.vitalStatus].colorVar,
                  }}
                >
                  {VITAL_STATUS_META[entry.vitalStatus].label}
                </span>
              ) : null}
              {entry.eyeColor ? (
                <span
                  className="rounded-md border px-2 py-0.5 text-[10px]"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--surface-input)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  Olhos: <strong style={{ color: 'var(--ink-primary)' }}>{entry.eyeColor}</strong>
                </span>
              ) : null}
              {entry.hairColor ? (
                <span
                  className="rounded-md border px-2 py-0.5 text-[10px]"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--surface-input)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  Cabelos: <strong style={{ color: 'var(--ink-primary)' }}>{entry.hairColor}</strong>
                </span>
              ) : null}
            </div>

            {entry.customFields.length > 0 ? (
              <div className="space-y-1">
                {entry.customFields.slice(0, 4).map((f) => (
                  <div
                    key={f.id}
                    className="rounded-lg border px-2.5 py-1.5 text-[11px]"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--surface-input)',
                    }}
                  >
                    <span
                      className="block text-[9px] font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {f.label}
                    </span>
                    <span style={{ color: 'var(--ink-secondary)' }}>{f.value}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {entry.notes ? (
              <div>
                <span
                  className="mb-1 block text-[9px] font-semibold tracking-[0.14em] uppercase"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Notas
                </span>
                <p
                  className="whitespace-pre-wrap text-[11.5px] leading-relaxed"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {entry.notes}
                </p>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Rodapé de ações */}
      <footer
        className="flex items-center justify-between gap-2 border-t px-3 py-2"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--surface-input)',
        }}
      >
        {editing ? (
          <>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-md border px-2.5 py-1 text-[10.5px]"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="flex items-center gap-1 rounded-md px-3 py-1 text-[10.5px] font-semibold"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--ink-on-accent)',
              }}
            >
              <Check className="h-3 w-3" />
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="flex items-center gap-1 rounded-md border px-2.5 py-1 text-[10.5px] font-medium"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              <Pencil className="h-3 w-3" />
              Editar aqui
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenInUniverse(entry.id)
                onClose()
              }}
              className="flex items-center gap-1 rounded-md px-2.5 py-1 text-[10.5px] font-semibold"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              Abrir no Universo
              <ArrowRight className="h-3 w-3" />
            </button>
          </>
        )}
      </footer>
    </div>
  )
}
