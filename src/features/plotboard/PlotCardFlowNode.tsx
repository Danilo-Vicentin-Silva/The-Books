import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import { ExternalLink, Link2, Trash2 } from 'lucide-react'
import { PLOT_KIND_META } from '@/features/plotboard/plotMeta'
import type { PlotCardKind, UniverseEntry } from '@/types/studio'

export interface PlotCardNodeData extends Record<string, unknown> {
  title: string
  summary: string
  kind: PlotCardKind
  act: string
  whenLabel?: string
  imageDataUrl?: string
  entryId?: string
  accentColor?: string
  groupSize?: { w: number; h: number }
  linkedEntries: UniverseEntry[]
  onOpenEntry: (entryId: string) => void
  onUpdateNode: (nodeId: string, patch: Partial<PlotCardNodeData>) => void
  onDeleteNode: (nodeId: string) => void
}

export type PlotFlowNode = Node<PlotCardNodeData, 'plotCard'>

const CARD_SWATCHES = ['#6ee7b7', '#6b9fd6', '#d97736', '#d4af37', '#c44545', '#b48bf2']

export function PlotCardFlowNode({ id, data, selected }: NodeProps<PlotFlowNode>) {
  const kindMeta = PLOT_KIND_META[data.kind] ?? PLOT_KIND_META.cena
  const accent = data.accentColor || kindMeta.color

  const handleStyle = {
    width: 9,
    height: 9,
    backgroundColor: accent,
    border: '2px solid var(--surface-paper)',
  }

  /* Moldura de Grupo / Família / Facção (frame_028.jpg) */
  if (data.kind === 'grupo') {
    const w = data.groupSize?.w ?? 560
    const h = data.groupSize?.h ?? 360
    return (
      <div
        className="relative rounded-2xl border-2"
        style={{
          width: w,
          height: h,
          borderColor: `${accent}${selected ? 'dd' : '88'}`,
          backgroundColor: `${accent}0e`,
        }}
      >
        <div
          className="flex items-center justify-between gap-2 border-b px-3 py-1.5"
          style={{ borderColor: `${accent}44` }}
        >
          <input
            type="text"
            value={data.title}
            onChange={(e) => data.onUpdateNode(id, { title: e.target.value })}
            className="nodrag nopan flex-1 bg-transparent text-xs font-semibold tracking-[0.14em] uppercase outline-none"
            style={{ color: accent }}
          />
          <div className="nodrag flex items-center gap-1">
            {CARD_SWATCHES.slice(0, 4).map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Cor ${hex}`}
                onClick={() => data.onUpdateNode(id, { accentColor: hex })}
                className="h-3 w-3 rounded-full border border-white/30"
                style={{ backgroundColor: hex }}
              />
            ))}
            <button
              type="button"
              onClick={() => data.onUpdateNode(id, { groupSize: { w: w + 100, h: h + 60 } })}
              title="Expandir moldura"
              className="rounded px-1 text-[10px] font-bold"
              style={{ color: accent }}
            >
              +
            </button>
            <button
              type="button"
              onClick={() => data.onDeleteNode(id)}
              aria-label="Excluir grupo"
              className="rounded p-0.5 opacity-70 hover:opacity-100"
              style={{ color: 'var(--badge-danger)' }}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    )
  }

  /* Nota / Texto Livre */
  if (data.kind === 'texto') {
    return (
      <div
        className="glass-card relative w-[240px] rounded-xl border p-2.5"
        style={{
          borderColor: selected ? accent : 'var(--border-subtle)',
        }}
      >
        <div className="mb-1 flex items-center gap-1">
          <input
            type="text"
            value={data.title}
            onChange={(e) => data.onUpdateNode(id, { title: e.target.value })}
            className="nodrag nopan font-display flex-1 bg-transparent text-lg font-semibold leading-tight outline-none"
            style={{ color: 'var(--ink-primary)' }}
          />
          <button
            type="button"
            onClick={() => data.onDeleteNode(id)}
            aria-label="Excluir nota"
            className="nodrag opacity-50 hover:opacity-100"
            style={{ color: 'var(--badge-danger)' }}
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
        <textarea
          rows={2}
          value={data.summary}
          onChange={(e) => data.onUpdateNode(id, { summary: e.target.value })}
          placeholder="Escreva a anotação..."
          className="nodrag nopan w-full resize-none bg-transparent text-xs outline-none"
          style={{ color: 'var(--ink-secondary)' }}
        />
        <Handle type="source" position={Position.Top} id="top" style={handleStyle} />
        <Handle type="source" position={Position.Bottom} id="bottom" style={handleStyle} />
      </div>
    )
  }

  /* Cartão Visual / Imagem / Cena / Ficha com edição 100% inline */
  return (
    <div
      className="group relative w-[228px] overflow-hidden rounded-xl border transition-shadow"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--surface-paper) 94%, transparent)',
        borderColor: selected ? accent : `${accent}88`,
        boxShadow: selected
          ? `0 0 0 2px ${accent}44, 0 14px 28px -10px rgba(0,0,0,0.55)`
          : '0 10px 22px -12px rgba(0,0,0,0.48)',
      }}
    >
      {data.imageDataUrl ? (
        <img
          src={data.imageDataUrl}
          alt={data.title}
          draggable={false}
          className="h-28 w-full object-cover"
        />
      ) : null}

      {/* Cabeçalho inline com título e micro-ações */}
      <div
        className="flex items-center justify-between gap-1 px-2.5 py-1.5"
        style={{ backgroundColor: `${accent}18` }}
      >
        <input
          type="text"
          value={data.title}
          onChange={(e) => data.onUpdateNode(id, { title: e.target.value })}
          placeholder="Título..."
          className="nodrag nopan min-w-0 flex-1 bg-transparent text-[10.5px] font-semibold tracking-[0.06em] uppercase outline-none"
          style={{ color: 'var(--ink-primary)' }}
        />
        <div className="nodrag flex shrink-0 items-center gap-0.5">
          {data.entryId ? (
            <button
              type="button"
              onClick={() => data.onOpenEntry(data.entryId!)}
              title="Abrir ficha no Universo"
              className="rounded p-0.5 opacity-75 hover:opacity-100"
              style={{ color: accent }}
            >
              <ExternalLink className="h-2.5 w-2.5" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              const curIdx = CARD_SWATCHES.indexOf(accent)
              const nextColor = CARD_SWATCHES[(curIdx + 1) % CARD_SWATCHES.length]
              data.onUpdateNode(id, { accentColor: nextColor })
            }}
            title="Trocar cor do cartão"
            className="h-2.5 w-2.5 rounded-full border border-white/40"
            style={{ backgroundColor: accent }}
          />
          <button
            type="button"
            onClick={() => data.onDeleteNode(id)}
            aria-label="Excluir cartão"
            className="rounded p-0.5 opacity-55 hover:opacity-100"
            style={{ color: 'var(--badge-danger)' }}
          >
            <Trash2 className="h-2.5 w-2.5" />
          </button>
        </div>
      </div>

      <div className="space-y-1.5 p-2.5">
        <textarea
          rows={3}
          value={data.summary}
          onChange={(e) => data.onUpdateNode(id, { summary: e.target.value })}
          placeholder="Escreva o plot, a ideia, a cena..."
          className="nodrag nopan font-editorial w-full resize-none bg-transparent text-[11px] leading-relaxed outline-none"
          style={{ color: 'var(--ink-secondary)' }}
        />

        <input
          type="text"
          value={data.whenLabel ?? ''}
          onChange={(e) => data.onUpdateNode(id, { whenLabel: e.target.value })}
          placeholder="Quando? (opcional)"
          className="nodrag nopan font-mono-meta w-full bg-transparent text-[9.5px] outline-none"
          style={{ color: 'var(--ink-muted)' }}
        />

        {data.linkedEntries.length > 0 ? (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {data.linkedEntries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  data.onOpenEntry(entry.id)
                }}
                className="nodrag flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[9px] font-medium"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-primary)',
                }}
              >
                <Link2 className="h-2.5 w-2.5" />
                {entry.name}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <Handle type="source" position={Position.Top} id="top" style={handleStyle} />
      <Handle type="source" position={Position.Right} id="right" style={handleStyle} />
      <Handle type="source" position={Position.Bottom} id="bottom" style={handleStyle} />
      <Handle type="source" position={Position.Left} id="left" style={handleStyle} />
    </div>
  )
}
