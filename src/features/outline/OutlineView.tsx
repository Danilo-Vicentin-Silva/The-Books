import { useRef, useState, type ChangeEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  ImagePlus,
  LayoutGrid,
  List,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { db } from '@/db/database'
import {
  applyOutlineTemplate,
  createOutlineScene,
  deleteCustomOutlineTemplate,
  deleteOutlineScene,
  reorderOutlineScenes,
  saveCustomOutlineTemplate,
  updateOutlineScene,
} from '@/db/repositories'
import { compressPortraitImage } from '@/features/encyclopedia/universeMeta'
import {
  OUTLINE_COLOR_PALETTE,
  OUTLINE_STRUCTURE_PRESETS,
} from '@/features/outline/outlineTemplates'
import type { Book, OutlineScene } from '@/types/studio'

interface OutlineViewProps {
  book: Book
}

export function OutlineView({ book }: OutlineViewProps) {
  const scenes = useLiveQuery(
    async () => {
      const list = await db.outlineScenes
        .where('bookId')
        .equals(book.id)
        .toArray()
      return list.sort((a, b) => a.order - b.order)
    },
    [book.id],
    [],
  )

  const customTemplates = useLiveQuery(
    () => db.outlineTemplates.orderBy('createdAt').toArray(),
    [],
    [],
  )

  const [viewMode, setViewMode] = useState<'lista' | 'corkboard'>('lista')
  const [selectedTplValue, setSelectedTplValue] = useState('')
  const [savingTplOpen, setSavingTplOpen] = useState(false)
  const [tplName, setTplName] = useState('')
  const [colorPickerId, setColorPickerId] = useState<string | null>(null)
  const [uploadTargetId, setUploadTargetId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const handleApplyModel = async (value: string) => {
    setSelectedTplValue(value)
    if (!value) return

    const preset = OUTLINE_STRUCTURE_PRESETS.find((p) => `preset:${p.id}` === value)
    if (preset) {
      await applyOutlineTemplate(book.id, preset.beats, scenes.length === 0)
      return
    }
    const custom = customTemplates.find((t) => `custom:${t.id}` === value)
    if (custom) {
      await applyOutlineTemplate(book.id, custom.beats, scenes.length === 0)
    }
  }

  const handleSaveTemplate = async () => {
    if (!tplName.trim() || scenes.length === 0) return
    const created = await saveCustomOutlineTemplate(tplName, scenes)
    setTplName('')
    setSavingTplOpen(false)
    setSelectedTplValue(`custom:${created.id}`)
  }

  const handleDeleteSelectedTemplate = async () => {
    if (!selectedTplValue.startsWith('custom:')) return
    const id = selectedTplValue.replace('custom:', '')
    await deleteCustomOutlineTemplate(id)
    setSelectedTplValue('')
  }

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= scenes.length) return
    const next = [...scenes]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    await reorderOutlineScenes(
      book.id,
      next.map((s) => s.id),
    )
  }

  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !uploadTargetId) return
    const dataUrl = await compressPortraitImage(file)
    await updateOutlineScene(uploadTargetId, { imageDataUrl: dataUrl })
    setUploadTargetId(null)
  }

  const renderColorControl = (scene: OutlineScene) => (
    <div className="relative">
      <button
        type="button"
        onClick={() =>
          setColorPickerId((prev) => (prev === scene.id ? null : scene.id))
        }
        className="font-mono-meta rounded-full border px-2 py-0.5 text-[9.5px]"
        style={{
          borderColor: `${scene.color}66`,
          backgroundColor: `${scene.color}22`,
          color: scene.color,
        }}
      >
        {scene.color}
      </button>
      {colorPickerId === scene.id ? (
        <div
          className="glass-card absolute bottom-full left-0 z-20 mb-1.5 flex gap-1.5 rounded-xl border p-2 shadow-xl"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          {OUTLINE_COLOR_PALETTE.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => {
                void updateOutlineScene(scene.id, { color: hex })
                setColorPickerId(null)
              }}
              aria-label={`Cor ${hex}`}
              className="h-5 w-5 rounded-full border border-white/25"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      ) : null}
    </div>
  )

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-4 sm:px-6">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleImageChange(e)}
        className="hidden"
      />

      {/* Barra Superior estilo frame_021.jpg */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1
            className="font-display text-2xl font-semibold uppercase tracking-[0.06em]"
            style={{ color: 'var(--ink-primary)' }}
          >
            {book.title}
          </h1>

          {/* Lista / Corkboard */}
          <div
            className="flex rounded-lg border p-0.5"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('lista')}
              aria-pressed={viewMode === 'lista'}
              className="flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium"
              style={{
                backgroundColor:
                  viewMode === 'lista' ? 'var(--accent-soft)' : 'transparent',
                color:
                  viewMode === 'lista'
                    ? 'var(--accent-primary)'
                    : 'var(--ink-secondary)',
              }}
            >
              <List className="h-3.5 w-3.5" />
              Lista
            </button>
            <button
              type="button"
              onClick={() => setViewMode('corkboard')}
              aria-pressed={viewMode === 'corkboard'}
              className="flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium"
              style={{
                backgroundColor:
                  viewMode === 'corkboard' ? 'var(--accent-soft)' : 'transparent',
                color:
                  viewMode === 'corkboard'
                    ? 'var(--accent-primary)'
                    : 'var(--ink-secondary)',
              }}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Corkboard
            </button>
          </div>

          {/* Seletor de modelos narrativos */}
          <select
            aria-label="Aplicar modelo de roteiro"
            value={selectedTplValue}
            onChange={(e) => void handleApplyModel(e.target.value)}
            className="glass-card rounded-lg border px-3 py-1.5 text-xs outline-none"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          >
            <option value="">— Aplicar modelo —</option>
            <optgroup label="Estruturas Autor">
              {OUTLINE_STRUCTURE_PRESETS.map((preset) => (
                <option key={preset.id} value={`preset:${preset.id}`}>
                  {preset.name}
                </option>
              ))}
            </optgroup>
            {customTemplates.length > 0 ? (
              <optgroup label="Templates salvos">
                {customTemplates.map((tpl) => (
                  <option key={tpl.id} value={`custom:${tpl.id}`}>
                    {tpl.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>

          <button
            type="button"
            disabled={scenes.length === 0}
            onClick={() => setSavingTplOpen((p) => !p)}
            className="rounded-lg border px-2.5 py-1.5 text-xs disabled:opacity-45"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            Salvar template
          </button>

          <button
            type="button"
            disabled={!selectedTplValue.startsWith('custom:')}
            onClick={() => void handleDeleteSelectedTemplate()}
            className="rounded-lg border px-2.5 py-1.5 text-xs disabled:opacity-40"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-muted)',
            }}
          >
            Apagar template
          </button>
        </div>

        <button
          type="button"
          onClick={() => void createOutlineScene(book.id)}
          className="flex shrink-0 items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--ink-on-accent)',
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Cena
        </button>
      </header>

      {savingTplOpen ? (
        <div className="glass-card flex flex-wrap items-center gap-2 rounded-xl border p-3">
          <input
            type="text"
            autoFocus
            value={tplName}
            onChange={(e) => setTplName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleSaveTemplate()
              if (e.key === 'Escape') setSavingTplOpen(false)
            }}
            placeholder="Nome do seu modelo de roteiro..."
            className="min-w-[220px] flex-1 rounded-lg border px-3 py-1.5 text-xs outline-none"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          />
          <button
            type="button"
            onClick={() => void handleSaveTemplate()}
            className="rounded-lg px-3.5 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--ink-on-accent)',
            }}
          >
            Salvar ({scenes.length} cenas)
          </button>
          <button
            type="button"
            onClick={() => setSavingTplOpen(false)}
            className="rounded-lg border p-1.5"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* Conteúdo */}
      {scenes.length === 0 ? (
        <div className="glass-card flex min-h-[380px] flex-col items-center justify-center rounded-2xl border p-10 text-center">
          <p
            className="font-editorial text-lg italic"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Nenhuma cena ainda.
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
            Adicione cenas acima ou aplique um modelo narrativo (Save the Cat,
            Jornada do Herói, Três Atos...).
          </p>
        </div>
      ) : viewMode === 'lista' ? (
        <div className="space-y-3">
          {scenes.map((scene, idx) => (
            <article
              key={scene.id}
              className="glass-card relative flex flex-col gap-3 rounded-xl border p-4 pl-5 sm:flex-row sm:items-start"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {/* Barra vertical colorida à esquerda */}
              <span
                aria-hidden="true"
                className="absolute top-2 bottom-2 left-1.5 w-[3px] rounded-full"
                style={{ backgroundColor: scene.color }}
              />

              <div className="flex shrink-0 items-center gap-1.5 pt-0.5 text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                <GripVertical className="h-3.5 w-3.5 opacity-55" />
                <span className="font-mono-meta w-5 font-semibold">{idx + 1}</span>
              </div>

              {scene.imageDataUrl ? (
                <img
                  src={scene.imageDataUrl}
                  alt={scene.title}
                  className="h-20 w-28 shrink-0 rounded-lg border object-cover"
                  style={{ borderColor: 'var(--border-subtle)' }}
                />
              ) : null}

              <div className="min-w-0 flex-1 space-y-1.5">
                <input
                  type="text"
                  value={scene.title}
                  onChange={(e) =>
                    void updateOutlineScene(scene.id, { title: e.target.value })
                  }
                  className="w-full bg-transparent text-xs font-semibold tracking-[0.06em] uppercase outline-none"
                  style={{ color: 'var(--ink-primary)' }}
                />
                <textarea
                  rows={2}
                  value={scene.synopsis}
                  onChange={(e) =>
                    void updateOutlineScene(scene.id, { synopsis: e.target.value })
                  }
                  placeholder="Sinopse..."
                  className="font-editorial w-full resize-none bg-transparent text-xs leading-relaxed outline-none"
                  style={{ color: 'var(--ink-secondary)' }}
                />

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setUploadTargetId(scene.id)
                      fileRef.current?.click()
                    }}
                    className="flex items-center gap-1 rounded border px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <ImagePlus className="h-3 w-3" />
                    {scene.imageDataUrl ? 'Trocar imagem' : '+ Imagem'}
                  </button>
                  {renderColorControl(scene)}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => void handleMove(idx, -1)}
                  aria-label="Mover para cima"
                  className="rounded p-1 disabled:opacity-30"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === scenes.length - 1}
                  onClick={() => void handleMove(idx, 1)}
                  aria-label="Mover para baixo"
                  className="rounded p-1 disabled:opacity-30"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void deleteOutlineScene(scene.id)}
                  aria-label="Excluir cena"
                  className="rounded p-1 opacity-70 hover:opacity-100"
                  style={{ color: 'var(--badge-danger)' }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {scenes.map((scene, idx) => (
            <article
              key={scene.id}
              className="glass-card flex flex-col overflow-hidden rounded-2xl border"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="h-1.5 w-full" style={{ backgroundColor: scene.color }} />
              {scene.imageDataUrl ? (
                <img
                  src={scene.imageDataUrl}
                  alt={scene.title}
                  className="h-28 w-full object-cover"
                />
              ) : null}
              <div className="flex flex-1 flex-col gap-2 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono-meta text-[10px] font-semibold"
                    style={{ color: scene.color }}
                  >
                    CENA {String(idx + 1).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => void deleteOutlineScene(scene.id)}
                    aria-label="Excluir cena"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={scene.title}
                  onChange={(e) =>
                    void updateOutlineScene(scene.id, { title: e.target.value })
                  }
                  className="font-display bg-transparent text-lg font-semibold leading-tight outline-none"
                  style={{ color: 'var(--ink-primary)' }}
                />
                <textarea
                  rows={4}
                  value={scene.synopsis}
                  onChange={(e) =>
                    void updateOutlineScene(scene.id, { synopsis: e.target.value })
                  }
                  placeholder="Sinopse..."
                  className="font-editorial flex-1 resize-none bg-transparent text-xs leading-relaxed outline-none"
                  style={{ color: 'var(--ink-secondary)' }}
                />
                <div className="flex items-center justify-between pt-1">
                  {renderColorControl(scene)}
                  <button
                    type="button"
                    onClick={() => {
                      setUploadTargetId(scene.id)
                      fileRef.current?.click()
                    }}
                    className="text-[10px]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    + Imagem
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
