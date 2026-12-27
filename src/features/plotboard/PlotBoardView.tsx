import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  type Connection,
  type Edge,
  type OnNodesChange,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  BookOpen,
  BoxSelect,
  ImagePlus,
  LayoutGrid,
  Link2,
  Plus,
  StickyNote,
  Trash2,
  Type,
  X,
} from 'lucide-react'
import { savePlotBoard } from '@/db/repositories'
import { compressPortraitImage } from '@/features/encyclopedia/universeMeta'
import {
  PlotCardFlowNode,
  type PlotFlowNode,
} from '@/features/plotboard/PlotCardFlowNode'
import { DEFAULT_LEGEND_ITEMS } from '@/features/plotboard/plotMeta'
import type {
  PlotBoardRecord,
  PlotBoardTab,
  PlotBoardTabMode,
  PlotCardKind,
  PlotCardNode,
  PlotConnectionEdge,
  PlotLegendItem,
  UniverseEntry,
} from '@/types/studio'

const NODE_TYPES = { plotCard: PlotCardFlowNode }

interface PlotBoardViewProps {
  bookId: string
  record: PlotBoardRecord | undefined
  universeEntries: UniverseEntry[]
  onOpenUniverseEntry: (entryId: string) => void
}

function makeDefaultBoards(record?: PlotBoardRecord): PlotBoardTab[] {
  if (record?.boards && record.boards.length > 0) return record.boards
  return [
    {
      id: 'brd_main',
      name: 'Quadro principal',
      mode: 'quadro',
      nodes: record?.nodes ?? [],
      edges: record?.edges ?? [],
    },
    {
      id: 'brd_timeline',
      name: 'Linha do tempo',
      mode: 'timeline',
      nodes: [],
      edges: [],
    },
    {
      id: 'brd_family',
      name: 'Família',
      mode: 'familia',
      nodes: [],
      edges: [],
    },
  ]
}

function serializeNodes(flowNodes: PlotFlowNode[]): PlotCardNode[] {
  return flowNodes.map((n) => ({
    id: n.id,
    title: n.data.title,
    summary: n.data.summary,
    kind: n.data.kind,
    act: n.data.act,
    whenLabel: n.data.whenLabel,
    imageDataUrl: n.data.imageDataUrl,
    entryId: n.data.entryId,
    accentColor: n.data.accentColor,
    groupSize: n.data.groupSize,
    position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
    linkedEntryIds: n.data.linkedEntries.map((e) => e.id),
  }))
}

function buildFlowNodes(
  nodes: PlotCardNode[],
  entries: UniverseEntry[],
  onOpenEntry: (id: string) => void,
  onUpdateNode: (nodeId: string, patch: Partial<PlotFlowNode['data']>) => void,
  onDeleteNode: (nodeId: string) => void,
): PlotFlowNode[] {
  const byId = new Map(entries.map((e) => [e.id, e]))
  return nodes.map((n) => ({
    id: n.id,
    type: 'plotCard',
    position: n.position,
    zIndex: n.kind === 'grupo' ? -1 : 1,
    data: {
      title: n.title,
      summary: n.summary,
      kind: n.kind,
      act: n.act,
      whenLabel: n.whenLabel,
      imageDataUrl: n.imageDataUrl,
      entryId: n.entryId,
      accentColor: n.accentColor,
      groupSize: n.groupSize,
      linkedEntries: n.linkedEntryIds
        .map((id) => byId.get(id))
        .filter((e): e is UniverseEntry => Boolean(e)),
      onOpenEntry,
      onUpdateNode,
      onDeleteNode,
    },
  }))
}

