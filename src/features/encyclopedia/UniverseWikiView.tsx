import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  Activity,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Eye,
  Heart,
  Image as ImageIcon,
  ImagePlus,
  Link2,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Swords,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import {
  addUniverseAsset,
  createUniverseEntry,
  deleteUniverseAsset,
  deleteUniverseEntry,
  restoreUniverseEntry,
  setBookUniverseGroup,
  softDeleteUniverseEntry,
  updateUniverseEntry,
  type UniverseEntryDraftInput,
} from '@/db/repositories'
import {
  analyzeUniverse,
  computeEntryCompleteness,
  findUncatalogedNames,
} from '@/features/encyclopedia/universeDiagnostics'
import {
  UNIVERSE_CATEGORIES,
  VITAL_STATUS_META,
  compressPortraitImage,
  getCategoryMeta,
  getInitials,
} from '@/features/encyclopedia/universeMeta'
import type {
  Book,
  Chapter,
  CharacterVitalStatus,
  UniverseAsset,
  UniverseCategory,
  UniverseCustomField,
  UniverseEntry,
} from '@/types/studio'

interface UniverseWikiViewProps {
  book: Book
  allBooks: Book[]
  chapters: Chapter[]
  entries: UniverseEntry[]
  trashedEntries: UniverseEntry[]
  assets: UniverseAsset[]
  focusedEntryId?: string | null
  onClearFocus?: () => void
}

