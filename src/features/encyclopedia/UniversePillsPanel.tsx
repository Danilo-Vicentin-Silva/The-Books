import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Pill,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { createUniverseEntry, updateUniverseEntry } from '@/db/repositories'
import {
  UNIVERSE_CATEGORIES,
  VITAL_STATUS_META,
  getCategoryMeta,
} from '@/features/encyclopedia/universeMeta'
import type {
  CharacterVitalStatus,
  UniverseCategory,
  UniverseEntry,
} from '@/types/studio'

interface UniversePillsPanelProps {
  bookId: string
  entries: UniverseEntry[]
  selectedEntryId: string | null
  onSelectEntry: (id: string | null) => void
  onOpenInWiki: (id: string) => void
  onClose: () => void
}

function PillInlineEditor({
  entry,
  onBack,
  onOpenInWiki,
}: {
  entry: UniverseEntry
  onBack: () => void
  onOpenInWiki: (id: string) => void
}) {
  const [summary, setSummary] = useState(entry.summary)
  const [notes, setNotes] = useState(entry.notes)
  const [eyeColor, setEyeColor] = useState(entry.eyeColor ?? '')
  const [vitalStatus, setVitalStatus] = useState<CharacterVitalStatus>(
    entry.vitalStatus ?? 'vivo',
  )
  const [savedMsg, setSavedMsg] = useState(false)

  const handleSave = async () => {
    await updateUniverseEntry(entry.id, {
      summary,
      notes,
      eyeColor: entry.category === 'personagem' ? eyeColor : entry.eyeColor,
      vitalStatus:
        entry.category === 'personagem' ? vitalStatus : entry.vitalStatus,
    })
    setSavedMsg(true)
    window.setTimeout(() => setSavedMsg(false), 1800)
  }

  const meta = getCategoryMeta(entry.category)
  const Icon = meta.icon

  const fieldStyle = {
    backgroundColor: 'var(--surface-input)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--ink-primary)',
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 text-[11px] font-medium"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar
        </button>
        <button
          type="button"
          onClick={() => onOpenInWiki(entry.id)}
          className="flex items-center gap-1 text-[11px] font-medium hover:underline"
          style={{ color: 'var(--accent-primary)' }}
        >
          Abrir na Wiki
          <ExternalLink className="h-3 w-3" />
        </button>
      </div>

      <div className="flex items-center gap-2.5">
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border-strong)',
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
            <Icon className="h-5 w-5" />
          )}
        </span>
        <div className="min-w-0">
          <h3
            className="font-display truncate text-xl font-semibold leading-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            {entry.name}
          </h3>
          <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
            {meta.singular}
          </span>
        </div>
      </div>

      {entry.category === 'personagem' ? (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="pill-eyes"
              className="mb-0.5 block text-[10px]"
              style={{ color: 'var(--ink-muted)' }}
            >
              Olhos
            </label>
            <input
              id="pill-eyes"
              type="text"
              value={eyeColor}
              onChange={(e) => setEyeColor(e.target.value)}
              className="w-full rounded border px-2 py-1 text-xs outline-none"
              style={fieldStyle}
            />
          </div>
          <div>
            <label
              htmlFor="pill-status"
              className="mb-0.5 block text-[10px]"
              style={{ color: 'var(--ink-muted)' }}
            >
              Status
            </label>
            <select
              id="pill-status"
              value={vitalStatus}
              onChange={(e) =>
                setVitalStatus(e.target.value as CharacterVitalStatus)
              }
              className="w-full rounded border px-2 py-1 text-xs outline-none"
              style={fieldStyle}
            >
              {(Object.keys(VITAL_STATUS_META) as CharacterVitalStatus[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {VITAL_STATUS_META[key].label}
                  </option>
                ),
              )}
            </select>
          </div>
        </div>
      ) : null}

      <div>
        <label
          htmlFor="pill-summary"
          className="mb-0.5 block text-[10px]"
          style={{ color: 'var(--ink-muted)' }}
        >
          Resumo
        </label>
        <textarea
          id="pill-summary"
          rows={3}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          className="font-editorial w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
          style={fieldStyle}
        />
      </div>

      <div>
        <label
          htmlFor="pill-notes"
          className="mb-0.5 block text-[10px]"
          style={{ color: 'var(--ink-muted)' }}
        >
          Notas rápidas
        </label>
        <textarea
          id="pill-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="font-editorial w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
          style={fieldStyle}
        />
      </div>

      {entry.customFields.length > 0 ? (
        <div
          className="space-y-1 rounded-lg border p-2.5 text-[11px]"
          style={{
            backgroundColor: 'var(--surface-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {entry.customFields.map((field) => (
            <div key={field.id} className="flex justify-between gap-2">
              <span style={{ color: 'var(--ink-muted)' }}>{field.label}:</span>
              <span
                className="text-right font-medium"
                style={{ color: 'var(--ink-primary)' }}
              >
                {field.value}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2 pt-1">
        {savedMsg ? (
          <span
            role="status"
            className="font-mono-meta flex items-center gap-1 text-[10px]"
            style={{ color: 'var(--badge-success)' }}
          >
            <CheckCircle2 className="h-3 w-3" />
            Salvo
          </span>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => void handleSave()}
          className="rounded-lg px-3.5 py-1.5 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--ink-on-accent)',
          }}
        >
          Salvar pílula
        </button>
      </div>
    </div>
  )
}

export function UniversePillsPanel({
  bookId,
  entries,
  selectedEntryId,
  onSelectEntry,
  onOpenInWiki,
  onClose,
}: UniversePillsPanelProps) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<UniverseCategory | 'todos'>('todos')
  const [quickCreating, setQuickCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newCat, setNewCat] = useState<UniverseCategory>('personagem')

  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === selectedEntryId) ?? null,
    [entries, selectedEntryId],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return entries.filter((entry) => {
      if (category !== 'todos' && entry.category !== category) return false
      if (!q) return true
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q)
      )
    })
  }, [entries, category, search])

  const handleQuickCreate = async () => {
    if (!newName.trim()) return
    const created = await createUniverseEntry(bookId, {
      category: newCat,
      name: newName,
      aliases: [],
      summary: '',
      notes: '',
      vitalStatus: newCat === 'personagem' ? 'vivo' : undefined,
      customFields: [],
      tags: [],
    })
    setNewName('')
    setQuickCreating(false)
    onSelectEntry(created.id)
  }

  return (
    <aside
      aria-label="Pílulas do Universo"
      className="studio-panel flex flex-col gap-3 rounded-2xl border p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2
            className="flex items-center gap-1.5 text-sm font-semibold"
            style={{ color: 'var(--ink-primary)' }}
          >
            <Pill className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            Pílulas
          </h2>
          <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Fichas rápidas sem sair do texto
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar pílulas"
          className="rounded-md p-1"
          style={{ color: 'var(--ink-muted)' }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {selectedEntry ? (
        <PillInlineEditor
          key={`${selectedEntry.id}_${selectedEntry.updatedAt}`}
          entry={selectedEntry}
          onBack={() => onSelectEntry(null)}
          onOpenInWiki={onOpenInWiki}
        />
      ) : (
        <>
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                style={{ color: 'var(--ink-muted)' }}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar ficha..."
                className="w-full rounded-lg border py-1.5 pr-2 pl-8 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => setQuickCreating((prev) => !prev)}
              aria-label="Nova ficha rápida"
              className="flex items-center justify-center rounded-lg px-2.5"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--ink-on-accent)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {quickCreating ? (
            <div
              className="space-y-2 rounded-xl border p-2.5"
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <input
                type="text"
                placeholder="Nome da nova ficha"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded border px-2 py-1 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
              <div className="flex gap-1.5">
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as UniverseCategory)}
                  className="flex-1 rounded border px-2 py-1 text-[11px] outline-none"
                  style={{
                    backgroundColor: 'var(--surface-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  {UNIVERSE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.singular}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleQuickCreate()}
                  className="rounded px-2.5 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--ink-on-accent)',
                  }}
                >
                  Criar
                </button>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setCategory('todos')}
              className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor:
                  category === 'todos' ? 'var(--accent-soft)' : 'transparent',
                borderColor:
                  category === 'todos'
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                color:
                  category === 'todos' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              }}
            >
              Todos
            </button>
            {UNIVERSE_CATEGORIES.map((c) => {
              const active = category === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    borderColor: active
                      ? 'var(--accent-primary)'
                      : 'var(--border-subtle)',
                    color: active ? 'var(--ink-primary)' : 'var(--ink-muted)',
                  }}
                >
                  {c.label}
                </button>
              )
            })}
          </div>

          <ul className="max-h-[48vh] space-y-2 overflow-y-auto pr-0.5">
            {filtered.length === 0 ? (
              <li
                className="rounded-xl border border-dashed px-3 py-6 text-center text-[11px]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-muted)',
                }}
              >
                Nenhuma ficha ainda. Crie uma na Wiki ou pelo botão +.
              </li>
            ) : (
              filtered.map((entry) => {
                const meta = getCategoryMeta(entry.category)
                const Icon = meta.icon
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => onSelectEntry(entry.id)}
                      className="w-full rounded-xl border p-2.5 text-left transition-colors"
                      style={{
                        backgroundColor: 'var(--surface-input)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg"
                          style={{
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
                            <Icon className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className="truncate text-xs font-semibold"
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {entry.name}
                          </p>
                          <div className="flex flex-wrap gap-1.5 text-[10px]">
                            <span style={{ color: 'var(--ink-muted)' }}>
                              {meta.singular}
                            </span>
                            {entry.eyeColor ? (
                              <span style={{ color: 'var(--ink-secondary)' }}>
                                • Olhos: {entry.eyeColor}
                              </span>
                            ) : null}
                            {entry.vitalStatus && entry.category === 'personagem' ? (
                              <span
                                style={{
                                  color: VITAL_STATUS_META[entry.vitalStatus].colorVar,
                                }}
                              >
                                • {VITAL_STATUS_META[entry.vitalStatus].label}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                      {entry.summary ? (
                        <p
                          className="font-editorial mt-1.5 line-clamp-2 text-[11px] leading-snug"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          {entry.summary}
                        </p>
                      ) : null}
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </>
      )}
    </aside>
  )
}