function PlotBoardCanvas({
  bookId,
  record,
  universeEntries,
  onOpenUniverseEntry,
}: PlotBoardViewProps) {
  const imgRef = useRef<HTMLInputElement | null>(null)
  const initialTabs = useMemo(() => makeDefaultBoards(record), [record])
  const [tabs, setTabs] = useState<PlotBoardTab[]>(initialTabs)
  const [activeTabId, setActiveTabId] = useState(
    record?.activeBoardId || initialTabs[0].id,
  )
  const [legendItems, setLegendItems] = useState<PlotLegendItem[]>(
    record?.legendItems && record.legendItems.length > 0
      ? record.legendItems
      : DEFAULT_LEGEND_ITEMS,
  )

  const currentTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0]

  const [edges, setEdges] = useState<PlotConnectionEdge[]>(currentTab.edges)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [legendOpen, setLegendOpen] = useState(true)
  const [addingColor, setAddingColor] = useState(false)
  const [newColorLabel, setNewColorLabel] = useState('')
  const [newColorHex, setNewColorHex] = useState('#6ee7b7')
  const [connectOpen, setConnectOpen] = useState(false)
  const [connSource, setConnSource] = useState('')
  const [connTarget, setConnTarget] = useState('')
  const [connLegendId, setConnLegendId] = useState(legendItems[0]?.id ?? '')

  const edgesRef = useRef(edges)
  const tabsRef = useRef(tabs)
  const activeTabIdRef = useRef(activeTabId)
  const legendRef = useRef(legendItems)
  useEffect(() => {
    edgesRef.current = edges
    tabsRef.current = tabs
    activeTabIdRef.current = activeTabId
    legendRef.current = legendItems
  }, [edges, tabs, activeTabId, legendItems])

  const persistSnapshot = useCallback(
    (
      nextFlowNodes: PlotFlowNode[],
      nextEdges: PlotConnectionEdge[],
      nextTabs?: PlotBoardTab[],
      nextActiveId?: string,
      nextLegend?: PlotLegendItem[],
    ) => {
      const targetTabId = nextActiveId ?? activeTabIdRef.current
      const baseTabs = nextTabs ?? tabsRef.current
      const serialized = serializeNodes(nextFlowNodes)
      const updatedTabs = baseTabs.map((tab) =>
        tab.id === targetTabId ? { ...tab, nodes: serialized, edges: nextEdges } : tab,
      )
      setTabs(updatedTabs)
      const main = updatedTabs[0] ?? { nodes: [], edges: [] }
      void savePlotBoard(bookId, main.nodes, main.edges, {
        boards: updatedTabs,
        activeBoardId: targetTabId,
        legendItems: nextLegend ?? legendRef.current,
      })
    },
    [bookId],
  )

  const noopUpdate = useCallback(() => {}, [])
  const noopDelete = useCallback(() => {}, [])

  const [flowNodes, setFlowNodes] = useState<PlotFlowNode[]>(() =>
    buildFlowNodes(
      currentTab.nodes,
      universeEntries,
      onOpenUniverseEntry,
      noopUpdate,
      noopDelete,
    ),
  )

  const handleUpdateNode = useCallback(
    (nodeId: string, patch: Partial<PlotFlowNode['data']>) => {
      setFlowNodes((prev) => {
        const next = prev.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n,
        )
        persistSnapshot(next, edgesRef.current)
        return next
      })
    },
    [persistSnapshot],
  )

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      setFlowNodes((prev) => {
        const nextNodes = prev.filter((n) => n.id !== nodeId)
        const nextEdges = edgesRef.current.filter(
          (e) => e.source !== nodeId && e.target !== nodeId,
        )
        setEdges(nextEdges)
        persistSnapshot(nextNodes, nextEdges)
        return nextNodes
      })
    },
    [persistSnapshot],
  )

  const switchTab = (tab: PlotBoardTab) => {
    const serialized = serializeNodes(flowNodes)
    const synced = tabs.map((t) =>
      t.id === activeTabId ? { ...t, nodes: serialized, edges } : t,
    )
    setTabs(synced)
    setActiveTabId(tab.id)
    const target = synced.find((t) => t.id === tab.id) ?? tab
    setFlowNodes(
      buildFlowNodes(
        target.nodes,
        universeEntries,
        onOpenUniverseEntry,
        handleUpdateNode,
        handleDeleteNode,
      ),
    )
    setEdges(target.edges)
  }

  const handleAddTab = () => {
    const nextTab: PlotBoardTab = {
      id: `brd_${Date.now()}`,
      name: `Quadro ${tabs.length + 1}`,
      mode: 'quadro',
      nodes: [],
      edges: [],
    }
    const nextTabs = [...tabs, nextTab]
    setTabs(nextTabs)
    setActiveTabId(nextTab.id)
    setFlowNodes([])
    setEdges([])
    void savePlotBoard(bookId, nextTabs[0].nodes, nextTabs[0].edges, {
      boards: nextTabs,
      activeBoardId: nextTab.id,
      legendItems,
    })
  }

  const displayNodes = useMemo<PlotFlowNode[]>(() => {
    const byId = new Map(universeEntries.map((e) => [e.id, e]))
    return flowNodes.map((fn) => ({
      ...fn,
      zIndex: fn.data.kind === 'grupo' ? -1 : 1,
      data: {
        ...fn.data,
        linkedEntries: fn.data.linkedEntries
          .map((le) => byId.get(le.id))
          .filter((item): item is UniverseEntry => Boolean(item)),
        onOpenEntry: onOpenUniverseEntry,
        onUpdateNode: handleUpdateNode,
        onDeleteNode: handleDeleteNode,
      },
    }))
  }, [flowNodes, universeEntries, onOpenUniverseEntry, handleUpdateNode, handleDeleteNode])

  const flowEdges = useMemo<Edge[]>(
    () =>
      edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: edge.label || undefined,
        style: { stroke: edge.threadColor, strokeWidth: 2 },
        labelStyle: { fill: '#f7f2e7', fontSize: 10, fontWeight: 600 },
        labelBgStyle: { fill: '#0b1719', fillOpacity: 0.92 },
        labelBgPadding: [6, 3],
        labelBgBorderRadius: 6,
        markerEnd: { type: MarkerType.ArrowClosed, color: edge.threadColor },
      })),
    [edges],
  )

  const handleNodesChange = useCallback<OnNodesChange<PlotFlowNode>>(
    (changes) => {
      setFlowNodes((prev) => changes.applyTo(prev))
    },
    [],
  )

  const handleNodeDragStop = useCallback(() => {
    setFlowNodes((current) => {
      persistSnapshot(current, edgesRef.current)
      return current
    })
  }, [persistSnapshot])

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target || connection.source === connection.target) {
        return
      }
      const chosen = legendRef.current[0] ?? DEFAULT_LEGEND_ITEMS[0]
      const newEdge: PlotConnectionEdge = {
        id: `edge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        source: connection.source,
        target: connection.target,
        label: chosen.label,
        threadColor: chosen.color,
      }
      const nextEdges = [...edgesRef.current, newEdge]
      setEdges(nextEdges)
      persistSnapshot(flowNodes, nextEdges)
    },
    [flowNodes, persistSnapshot],
  )

  const addNode = (
    partial: Partial<PlotFlowNode['data']> & { kind: PlotCardKind; title: string },
  ) => {
    const contentNodes = flowNodes.filter((n) => n.data.kind !== 'grupo')
    const isGroup = partial.kind === 'grupo'
    const position = isGroup
      ? contentNodes.length > 0
        ? {
            x: Math.min(...contentNodes.map((n) => n.position.x)) - 36,
            y: Math.min(...contentNodes.map((n) => n.position.y)) - 54,
          }
        : { x: 40, y: 40 }
      : contentNodes.length > 0
        ? {
            x: Math.max(...contentNodes.map((n) => n.position.x)) + 276,
            y: Math.min(...contentNodes.map((n) => n.position.y)),
          }
        : { x: 60, y: 60 }
    const node: PlotFlowNode = {
      id: `node_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'plotCard',
      zIndex: isGroup ? -1 : 1,
      position,
      data: {
        title: partial.title,
        summary: partial.summary ?? '',
        kind: partial.kind,
        act: partial.act ?? 'Ato I',
        whenLabel: partial.whenLabel ?? '',
        imageDataUrl: partial.imageDataUrl,
        entryId: partial.entryId,
        accentColor: partial.accentColor,
        groupSize: partial.groupSize ?? (isGroup ? { w: 560, h: 360 } : undefined),
        linkedEntries: partial.linkedEntries ?? [],
        onOpenEntry: onOpenUniverseEntry,
        onUpdateNode: handleUpdateNode,
        onDeleteNode: handleDeleteNode,
      },
    }
    const next = [...flowNodes, node]
    setFlowNodes(next)
    persistSnapshot(next, edges)
  }

  const handleInsertImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const dataUrl = await compressPortraitImage(file)
    addNode({
      kind: 'imagem',
      title: file.name.replace(/\.[^.]+$/, ''),
      imageDataUrl: dataUrl,
    })
  }

  const handleAutoArrange = () => {
    let idx = 0
    const next = flowNodes.map((n) => {
      if (n.data.kind === 'grupo') return n
      const pos = { x: 60 + (idx % 3) * 260, y: 60 + Math.floor(idx / 3) * 215 }
      idx += 1
      return { ...n, position: pos }
    })
    setFlowNodes(next)
    persistSnapshot(next, edges)
  }

  const handleAddLegendItem = () => {
    const label = newColorLabel.trim()
    if (!label) return
    const item: PlotLegendItem = {
      id: `lg_${Date.now()}`,
      label,
      color: newColorHex,
    }
    const nextLegend = [...legendItems, item]
    setLegendItems(nextLegend)
    setNewColorLabel('')
    setAddingColor(false)
    persistSnapshot(flowNodes, edges, tabs, activeTabId, nextLegend)
  }

  const handleRemoveLegendItem = (id: string) => {
    const nextLegend = legendItems.filter((l) => l.id !== id)
    setLegendItems(nextLegend)
    persistSnapshot(flowNodes, edges, tabs, activeTabId, nextLegend)
  }

  const timelineSorted = useMemo(
    () =>
      [...displayNodes]
        .filter((n) => n.data.kind !== 'grupo')
        .sort((a, b) =>
          (a.data.whenLabel || 'zzz').localeCompare(b.data.whenLabel || 'zzz', 'pt-BR'),
        ),
    [displayNodes],
  )

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col gap-2">
      {/* Barra Superior Única */}
      <header className="glass-card flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {tabs.map((tab) => {
            const active = tab.id === activeTabId
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab)}
                className="rounded-lg border px-2.5 py-1 text-xs font-medium"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  borderColor: active ? 'var(--border-strong)' : 'transparent',
                  color: active ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                }}
              >
                {tab.name}
              </button>
            )
          })}
          <button
            type="button"
            onClick={handleAddTab}
            aria-label="Novo quadro"
            className="rounded-lg border px-2 py-1 text-xs"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => addNode({ kind: 'cena', title: 'Novo Card' })}
            className="flex items-center gap-1 rounded-lg border px-2.5 py-1"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
          >
            <StickyNote className="h-3 w-3" style={{ color: 'var(--accent-primary)' }} />
            + Card
          </button>
          <button
            type="button"
            onClick={() => setPickerOpen((p) => !p)}
            className="flex items-center gap-1 rounded-lg border px-2.5 py-1"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
          >
            <BookOpen className="h-3 w-3" style={{ color: 'var(--accent-primary)' }} />
            + Ficha
          </button>
          <button
            type="button"
            onClick={() => addNode({ kind: 'grupo', title: 'Novo Grupo' })}
            className="flex items-center gap-1 rounded-lg border px-2.5 py-1"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
          >
            <BoxSelect className="h-3 w-3" style={{ color: 'var(--accent-primary)' }} />
            + Grupo
          </button>
          <input
            ref={imgRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleInsertImage(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => imgRef.current?.click()}
            className="flex items-center gap-1 rounded-lg border px-2.5 py-1"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
          >
            <ImagePlus className="h-3 w-3" style={{ color: 'var(--accent-primary)' }} />
            + Imagem
          </button>
          <button
            type="button"
            onClick={() => addNode({ kind: 'texto', title: 'Nota' })}
            className="flex items-center gap-1 rounded-lg border px-2.5 py-1"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
          >
            <Type className="h-3 w-3" style={{ color: 'var(--accent-primary)' }} />
            + Texto
          </button>
          <button
            type="button"
            disabled={flowNodes.length < 2}
            onClick={() => {
              setConnSource(flowNodes[0]?.id ?? '')
              setConnTarget(flowNodes[1]?.id ?? '')
              setConnectOpen((p) => !p)
            }}
            className="flex items-center gap-1 rounded-lg border px-2.5 py-1 disabled:opacity-40"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
          >
            <Link2 className="h-3 w-3" />
            + Link
          </button>
          <button
            type="button"
            onClick={handleAutoArrange}
            className="flex items-center gap-1 rounded-lg border px-2.5 py-1"
            style={{
              borderColor: 'var(--border-strong)',
              color: 'var(--accent-primary)',
            }}
          >
            <LayoutGrid className="h-3 w-3" />
            Arranjar
          </button>
          <select
            aria-label="Modo do quadro"
            value={currentTab.mode}
            onChange={(e) => {
              const mode = e.target.value as PlotBoardTabMode
              const nextTabs = tabs.map((t) =>
                t.id === activeTabId ? { ...t, mode } : t,
              )
              persistSnapshot(flowNodes, edges, nextTabs, activeTabId)
            }}
            className="rounded-lg border px-2 py-1 text-[10.5px] outline-none"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          >
            <option value="quadro">Quadro</option>
            <option value="timeline">Linha do tempo</option>
            <option value="familia">Família</option>
          </select>
        </div>
      </header>

      {/* Canvas 100% Largura */}
      <div
        className="starfield-bg relative min-h-0 flex-1 overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--surface-input)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {pickerOpen ? (
          <div
            className="glass-card absolute top-3 left-3 z-30 max-h-72 w-60 space-y-1 overflow-y-auto rounded-xl border p-3 shadow-2xl"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase" style={{ color: 'var(--accent-primary)' }}>
                Inserir ficha da Wiki
              </span>
              <button type="button" onClick={() => setPickerOpen(false)} style={{ color: 'var(--ink-muted)' }}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {universeEntries.length === 0 ? (
              <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                Nenhuma ficha no Universo.
              </p>
            ) : (
              universeEntries.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    addNode({
                      kind: 'ficha',
                      title: entry.name,
                      summary: entry.summary,
                      imageDataUrl: entry.imageDataUrl,
                      entryId: entry.id,
                      linkedEntries: [entry],
                    })
                    setPickerOpen(false)
                  }}
                  className="block w-full truncate rounded-lg border px-2.5 py-1.5 text-left text-xs hover:opacity-85"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
                >
                  {entry.name}
                </button>
              ))
            )}
          </div>
        ) : null}

        {connectOpen ? (
          <div
            className="glass-card absolute top-3 left-3 z-30 flex flex-wrap items-end gap-2 rounded-xl border p-3 shadow-2xl"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            <select
              value={connSource}
              onChange={(e) => setConnSource(e.target.value)}
              className="rounded border px-2 py-1 text-xs outline-none"
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              {flowNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.data.title}
                </option>
              ))}
            </select>
            <select
              value={connTarget}
              onChange={(e) => setConnTarget(e.target.value)}
              className="rounded border px-2 py-1 text-xs outline-none"
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              {flowNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.data.title}
                </option>
              ))}
            </select>
            <select
              value={connLegendId}
              onChange={(e) => setConnLegendId(e.target.value)}
              className="rounded border px-2 py-1 text-xs outline-none"
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              {legendItems.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                if (!connSource || !connTarget || connSource === connTarget) return
                const lg =
                  legendItems.find((l) => l.id === connLegendId) ?? legendItems[0]
                const newEdge: PlotConnectionEdge = {
                  id: `edge_${Date.now()}`,
                  source: connSource,
                  target: connTarget,
                  label: lg?.label ?? 'ligação',
                  threadColor: lg?.color ?? '#6ee7b7',
                }
                const nextEdges = [...edges, newEdge]
                setEdges(nextEdges)
                setConnectOpen(false)
                persistSnapshot(flowNodes, nextEdges)
              }}
              className="rounded-lg px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--ink-on-accent)',
              }}
            >
              Ligar
            </button>
            <button
              type="button"
              onClick={() => setConnectOpen(false)}
              className="rounded p-1"
              style={{ color: 'var(--ink-muted)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {currentTab.mode === 'timeline' ? (
          <div className="h-full overflow-x-auto overflow-y-auto p-6">
            <h3 className="font-display text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Linha do Tempo
            </h3>
            <p className="mb-6 text-xs" style={{ color: 'var(--ink-muted)' }}>
              Ordenada pelo campo &ldquo;Quando?&rdquo; editável diretamente em cada cartão.
            </p>
            <div className="relative flex min-w-max items-start gap-5 pt-6">
              <div
                className="absolute top-2 right-0 left-0 h-0.5"
                style={{ backgroundColor: 'var(--accent-primary)', opacity: 0.35 }}
              />
              {timelineSorted.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Clique em <strong>+ Card</strong> acima para começar sua linha do tempo.
                </p>
              ) : (
                timelineSorted.map((node) => (
                  <div
                    key={node.id}
                    className="glass-card relative w-60 shrink-0 rounded-xl border p-3.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span
                      className="font-mono-meta absolute -top-6 left-4 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor: node.data.accentColor || 'var(--accent-primary)',
                        color: 'var(--ink-on-accent)',
                      }}
                    >
                      {node.data.whenLabel || node.data.act}
                    </span>
                    <p className="font-display text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
                      {node.data.title}
                    </p>
                    <p className="font-editorial mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {node.data.summary || 'Sem descrição.'}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <ReactFlow
            nodes={displayNodes}
            edges={flowEdges}
            nodeTypes={NODE_TYPES}
            connectionMode={ConnectionMode.Loose}
            onNodesChange={handleNodesChange}
            onNodeDragStop={handleNodeDragStop}
            onConnect={handleConnect}
            fitView={displayNodes.length > 0}
            fitViewOptions={{ padding: 0.28 }}
            proOptions={{ hideAttribution: true }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1.1}
              color="var(--border-subtle)"
            />
            <Controls />
            <MiniMap
              pannable
              zoomable
              nodeColor="var(--accent-primary)"
              maskColor="rgba(0,0,0,0.42)"
            />
          </ReactFlow>
        )}

        {/* LEGENDA DAS CONEXÕES flutuante com + Adicionar cor */}
        {currentTab.mode !== 'timeline' ? (
          <div
            className="glass-card absolute top-3 right-3 z-20 w-[178px] rounded-xl border p-2 text-[10px] shadow-xl"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => setLegendOpen((p) => !p)}
              className="flex w-full items-center justify-between text-[9px] font-semibold tracking-[0.14em] uppercase"
              style={{ color: 'var(--ink-secondary)' }}
            >
              <span>Legenda das conexões</span>
              <span>{legendOpen ? '▾' : '▸'}</span>
            </button>

            {legendOpen ? (
              <div className="mt-2 space-y-1.5">
                <ul className="space-y-1">
                  {legendItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-1.5"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span
                          className="truncate text-[10.5px]"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {item.label}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveLegendItem(item.id)}
                        aria-label={`Remover ${item.label}`}
                        className="opacity-45 hover:opacity-100"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    </li>
                  ))}
                </ul>

                {addingColor ? (
                  <div className="space-y-1.5 border-t pt-2" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="flex gap-1">
                      <input
                        type="color"
                        value={newColorHex}
                        onChange={(e) => setNewColorHex(e.target.value)}
                        className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent"
                      />
                      <input
                        type="text"
                        autoFocus
                        value={newColorLabel}
                        onChange={(e) => setNewColorLabel(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddLegendItem()
                          if (e.key === 'Escape') setAddingColor(false)
                        }}
                        placeholder="Nome..."
                        className="min-w-0 flex-1 rounded border px-1.5 py-0.5 text-[10px] outline-none"
                        style={{
                          backgroundColor: 'var(--surface-input)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-primary)',
                        }}
                      />
                    </div>
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setAddingColor(false)}
                        className="text-[9.5px]"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={handleAddLegendItem}
                        className="rounded px-2 py-0.5 text-[9.5px] font-semibold"
                        style={{
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--ink-on-accent)',
                        }}
                      >
                        Salvar
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingColor(true)}
                    className="mt-1 w-full rounded-lg border border-dashed py-1 text-[10px] font-medium"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    + Adicionar cor
                  </button>
                )}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function PlotBoardView(props: PlotBoardViewProps) {
  return (
    <ReactFlowProvider>
      <PlotBoardCanvas key={props.bookId} {...props} />
    </ReactFlowProvider>
  )
}