function BentoEntryEditor({
  entry,
  filmstripEntries,
  bookTitle,
  onSelectEntry,
  onBack,
  onTrash,
}: {
  entry: UniverseEntry
  filmstripEntries: UniverseEntry[]
  bookTitle: string
  onSelectEntry: (id: string) => void
  onBack: () => void
  onTrash: (id: string) => void
}) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [name, setName] = useState(entry.name)
  const [summary, setSummary] = useState(entry.summary)
  const [catchphrase, setCatchphrase] = useState(entry.catchphrase ?? '')
  const [aliasesText, setAliasesText] = useState(entry.aliases.join(', '))
  const [subdivision, setSubdivision] = useState(entry.subdivision ?? '')
  const [eyeColor, setEyeColor] = useState(entry.eyeColor ?? '')
  const [hairColor, setHairColor] = useState(entry.hairColor ?? '')
  const [vitalStatus, setVitalStatus] = useState<CharacterVitalStatus>(
    entry.vitalStatus ?? 'vivo',
  )
  const [physicalDescription, setPhysicalDescription] = useState(
    entry.physicalDescription ?? '',
  )
  const [personality, setPersonality] = useState(entry.personality ?? '')
  const [characterArc, setCharacterArc] = useState(entry.characterArc ?? '')
  const [allies, setAllies] = useState(entry.allies ?? '')
  const [enemies, setEnemies] = useState(entry.enemies ?? '')
  const [notes, setNotes] = useState(entry.notes)
  const [customFields, setCustomFields] = useState<UniverseCustomField[]>(
    entry.customFields,
  )
  const [savedFlag, setSavedFlag] = useState(true)

  const persist = (patch: Partial<UniverseEntryDraftInput>) => {
    setSavedFlag(false)
    void updateUniverseEntry(entry.id, patch).then(() => setSavedFlag(true))
  }

  const handleImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const dataUrl = await compressPortraitImage(file)
    persist({ imageDataUrl: dataUrl })
  }

  const catMeta = getCategoryMeta(entry.category)
  const isCharacter = entry.category === 'personagem'

  const label1 = isCharacter ? 'Descrição física' : 'Descrição'
  const label2 = isCharacter ? 'Personalidade' : 'Características'
  const label3 = isCharacter ? 'Arco do personagem' : 'História / Papel'
  const label4 = isCharacter ? 'Aliados' : 'Conexões'
  const label5 = isCharacter ? 'Inimigos' : 'Conflitos / Tensões'

  return (
    <div className="space-y-4">
      {/* Cabeçalho da ficha */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[10.5px] font-semibold tracking-[0.16em] uppercase">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 rounded-full border px-2.5 py-1 transition-colors hover:opacity-90"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            <ChevronLeft className="h-3 w-3" />
            {catMeta.label}
          </button>
          <span style={{ color: 'var(--ink-muted)' }}>
            {bookTitle} · {catMeta.singular}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="font-mono-meta text-[10px] tracking-widest uppercase"
            style={{ color: savedFlag ? 'var(--badge-success)' : 'var(--ink-muted)' }}
          >
            {savedFlag ? 'SALVO' : 'SALVANDO...'}
          </span>
          <button
            type="button"
            onClick={() => onTrash(entry.id)}
            title="Mover para lixeira"
            aria-label="Mover ficha para lixeira"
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

      {/* Filmstrip horizontal de retratos */}
      {filmstripEntries.length > 0 ? (
        <div
          aria-label="Trocar ficha rapidamente"
          className="flex gap-2 overflow-x-auto pb-2"
        >
          {filmstripEntries.map((item) => {
            const active = item.id === entry.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectEntry(item.id)}
                className="group relative flex w-[82px] shrink-0 flex-col overflow-hidden rounded-xl border transition-all"
                style={{
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  boxShadow: active
                    ? '0 0 0 1px var(--accent-primary), 0 0 14px color-mix(in srgb, var(--accent-primary) 30%, transparent)'
                    : undefined,
                }}
              >
                <div
                  className="flex h-16 w-full items-center justify-center overflow-hidden"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  {item.imageDataUrl ? (
                    <img
                      src={item.imageDataUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="font-display text-lg font-bold">
                      {getInitials(item.name)}
                    </span>
                  )}
                </div>
                <span
                  className="truncate px-1.5 py-1 text-center text-[8.5px] font-semibold tracking-wider uppercase"
                  style={{
                    backgroundColor: active
                      ? 'var(--accent-soft)'
                      : 'var(--surface-input)',
                    color: active ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                  }}
                >
                  {item.name}
                </span>
              </button>
            )
          })}
        </div>
      ) : null}

      {/* Corpo 2 Colunas estilo AUTOR */}
      <div className="grid items-start gap-5 lg:grid-cols-[248px_minmax(0,1fr)]">
        {/* Esquerda: Retrato grande + Frase marcante + Atributos */}
        <aside className="space-y-4">
          <div
            className="group relative aspect-[3/4] w-full overflow-hidden rounded-2xl border"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--surface-paper)',
            }}
          >
            {entry.imageDataUrl ? (
              <img
                src={entry.imageDataUrl}
                alt={entry.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className="flex h-full w-full flex-col items-center justify-center gap-2"
                style={{ color: 'var(--accent-primary)' }}
              >
                <span className="font-display text-6xl font-bold opacity-35">
                  {getInitials(name || entry.name)}
                </span>
                <span className="text-[10px] uppercase tracking-widest opacity-60">
                  Sem retrato
                </span>
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleImage(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="absolute right-2.5 bottom-2.5 flex items-center gap-1 rounded-full border border-white/25 bg-black/65 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm transition-opacity hover:bg-black/80"
            >
              <ImagePlus className="h-3 w-3" />
              {entry.imageDataUrl ? 'Trocar' : 'Adicionar'}
            </button>
          </div>

          {/* Frase marcante */}
          <div
            className="space-y-1.5 border-l-2 pl-3"
            style={{ borderColor: 'var(--accent-primary)' }}
          >
            <span
              className="block text-[9px] font-semibold tracking-[0.18em] uppercase"
              style={{ color: 'var(--ink-muted)' }}
            >
              Frase marcante
            </span>
            <textarea
              rows={3}
              value={catchphrase}
              onChange={(e) => {
                setCatchphrase(e.target.value)
                persist({ catchphrase: e.target.value })
              }}
              placeholder="Uma fala que define a voz deste personagem..."
              className="font-editorial w-full resize-none bg-transparent text-xs italic leading-relaxed outline-none"
              style={{ color: 'var(--ink-primary)' }}
            />
          </div>

          {/* Atributos */}
          <div
            className="glass-card space-y-2.5 rounded-2xl border p-3.5 text-[11px]"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span
              className="block text-[9.5px] font-semibold tracking-[0.18em] uppercase"
              style={{ color: 'var(--ink-muted)' }}
            >
              Atributos
            </span>
            <label className="block" style={{ color: 'var(--ink-muted)' }}>
              <span className="text-[9px] uppercase tracking-wider">Apelidos</span>
              <input
                type="text"
                value={aliasesText}
                onChange={(e) => {
                  setAliasesText(e.target.value)
                  persist({
                    aliases: e.target.value
                      .split(',')
                      .map((a) => a.trim())
                      .filter(Boolean),
                  })
                }}
                placeholder="separados por vírgula"
                className="mt-0.5 w-full rounded border bg-transparent px-2 py-1 text-xs outline-none"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
            </label>
            <label className="block" style={{ color: 'var(--ink-muted)' }}>
              <span className="text-[9px] uppercase tracking-wider">Grupo / Subdivisão</span>
              <input
                type="text"
                value={subdivision}
                onChange={(e) => {
                  setSubdivision(e.target.value)
                  persist({ subdivision: e.target.value })
                }}
                placeholder="Ex.: Cerulean"
                className="mt-0.5 w-full rounded border bg-transparent px-2 py-1 text-xs outline-none"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
            </label>
            {isCharacter ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block" style={{ color: 'var(--ink-muted)' }}>
                    <span className="text-[9px] uppercase tracking-wider">Olhos</span>
                    <input
                      type="text"
                      value={eyeColor}
                      onChange={(e) => {
                        setEyeColor(e.target.value)
                        persist({ eyeColor: e.target.value })
                      }}
                      className="mt-0.5 w-full rounded border bg-transparent px-2 py-1 text-xs outline-none"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--ink-primary)',
                      }}
                    />
                  </label>
                  <label className="block" style={{ color: 'var(--ink-muted)' }}>
                    <span className="text-[9px] uppercase tracking-wider">Cabelos</span>
                    <input
                      type="text"
                      value={hairColor}
                      onChange={(e) => {
                        setHairColor(e.target.value)
                        persist({ hairColor: e.target.value })
                      }}
                      className="mt-0.5 w-full rounded border bg-transparent px-2 py-1 text-xs outline-none"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--ink-primary)',
                      }}
                    />
                  </label>
                </div>
                <label className="block" style={{ color: 'var(--ink-muted)' }}>
                  <span className="text-[9px] uppercase tracking-wider">Status vital</span>
                  <select
                    value={vitalStatus}
                    onChange={(e) => {
                      const next = e.target.value as CharacterVitalStatus
                      setVitalStatus(next)
                      persist({ vitalStatus: next })
                    }}
                    className="mt-0.5 w-full rounded border px-2 py-1 text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--surface-input)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    {(Object.keys(VITAL_STATUS_META) as CharacterVitalStatus[]).map((k) => (
                      <option key={k} value={k}>
                        {VITAL_STATUS_META[k].label}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : null}

            {/* Campos personalizados */}
            <div className="space-y-1.5 border-t pt-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center justify-between">
                <span className="text-[9px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  Extras
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = [
                      ...customFields,
                      { id: `fld_${Date.now()}`, label: 'Campo', value: '' },
                    ]
                    setCustomFields(next)
                    persist({ customFields: next })
                  }}
                  className="text-[10px] font-semibold"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  + Campo
                </button>
              </div>
              {customFields.map((fld, idx) => (
                <div key={fld.id} className="grid grid-cols-[1fr_1fr_auto] gap-1">
                  <input
                    type="text"
                    value={fld.label}
                    onChange={(e) => {
                      const next = [...customFields]
                      next[idx] = { ...fld, label: e.target.value }
                      setCustomFields(next)
                      persist({ customFields: next })
                    }}
                    className="min-w-0 rounded border bg-transparent px-1.5 py-0.5 text-[10.5px] outline-none"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                  />
                  <input
                    type="text"
                    value={fld.value}
                    onChange={(e) => {
                      const next = [...customFields]
                      next[idx] = { ...fld, value: e.target.value }
                      setCustomFields(next)
                      persist({ customFields: next })
                    }}
                    className="min-w-0 rounded border bg-transparent px-1.5 py-0.5 text-[10.5px] outline-none"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = customFields.filter((f) => f.id !== fld.id)
                      setCustomFields(next)
                      persist({ customFields: next })
                    }}
                    aria-label="Remover campo"
                    style={{ color: 'var(--badge-danger)' }}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Direita: Título + Papel + Bento Cards */}
        <div className="min-w-0 space-y-4">
          <div className="space-y-1.5">
            <input
              type="text"
              aria-label="Nome da ficha"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                persist({ name: e.target.value })
              }}
              className="font-display w-full rounded-xl border bg-transparent px-4 py-2 text-3xl font-semibold uppercase tracking-[0.06em] outline-none sm:text-4xl"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--ink-primary)',
              }}
            />
            <input
              type="text"
              aria-label="Resumo ou papel"
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value)
                persist({ summary: e.target.value })
              }}
              placeholder="Papel na história ou descrição em uma linha..."
              className="font-editorial w-full bg-transparent px-1 text-sm italic outline-none"
              style={{ color: 'var(--ink-secondary)' }}
            />
          </div>

          {/* Grid Bento */}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="glass-card space-y-2 rounded-2xl border p-4">
              <span
                className="flex items-center gap-1.5 text-[9.5px] font-semibold tracking-[0.18em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                <Eye className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
                {label1}
              </span>
              <textarea
                rows={4}
                value={physicalDescription}
                onChange={(e) => {
                  setPhysicalDescription(e.target.value)
                  persist({ physicalDescription: e.target.value })
                }}
                placeholder="Traços marcantes, porte, vestimentas..."
                className="w-full resize-y bg-transparent text-xs leading-relaxed outline-none"
                style={{ color: 'var(--ink-primary)' }}
              />
            </div>

            <div className="glass-card space-y-2 rounded-2xl border p-4">
              <span
                className="flex items-center gap-1.5 text-[9.5px] font-semibold tracking-[0.18em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                <Heart className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
                {label2}
              </span>
              <textarea
                rows={4}
                value={personality}
                onChange={(e) => {
                  setPersonality(e.target.value)
                  persist({ personality: e.target.value })
                }}
                placeholder="Temperamento, virtudes, medos, contradições..."
                className="w-full resize-y bg-transparent text-xs leading-relaxed outline-none"
                style={{ color: 'var(--ink-primary)' }}
              />
            </div>

            <div className="glass-card space-y-2 rounded-2xl border p-4 md:col-span-2">
              <span
                className="flex items-center gap-1.5 text-[9.5px] font-semibold tracking-[0.18em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                <Activity className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
                {label3}
              </span>
              <textarea
                rows={4}
                value={characterArc}
                onChange={(e) => {
                  setCharacterArc(e.target.value)
                  persist({ characterArc: e.target.value })
                }}
                placeholder="Origem, transformação e viradas ao longo da narrativa..."
                className="w-full resize-y bg-transparent text-xs leading-relaxed outline-none"
                style={{ color: 'var(--ink-primary)' }}
              />
            </div>

            <div className="glass-card space-y-2 rounded-2xl border p-4">
              <span
                className="flex items-center gap-1.5 text-[9.5px] font-semibold tracking-[0.18em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                <Users className="h-3.5 w-3.5" style={{ color: 'var(--badge-success)' }} />
                {label4}
              </span>
              <textarea
                rows={3}
                value={allies}
                onChange={(e) => {
                  setAllies(e.target.value)
                  persist({ allies: e.target.value })
                }}
                placeholder="Um por linha..."
                className="w-full resize-y bg-transparent text-xs leading-relaxed outline-none"
                style={{ color: 'var(--ink-primary)' }}
              />
            </div>

            <div className="glass-card space-y-2 rounded-2xl border p-4">
              <span
                className="flex items-center gap-1.5 text-[9.5px] font-semibold tracking-[0.18em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                <Swords className="h-3.5 w-3.5" style={{ color: 'var(--badge-danger)' }} />
                {label5}
              </span>
              <textarea
                rows={3}
                value={enemies}
                onChange={(e) => {
                  setEnemies(e.target.value)
                  persist({ enemies: e.target.value })
                }}
                placeholder="Rivais, ameaças, facções opostas..."
                className="w-full resize-y bg-transparent text-xs leading-relaxed outline-none"
                style={{ color: 'var(--ink-primary)' }}
              />
            </div>

            <div className="glass-card space-y-2 rounded-2xl border p-4 md:col-span-2">
              <span
                className="block text-[9.5px] font-semibold tracking-[0.18em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                Notas livres
              </span>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value)
                  persist({ notes: e.target.value })
                }}
                placeholder="Segredos, citações, pesquisas e curiosidades..."
                className="font-editorial w-full resize-y bg-transparent text-xs leading-relaxed outline-none"
                style={{ color: 'var(--ink-primary)' }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function UniverseWikiView({
  book,
  allBooks,
  chapters,
  entries,
  trashedEntries,
  assets,
  focusedEntryId,
  onClearFocus,
}: UniverseWikiViewProps) {
  const assetInputRef = useRef<HTMLInputElement | null>(null)
  const [section, setSection] = useState<'wiki' | 'acervo' | 'unificar' | 'sem-ficha' | 'lixeira'>(
    'wiki',
  )
  const [categoryFilter, setCategoryFilter] = useState<UniverseCategory | 'todos'>('todos')
  const [search, setSearch] = useState('')
  const [specialFilter, setSpecialFilter] = useState<'none' | 'missing' | 'no-catchphrase'>('none')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [collapsedSubs, setCollapsedSubs] = useState<Record<string, boolean>>({})
  const [diagOpen, setDiagOpen] = useState(false)

  const diagnostics = useMemo(
    () => analyzeUniverse(entries, chapters),
    [entries, chapters],
  )
  const uncataloged = useMemo(
    () => findUncatalogedNames(chapters, entries),
    [chapters, entries],
  )

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase()
    const missingSet = new Set(diagnostics.missingInChapters.map((e) => e.id))
    const noCatchSet = new Set(
      diagnostics.charactersWithoutCatchphrase.map((e) => e.id),
    )

    return entries.filter((entry) => {
      if (specialFilter === 'missing' && !missingSet.has(entry.id)) return false
      if (specialFilter === 'no-catchphrase' && !noCatchSet.has(entry.id)) return false
      if (categoryFilter !== 'todos' && entry.category !== categoryFilter) return false
      if (!q) return true
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.aliases.some((a) => a.toLowerCase().includes(q)) ||
        entry.tags.some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [entries, categoryFilter, specialFilter, search, diagnostics])

  const groupedBySub = useMemo(() => {
    const groups = new Map<string, UniverseEntry[]>()
    for (const e of filteredEntries) {
      const key = e.subdivision?.trim() || 'GERAL'
      const list = groups.get(key) ?? []
      list.push(e)
      groups.set(key, list)
    }
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
  }, [filteredEntries])

  const effectiveSelectedId = focusedEntryId ?? selectedId
  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === effectiveSelectedId) ?? null,
    [entries, effectiveSelectedId],
  )

  const filmstripEntries = useMemo(() => {
    if (!selectedEntry) return []
    return entries.filter((e) => e.category === selectedEntry.category)
  }, [entries, selectedEntry])

  const handleAddEntry = async () => {
    const cat: UniverseCategory =
      categoryFilter === 'todos' ? 'personagem' : categoryFilter
    const created = await createUniverseEntry(book.id, {
      category: cat,
      name: `Novo ${getCategoryMeta(cat).singular}`,
      aliases: [],
      summary: '',
      notes: '',
      customFields: [],
      tags: [],
      vitalStatus: cat === 'personagem' ? 'vivo' : undefined,
    })
    setSection('wiki')
    setSelectedId(created.id)
  }

  const handleUploadAsset = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const dataUrl = await compressPortraitImage(file)
    await addUniverseAsset(book.id, file.name.replace(/\.[^.]+$/, ''), dataUrl)
  }

  const toggleAllSubs = () => {
    const anyOpen = groupedBySub.some(([k]) => !collapsedSubs[k])
    const next: Record<string, boolean> = {}
    groupedBySub.forEach(([k]) => {
      next[k] = anyOpen
    })
    setCollapsedSubs(next)
  }

  return (
    <div className="space-y-4">
      {/* Barra Superior Horizontal Única */}
      <header className="flex flex-nowrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
          <h1
            className="font-display max-w-[180px] shrink-0 truncate text-xl font-semibold uppercase tracking-[0.05em]"
            style={{ color: 'var(--ink-primary)' }}
            title={book.title}
          >
            {book.title}
          </h1>

          <button
            type="button"
            onClick={() => {
              setSection('acervo')
              setSelectedId(null)
              onClearFocus?.()
            }}
            className="flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold tracking-wider uppercase whitespace-nowrap"
            style={{
              backgroundColor:
                section === 'acervo' ? 'var(--accent-soft)' : 'transparent',
              borderColor:
                section === 'acervo' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              color:
                section === 'acervo' ? 'var(--accent-primary)' : 'var(--ink-secondary)',
            }}
          >
            <ImageIcon className="h-3 w-3" />
            Acervo
          </button>

          <nav
            aria-label="Categorias do Universo"
            className="flex min-w-0 flex-nowrap items-center gap-0.5 overflow-x-auto rounded-xl border p-0.5"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setSection('wiki')
                setCategoryFilter('todos')
                setSpecialFilter('none')
                setSelectedId(null)
                onClearFocus?.()
              }}
              className="shrink-0 whitespace-nowrap rounded-lg px-2 py-1 text-[10.5px] font-medium"
              style={{
                backgroundColor:
                  section === 'wiki' && categoryFilter === 'todos'
                    ? 'var(--accent-soft)'
                    : 'transparent',
                color:
                  section === 'wiki' && categoryFilter === 'todos'
                    ? 'var(--accent-primary)'
                    : 'var(--ink-secondary)',
              }}
            >
              Todos
            </button>
            {UNIVERSE_CATEGORIES.map((cat) => {
              const active = section === 'wiki' && categoryFilter === cat.id
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSection('wiki')
                    setCategoryFilter(cat.id)
                    setSpecialFilter('none')
                    setSelectedId(null)
                    onClearFocus?.()
                  }}
                  className="shrink-0 whitespace-nowrap rounded-lg px-1.5 py-1 text-[10.5px] font-medium"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                  }}
                >
                  {cat.label}
                </button>
              )
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => void handleAddEntry()}
          className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--ink-on-accent)',
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Adicionar
        </button>
      </header>

      {/* Conteúdo */}
      {section === 'acervo' ? (
        <div className="glass-card space-y-4 rounded-2xl border p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-3xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Acervo Visual
              </h2>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Galeria local de retratos e referências salvas no IndexedDB.
              </p>
            </div>
            <input
              ref={assetInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleUploadAsset(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => assetInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--ink-on-accent)' }}
            >
              <ImagePlus className="h-4 w-4" />
              Adicionar imagem
            </button>
          </div>
          {assets.length === 0 ? (
            <p className="py-12 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
              Nenhuma imagem no acervo ainda.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {assets.map((asset) => (
                <div
                  key={asset.id}
                  className="overflow-hidden rounded-xl border"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--surface-input)' }}
                >
                  <img src={asset.imageDataUrl} alt={asset.title} className="aspect-[3/4] w-full object-cover" />
                  <div className="flex items-center justify-between px-2 py-1.5">
                    <span className="truncate text-[10.5px] font-medium" style={{ color: 'var(--ink-primary)' }}>
                      {asset.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteUniverseAsset(asset.id)}
                      aria-label={`Remover ${asset.title}`}
                      style={{ color: 'var(--badge-danger)' }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : section === 'unificar' ? (
        <div className="glass-card space-y-4 rounded-2xl border p-5">
          <div>
            <h2 className="font-display text-3xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Unificar livros (Série)
            </h2>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              Livros com o mesmo nome de universo compartilham todas as fichas.
            </p>
          </div>
          <div className="flex max-w-md gap-2">
            <input
              type="text"
              defaultValue={book.universeGroupId ?? ''}
              id="universe-group-input"
              placeholder="Ex.: Crônicas de Valdris"
              className="flex-1 rounded-lg border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            />
            <button
              type="button"
              onClick={() => {
                const input = document.getElementById('universe-group-input') as HTMLInputElement | null
                void setBookUniverseGroup(book.id, input?.value.trim() || undefined)
              }}
              className="rounded-lg px-4 py-2 text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--ink-on-accent)' }}
            >
              Salvar
            </button>
          </div>
          <div className="space-y-1.5">
            {allBooks.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--surface-input)' }}
              >
                <span style={{ color: 'var(--ink-primary)' }}>{b.title}</span>
                <span className="font-mono-meta text-[10px]" style={{ color: 'var(--accent-primary)' }}>
                  {b.universeGroupId || 'Universo próprio'}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : section === 'sem-ficha' ? (
        <div className="glass-card space-y-4 rounded-2xl border p-5">
          <h2 className="font-display text-3xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Nomes sem ficha
          </h2>
          {uncataloged.length === 0 ? (
            <p className="py-10 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
              Nenhum nome recorrente pendente encontrado.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-3">
              {uncataloged.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-xl border px-3 py-2.5"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--surface-input)' }}
                >
                  <div>
                    <p className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                      {item.name}
                    </p>
                    <span className="font-mono-meta text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      {item.count} menções
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void createUniverseEntry(book.id, {
                        category: 'personagem',
                        name: item.name,
                        aliases: [],
                        summary: '',
                        notes: '',
                        customFields: [],
                        tags: [],
                        vitalStatus: 'vivo',
                      }).then((created) => {
                        setSection('wiki')
                        setSelectedId(created.id)
                      })
                    }}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                    style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--ink-on-accent)' }}
                  >
                    + Criar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : section === 'lixeira' ? (
        <div className="glass-card space-y-4 rounded-2xl border p-5">
          <h2 className="font-display text-3xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Lixeira do Universo
          </h2>
          {trashedEntries.length === 0 ? (
            <p className="py-10 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
              A lixeira está vazia.
            </p>
          ) : (
            <div className="space-y-2">
              {trashedEntries.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border px-3.5 py-2.5"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--surface-input)' }}
                >
                  <div>
                    <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                      {item.name}
                    </p>
                    <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      {getCategoryMeta(item.category).singular}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void restoreUniverseEntry(item.id)}
                      className="flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--accent-primary)' }}
                    >
                      <RotateCcw className="h-3 w-3" />
                      Restaurar
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteUniverseEntry(item.id)}
                      className="rounded-lg border px-2.5 py-1 text-xs"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--badge-danger)' }}
                    >
                      Apagar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : selectedEntry ? (
        <BentoEntryEditor
          key={selectedEntry.id}
          entry={selectedEntry}
          filmstripEntries={filmstripEntries}
          bookTitle={book.title}
          onSelectEntry={(id) => {
            onClearFocus?.()
            setSelectedId(id)
          }}
          onBack={() => {
            onClearFocus?.()
            setSelectedId(null)
          }}
          onTrash={(id) => {
            void softDeleteUniverseEntry(id)
            onClearFocus?.()
            setSelectedId(null)
          }}
        />
      ) : (
        <div className="space-y-4">
          {/* Sub-barra: Busca + utilitários + Recolher tudo */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative min-w-[240px] max-w-md flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
                style={{ color: 'var(--ink-muted)' }}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome, apelido, texto..."
                className="glass-card w-full rounded-lg border py-1.5 pr-3 pl-9 text-xs outline-none"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
              {specialFilter !== 'none' ? (
                <button
                  type="button"
                  onClick={() => setSpecialFilter('none')}
                  className="rounded-lg border px-2 py-1 font-semibold"
                  style={{ borderColor: 'var(--accent-primary)', color: 'var(--accent-primary)' }}
                >
                  Limpar filtro ×
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setDiagOpen((p) => !p)}
                className="flex items-center gap-1 rounded-lg border px-2.5 py-1"
                style={{
                  borderColor: diagOpen ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: diagOpen ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                }}
              >
                <Sparkles className="h-3 w-3" />
                Diagnóstico
              </button>
              <button
                type="button"
                onClick={() => setSection('unificar')}
                className="flex items-center gap-1 rounded-lg border px-2.5 py-1"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
              >
                <Link2 className="h-3 w-3" />
                Unificar
              </button>
              <button
                type="button"
                onClick={() => setSection('sem-ficha')}
                className="rounded-lg border px-2.5 py-1"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
              >
                Sem ficha ({uncataloged.length})
              </button>
              <button
                type="button"
                onClick={() => setSection('lixeira')}
                className="rounded-lg border px-2.5 py-1"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
              >
                Lixeira ({trashedEntries.length})
              </button>
              <button
                type="button"
                onClick={toggleAllSubs}
                className="rounded-lg border px-2.5 py-1"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
              >
                Recolher tudo
              </button>
            </div>
          </div>

          {diagOpen ? (
            <div className="glass-card grid gap-3 rounded-2xl border p-4 sm:grid-cols-3">
              <div>
                <h3 className="font-display text-xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  O mundo em um olhar
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {diagnostics.characterCount} personagens · {diagnostics.totalEntries} fichas totais.
                </p>
              </div>
              <div className="flex flex-col justify-between gap-1 text-xs">
                <span style={{ color: 'var(--badge-danger)' }}>
                  {diagnostics.missingInChapters.length} fichas não aparecem nos capítulos.
                </span>
                {diagnostics.missingInChapters.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSpecialFilter('missing')}
                    className="self-start text-[10.5px] font-semibold underline"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    Mostrar só estas
                  </button>
                ) : null}
              </div>
              <div className="flex flex-col justify-between gap-1 text-xs">
                <span style={{ color: 'var(--badge-warning)' }}>
                  {diagnostics.charactersWithoutCatchphrase.length} de {diagnostics.characterCount} sem frase marcante.
                </span>
                {diagnostics.charactersWithoutCatchphrase.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSpecialFilter('no-catchphrase')}
                    className="self-start text-[10.5px] font-semibold underline"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    Mostrar só estas
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Galeria Densa agrupada por subdivisão */}
          {groupedBySub.length === 0 ? (
            <div className="glass-card rounded-2xl border px-6 py-16 text-center">
              <p className="font-display text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Nenhuma ficha ainda
              </p>
              <button
                type="button"
                onClick={() => void handleAddEntry()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
                style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--ink-on-accent)' }}
              >
                <Plus className="h-3.5 w-3.5" />
                Criar primeira ficha
              </button>
            </div>
          ) : (
            groupedBySub.map(([subName, list]) => {
              const isCollapsed = Boolean(collapsedSubs[subName])
              return (
                <section key={subName} className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedSubs((prev) => ({ ...prev, [subName]: !prev[subName] }))
                    }
                    className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] uppercase"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {isCollapsed ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronUp className="h-3.5 w-3.5" />
                    )}
                    <span>{subName}</span>
                    <span
                      className="font-mono-meta rounded px-1.5 py-0.5 text-[10px]"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      {list.length}
                    </span>
                  </button>

                  {!isCollapsed ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
                      {list.map((entry) => {
                        const comp = computeEntryCompleteness(entry)
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => setSelectedId(entry.id)}
                            className="glass-card group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all hover:-translate-y-0.5"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            <div
                              className="relative flex aspect-[4/4] w-full items-center justify-center overflow-hidden"
                              style={{
                                backgroundColor:
                                  'color-mix(in srgb, var(--accent-soft) 72%, var(--surface-paper))',
                              }}
                            >
                              {entry.imageDataUrl ? (
                                <img
                                  src={entry.imageDataUrl}
                                  alt={entry.name}
                                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                              ) : (
                                <span
                                  className="font-display text-4xl font-semibold opacity-45"
                                  style={{ color: 'var(--accent-primary)' }}
                                >
                                  {getInitials(entry.name)}
                                </span>
                              )}
                              <span
                                className="font-mono-meta absolute top-1.5 left-1.5 rounded px-1.5 py-0.5 text-[9px] font-semibold backdrop-blur-sm"
                                style={{
                                  backgroundColor: 'rgba(0,0,0,0.6)',
                                  color: '#f7efe3',
                                }}
                              >
                                {comp.filled}/{comp.total}
                              </span>
                            </div>

                            <div className="flex flex-1 flex-col gap-0.5 p-2.5">
                              <span
                                className="truncate text-[10.5px] font-semibold tracking-[0.04em] uppercase"
                                style={{ color: 'var(--ink-primary)' }}
                              >
                                {entry.name}
                              </span>
                              <span
                                className="line-clamp-1 text-[9px] uppercase tracking-wider"
                                style={{ color: 'var(--ink-muted)' }}
                              >
                                {entry.summary || getCategoryMeta(entry.category).singular}
                              </span>
                              {entry.catchphrase ? (
                                <span
                                  className="font-editorial mt-1 line-clamp-2 text-[9.5px] italic leading-snug"
                                  style={{ color: 'var(--ink-secondary)' }}
                                >
                                  &ldquo;{entry.catchphrase}&rdquo;
                                </span>
                              ) : null}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  ) : null}
                </section>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
