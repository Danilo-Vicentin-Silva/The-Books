import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react'
import type Konva from 'konva'
import {
  Circle,
  Group,
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
} from 'react-konva'
import {
  Box,
  Copy,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Globe2,
  Hand,
  ImagePlus,
  Layers,
  Link2,
  Lock,
  Minus,
  MousePointer2,
  Mountain,
  Paintbrush,
  Pencil,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Route,
  Ruler,
  Search,
  Sparkles,
  Stamp,
  Trash2,
  Type,
  Undo2,
  Unlock,
  X,
} from 'lucide-react'
import { saveFantasyMap } from '@/db/repositories'
import { compressPortraitImage } from '@/features/encyclopedia/universeMeta'
import { MapCartographyFrame } from '@/features/maps/MapCartographyFrame'
import {
  DEFAULT_MAP_LAYERS,
  WORLD_PRESETS,
  generateStarterFeatures,
  renderLandmassCanvas,
  renderPaperBackdrop,
} from '@/features/maps/mapProceduralWorld'
import {
  MAP_STAMP_CATEGORIES,
  MAP_STAMP_META,
  getStampImage,
  getStampPreviewDataUrl,
} from '@/features/maps/mapStampAssets'
import {
  MAP_TEXTURE_BRUSHES,
  getBrushPatternCanvas,
  getBrushSwatchDataUrl,
} from '@/features/maps/mapTextures'
import type {
  FantasyMapRecord,
  MapGridKind,
  MapLabelPreset,
  MapLandSculptStroke,
  MapLayerVisibility,
  MapPathItem,
  MapPathKind,
  MapRegionLabel,
  MapSheetPreset,
  MapSheetTab,
  MapStampItem,
  MapStampKind,
  MapStyleMode,
  MapTerrainBrush,
  MapTerrainStroke,
  MapThemeBg,
  MapWorldPreset,
  UniverseEntry,
} from '@/types/studio'

const CANVAS_W = 1040
const CANVAS_H = 660

type ActiveTool =
  | { type: 'select' }
  | { type: 'pan' }
  | { type: 'sculpt'; mode: 'raise' | 'lower' }
  | { type: 'brush'; brush: MapTerrainBrush }
  | { type: 'eraser' }
  | { type: 'path'; kind: MapPathKind }
  | { type: 'stamp'; kind: MapStampKind }
  | { type: 'label' }
  | { type: 'measure' }

interface MapEditorViewProps {
  bookId: string
  bookTitle: string
  record: FantasyMapRecord | undefined
  universeEntries: UniverseEntry[]
  onOpenUniverseEntry: (entryId: string) => void
}

const SHEET_LABELS: Record<MapSheetPreset, { label: string; kmPer100: number }> = {
  continente: { label: 'Continente · 4096×2560', kmPer100: 250 },
  reino: { label: 'Reino · 2880×1800', kmPer100: 80 },
  cidade: { label: 'Cidade · 2048×1440', kmPer100: 2 },
  masmorra: { label: 'Masmorra · 1600×1200', kmPer100: 0.05 },
}

const THEME_BG: Record<MapThemeBg, { label: string; color: string; inkColor: string }> = {
  pergaminho: { label: 'Pergaminho', color: '#efe3c6', inkColor: '#2d2116' },
  'mar-profundo': { label: 'Mar profundo', color: '#1b4965', inkColor: '#e2f1f8' },
  'noite-estelar': { label: 'Noite estelar', color: '#131826', inkColor: '#e5e7eb' },
  'papel-limpo': { label: 'Papel limpo', color: '#faf7f0', inkColor: '#1f1c18' },
}

const PATH_META: Record<
  MapPathKind,
  { label: string; color: string; dash?: number[]; defaultWidth: number }
> = {
  river: { label: 'Rio', color: '#3b82a6', defaultWidth: 4 },
  road: { label: 'Estrada', color: '#704926', dash: [9, 6], defaultWidth: 3 },
  'sea-route': { label: 'Rota', color: '#1e3a5f', dash: [5, 7], defaultWidth: 2.2 },
  border: { label: 'Fronteira', color: '#9c2f2f', dash: [12, 6], defaultWidth: 3 },
}

const LABEL_PRESETS: Record<
  MapLabelPreset,
  { label: string; fontFamily: string; fontStyle: string; fontSize: number; spacing: number }
> = {
  kingdom: {
    label: 'Reino',
    fontFamily: 'Cormorant Garamond, Georgia, serif',
    fontStyle: 'bold',
    fontSize: 26,
    spacing: 4.5,
  },
  sea: {
    label: 'Mar',
    fontFamily: 'Cormorant Garamond, Georgia, serif',
    fontStyle: 'italic bold',
    fontSize: 20,
    spacing: 5,
  },
  region: {
    label: 'Região',
    fontFamily: 'Lora, Georgia, serif',
    fontStyle: 'bold',
    fontSize: 16,
    spacing: 2,
  },
  note: {
    label: 'Nota',
    fontFamily: 'Lora, Georgia, serif',
    fontStyle: 'italic',
    fontSize: 13,
    spacing: 0.4,
  },
}

const LAYER_LABELS: ReadonlyArray<{ key: keyof MapLayerVisibility; label: string }> = [
  { key: 'parchment', label: 'Pergaminho & linhas' },
  { key: 'landmass', label: 'Continentes & costas' },
  { key: 'biomes', label: 'Biomas & pincéis' },
  { key: 'paths', label: 'Rios, estradas e rotas' },
  { key: 'grid', label: 'Grade cartográfica' },
  { key: 'stamps', label: 'Carimbos' },
  { key: 'labels', label: 'Rótulos' },
  { key: 'frame', label: 'Moldura, rosa e cartucho' },
]

function makeDefaultMaps(bookTitle: string, record?: FantasyMapRecord): MapSheetTab[] {
  if (record?.maps && record.maps.length > 0) return record.maps
  return [
    {
      id: 'map_main',
      name: record?.title || `Mapa 1 — ${bookTitle}`,
      styleMode: record?.styleMode ?? 'color',
      sheetPreset: record?.sheetPreset ?? 'continente',
      themeBg: record?.themeBg ?? 'pergaminho',
      gridKind: record?.gridKind ?? 'none',
      gridOpacity: record?.gridOpacity ?? 0.25,
      strokes: record?.strokes ?? [],
      stamps: record?.stamps ?? [],
      regionLabels: record?.regionLabels ?? [],
      worldPreset: 'none',
      worldSeed: 1024,
      landSculpts: [],
      paths: [],
      layers: { ...DEFAULT_MAP_LAYERS },
      clipBiomesToLand: false,
      showCartouche: true,
      cartoucheSubtitle: 'Carta Geográfica',
      scaleKmPer100Px: 250,
    },
  ]
}

function GridLayer({
  kind,
  opacity,
  strokeColor,
}: {
  kind: MapGridKind
  opacity: number
  strokeColor: string
}) {
  const lines = useMemo(() => {
    if (kind === 'none') {
      return { paths: [] as number[][], dots: [] as Array<{ x: number; y: number }> }
    }
    const paths: number[][] = []
    const dots: Array<{ x: number; y: number }> = []
    if (kind === 'square') {
      const step = 48
      for (let x = step; x < CANVAS_W; x += step) paths.push([x, 0, x, CANVAS_H])
      for (let y = step; y < CANVAS_H; y += step) paths.push([0, y, CANVAS_W, y])
    } else if (kind === 'hex') {
      const r = 34
      const dx = r * 1.5
      const dy = r * Math.sqrt(3)
      for (let col = 0; col * dx < CANVAS_W + r; col += 1) {
        const cx = col * dx
        const offset = col % 2 === 1 ? dy / 2 : 0
        for (let row = -1; row * dy < CANVAS_H + r; row += 1) {
          const cy = row * dy + offset
          const pts: number[] = []
          for (let i = 0; i < 6; i += 1) {
            const ang = (Math.PI / 3) * i
            pts.push(cx + r * Math.cos(ang), cy + r * Math.sin(ang))
          }
          pts.push(pts[0], pts[1])
          paths.push(pts)
        }
      }
    } else if (kind === 'dots') {
      const step = 40
      for (let x = step; x < CANVAS_W; x += step) {
        for (let y = step; y < CANVAS_H; y += step) {
          dots.push({ x, y })
        }
      }
    }
    return { paths, dots }
  }, [kind])

  if (kind === 'none') return null

  return (
    <Layer listening={false} opacity={opacity}>
      {lines.paths.map((pts, i) => (
        <Line key={i} points={pts} stroke={strokeColor} strokeWidth={1} />
      ))}
      {lines.dots.map((d, i) => (
        <Circle key={i} x={d.x} y={d.y} radius={1.6} fill={strokeColor} />
      ))}
    </Layer>
  )
}

function StampCanvasNode({
  stamp,
  styleMode,
  selected,
  draggable,
  hasLink,
  onSelect,
  onDragEnd,
}: {
  stamp: MapStampItem
  styleMode: MapStyleMode
  selected: boolean
  draggable: boolean
  hasLink: boolean
  onSelect: () => void
  onDragEnd: (x: number, y: number) => void
}) {
  const [, bump] = useState(0)
  const img = useMemo(
    () => getStampImage(stamp.kind, styleMode, () => bump((n) => n + 1)),
    [stamp.kind, styleMode],
  )
  const w = 74 * stamp.scale
  const h = 56 * stamp.scale

  return (
    <Group
      x={stamp.x}
      y={stamp.y}
      rotation={stamp.rotation ?? 0}
      draggable={draggable && !stamp.locked}
      onClick={(e) => {
        e.cancelBubble = true
        onSelect()
      }}
      onTap={(e) => {
        e.cancelBubble = true
        onSelect()
      }}
      onDragEnd={(e) => onDragEnd(e.target.x(), e.target.y())}
    >
      {selected ? (
        <Rect
          x={-w / 2 - 5}
          y={-h / 2 - 5}
          width={w + 10}
          height={h + 10}
          cornerRadius={6}
          stroke="#4dd8b5"
          strokeWidth={1.6}
          dash={[5, 3]}
        />
      ) : null}
      <KonvaImage
        image={img}
        x={0}
        y={0}
        offsetX={w / 2}
        offsetY={h / 2}
        scaleX={stamp.flipX ? -1 : 1}
        width={w}
        height={h}
      />
      {hasLink ? (
        <Circle
          x={w * 0.36}
          y={-h * 0.34}
          radius={5.5}
          fill="#d4af37"
          stroke="#111"
          strokeWidth={1.4}
        />
      ) : null}
      {stamp.label ? (
        <Group y={h / 2 + 4}>
          <Rect
            x={-(stamp.label.length * 3.8 + 12)}
            y={-2}
            width={stamp.label.length * 7.6 + 24}
            height={21}
            cornerRadius={5}
            fill={
              styleMode === 'ink'
                ? 'rgba(239, 227, 198, 0.92)'
                : 'rgba(255, 251, 240, 0.94)'
            }
          />
          <Text
            x={-90}
            y={2}
            width={180}
            text={stamp.label}
            align="center"
            fontFamily="Cormorant Garamond, Georgia, serif"
            fontSize={13}
            fontStyle="bold"
            fill="#261a10"
          />
        </Group>
      ) : null}
    </Group>
  )
}

function UnderlayLayer({ dataUrl, opacity }: { dataUrl?: string; opacity: number }) {
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    if (!dataUrl) {
      return
    }
    let active = true
    const img = new window.Image()
    img.onload = () => {
      if (active) setLoadedImg(img)
    }
    img.src = dataUrl
    return () => {
      active = false
    }
  }, [dataUrl])

  if (!dataUrl || !loadedImg) return null
  return (
    <Layer listening={false} opacity={opacity}>
      <KonvaImage image={loadedImg} width={CANVAS_W} height={CANVAS_H} />
    </Layer>
  )
}

export function MapEditorView({
  bookId,
  bookTitle,
  record,
  universeEntries,
  onOpenUniverseEntry,
}: MapEditorViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const stageRef = useRef<Konva.Stage | null>(null)
  const backdropLayerRef = useRef<Konva.Layer | null>(null)
  const landmassLayerRef = useRef<Konva.Layer | null>(null)
  const biomeLayerRef = useRef<Konva.Layer | null>(null)
  const underlayInputRef = useRef<HTMLInputElement | null>(null)
  const drawingRef = useRef(false)
  const sculptThrottleRef = useRef(0)

  const [maps, setMaps] = useState<MapSheetTab[]>(() => makeDefaultMaps(bookTitle, record))
  const [activeMapId, setActiveMapId] = useState<string>(
    () => record?.activeMapId ?? makeDefaultMaps(bookTitle, record)[0].id,
  )
  const activeMap = useMemo(
    () => maps.find((m) => m.id === activeMapId) ?? maps[0],
    [maps, activeMapId],
  )
  const layers = useMemo<MapLayerVisibility>(
    () => ({ ...DEFAULT_MAP_LAYERS, ...(activeMap.layers ?? {}) }),
    [activeMap.layers],
  )
  const paths = useMemo<MapPathItem[]>(() => activeMap.paths ?? [], [activeMap.paths])
  const sculpts = useMemo<MapLandSculptStroke[]>(
    () => activeMap.landSculpts ?? [],
    [activeMap.landSculpts],
  )
  const worldPreset: MapWorldPreset = activeMap.worldPreset ?? 'none'
  const worldSeed = activeMap.worldSeed ?? 1024
  const scaleKmPer100 = activeMap.scaleKmPer100Px ?? SHEET_LABELS[activeMap.sheetPreset].kmPer100

  const [tool, setTool] = useState<ActiveTool>({ type: 'brush', brush: 'forest' })
  const [brushSize, setBrushSize] = useState(44)
  const [brushOpacity, setBrushOpacity] = useState(0.85)
  const [brushSoftness, setBrushSoftness] = useState(0.55)
  const [pathWidth, setPathWidth] = useState(4)
  const [borderColor, setBorderColor] = useState('#9c2f2f')

  const [showBrushesPanel, setShowBrushesPanel] = useState(true)
  const [showStampsPanel, setShowStampsPanel] = useState(true)
  const [stampSearch, setStampSearch] = useState('')
  const [stampMode, setStampMode] = useState<'single' | 'spray'>('single')

  const [selectedStampId, setSelectedStampId] = useState<string | null>(null)
  const [selectedLabelId, setSelectedLabelId] = useState<string | null>(null)
  const [selectedPathId, setSelectedPathId] = useState<string | null>(null)
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false)
  const [editingStampName, setEditingStampName] = useState(false)
  const [renamingMapOpen, setRenamingMapOpen] = useState(false)

  const [worldMenuOpen, setWorldMenuOpen] = useState(false)
  const [pendingPreset, setPendingPreset] = useState<MapWorldPreset>('continent')
  const [pendingSeed, setPendingSeed] = useState<number>(4217)
  const [genStarterFeatures, setGenStarterFeatures] = useState(true)

  const [layersMenuOpen, setLayersMenuOpen] = useState(false)
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [measurePoints, setMeasurePoints] = useState<Array<{ x: number; y: number }>>([])

  const [perspective3d, setPerspective3d] = useState(record?.perspective3d ?? false)
  const [baseScale, setBaseScale] = useState(0.72)
  const [userZoom, setUserZoom] = useState(1)
  const [stagePan, setStagePan] = useState({ x: 0, y: 0 })

  const [historyPast, setHistoryPast] = useState<MapSheetTab[][]>([])
  const [historyFuture, setHistoryFuture] = useState<MapSheetTab[][]>([])
  const [savedNotice, setSavedNotice] = useState(false)
  const [sculptTick, setSculptTick] = useState(0)

  const stageScale = Math.max(0.32, Math.min(2.6, baseScale * userZoom))

  // Offscreen canvases for procedural backdrop, landmass, mask & biome strokes
  const backdropCanvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = CANVAS_W
    c.height = CANVAS_H
    return c
  }, [])
  const landmassCanvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = CANVAS_W
    c.height = CANVAS_H
    return c
  }, [])
  const landMaskCanvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = CANVAS_W
    c.height = CANVAS_H
    return c
  }, [])
  const biomeCanvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = CANVAS_W
    c.height = CANVAS_H
    return c
  }, [])

  // Resize observer
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const updateSize = () => {
      const availW = el.clientWidth - 16
      const availH = el.clientHeight - 16
      setBaseScale(Math.max(0.32, Math.min(1.15, Math.min(availW / CANVAS_W, availH / CANVAS_H))))
    }
    updateSize()
    const observer = new ResizeObserver(updateSize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [showBrushesPanel, showStampsPanel])

  // Paint backdrop canvas
  useEffect(() => {
    renderPaperBackdrop(backdropCanvas, activeMap.themeBg, activeMap.styleMode, layers.parchment)
    backdropLayerRef.current?.batchDraw()
  }, [backdropCanvas, activeMap.themeBg, activeMap.styleMode, layers.parchment])

  // Paint procedural landmass + mask canvas
  useEffect(() => {
    renderLandmassCanvas(
      landmassCanvas,
      landMaskCanvas,
      worldPreset,
      worldSeed,
      sculpts,
      activeMap.themeBg,
      activeMap.styleMode,
      layers.landmass,
    )
    landmassLayerRef.current?.batchDraw()
  }, [
    landmassCanvas,
    landMaskCanvas,
    worldPreset,
    worldSeed,
    sculpts,
    sculptTick,
    activeMap.themeBg,
    activeMap.styleMode,
    layers.landmass,
  ])

  // Paint textured biome strokes (soft watercolor edges + optional land clipping)
  useEffect(() => {
    const ctx = biomeCanvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)
    if (!layers.biomes) {
      biomeLayerRef.current?.batchDraw()
      return
    }

    activeMap.strokes.forEach((stroke) => {
      if (stroke.points.length < 2) return
      const patternCanvas = getBrushPatternCanvas(stroke.brush, activeMap.styleMode)
      const pattern = ctx.createPattern(patternCanvas, 'repeat')
      const soft = stroke.softness ?? 0.45
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(stroke.points[0], stroke.points[1])
      for (let i = 2; i < stroke.points.length; i += 2) {
        ctx.lineTo(stroke.points[i], stroke.points[i + 1])
      }
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = stroke.size
      ctx.globalAlpha = stroke.opacity ?? 0.88
      ctx.strokeStyle = pattern ?? '#98b46d'
      if (soft > 0.05) {
        ctx.shadowColor = activeMap.styleMode === 'ink' ? '#7a6343' : 'rgba(62, 82, 54, 0.55)'
        ctx.shadowBlur = soft * stroke.size * 0.45
      }
      if (stroke.brush === 'road') {
        ctx.setLineDash([stroke.size * 1.4, stroke.size * 0.9])
      }
      ctx.stroke()
      ctx.restore()
    })

    const hasLand = worldPreset !== 'none' || sculpts.length > 0
    if (activeMap.clipBiomesToLand && hasLand) {
      ctx.save()
      ctx.globalCompositeOperation = 'destination-in'
      ctx.drawImage(landMaskCanvas, 0, 0)
      ctx.restore()
    }

    biomeLayerRef.current?.batchDraw()
  }, [
    biomeCanvas,
    landMaskCanvas,
    activeMap.strokes,
    activeMap.styleMode,
    activeMap.clipBiomesToLand,
    layers.biomes,
    worldPreset,
    sculpts.length,
    sculptTick,
  ])

  const persistMaps = useCallback(
    (nextMaps: MapSheetTab[], nextActiveId: string, next3d = perspective3d) => {
      const current = nextMaps.find((m) => m.id === nextActiveId) ?? nextMaps[0]
      void saveFantasyMap({
        bookId,
        title: current.name,
        styleMode: current.styleMode,
        strokes: current.strokes,
        stamps: current.stamps,
        regionLabels: current.regionLabels,
        showLegend: true,
        perspective3d: next3d,
        maps: nextMaps,
        activeMapId: nextActiveId,
        gridKind: current.gridKind,
        gridOpacity: current.gridOpacity,
        sheetPreset: current.sheetPreset,
        themeBg: current.themeBg,
      }).then(() => {
        setSavedNotice(true)
        window.setTimeout(() => setSavedNotice(false), 1100)
      })
    },
    [bookId, perspective3d],
  )

  const mutateActiveMap = useCallback(
    (updater: (tab: MapSheetTab) => MapSheetTab, pushUndo = true) => {
      setMaps((prev) => {
        if (pushUndo) {
          setHistoryPast((h) => [...h.slice(-19), prev])
          setHistoryFuture([])
        }
        const next = prev.map((t) => (t.id === activeMapId ? updater(t) : t))
        persistMaps(next, activeMapId)
        return next
      })
    },
    [activeMapId, persistMaps],
  )

  const handleUndo = () => {
    if (historyPast.length === 0) return
    const previous = historyPast[historyPast.length - 1]
    setHistoryPast((h) => h.slice(0, -1))
    setHistoryFuture((f) => [maps, ...f.slice(0, 19)])
    setMaps(previous)
    persistMaps(previous, activeMapId)
  }

  const handleRedo = () => {
    if (historyFuture.length === 0) return
    const next = historyFuture[0]
    setHistoryFuture((f) => f.slice(1))
    setHistoryPast((h) => [...h.slice(-19), maps])
    setMaps(next)
    persistMaps(next, activeMapId)
  }

  const handleAddMap = () => {
    const tab: MapSheetTab = {
      id: `map_${Date.now()}`,
      name: `Mapa ${maps.length + 1}`,
      styleMode: activeMap.styleMode,
      sheetPreset: 'continente',
      themeBg: 'pergaminho',
      gridKind: 'none',
      gridOpacity: 0.25,
      strokes: [],
      stamps: [],
      regionLabels: [],
      worldPreset: 'none',
      worldSeed: Math.floor(Math.random() * 9000) + 100,
      landSculpts: [],
      paths: [],
      layers: { ...DEFAULT_MAP_LAYERS },
      showCartouche: true,
      cartoucheSubtitle: 'Carta Geográfica',
      scaleKmPer100Px: 250,
    }
    const next = [...maps, tab]
    setMaps(next)
    setActiveMapId(tab.id)
    setSelectedStampId(null)
    setSelectedLabelId(null)
    setSelectedPathId(null)
    setMeasurePoints([])
    persistMaps(next, tab.id)
  }

  const handleDeleteCurrentMap = () => {
    if (maps.length <= 1) return
    const remaining = maps.filter((m) => m.id !== activeMapId)
    setMaps(remaining)
    setActiveMapId(remaining[0].id)
    setSelectedStampId(null)
    setSelectedLabelId(null)
    setSelectedPathId(null)
    persistMaps(remaining, remaining[0].id)
  }

  const handleApplyWorld = () => {
    const features = genStarterFeatures
      ? generateStarterFeatures(CANVAS_W, CANVAS_H, pendingPreset, pendingSeed)
      : { stamps: [], paths: [], labels: [] }
    mutateActiveMap((tab) => ({
      ...tab,
      worldPreset: pendingPreset,
      worldSeed: pendingSeed,
      landSculpts: [],
      strokes: [],
      stamps: features.stamps,
      paths: features.paths,
      regionLabels: features.labels,
      clipBiomesToLand: pendingPreset !== 'none',
      layers: { ...DEFAULT_MAP_LAYERS, ...(tab.layers ?? {}), landmass: true },
    }))
    setWorldMenuOpen(false)
    setSelectedStampId(null)
    setSelectedLabelId(null)
    setSelectedPathId(null)
  }

  const clearSelections = () => {
    setSelectedStampId(null)
    setSelectedLabelId(null)
    setSelectedPathId(null)
    setLinkPopoverOpen(false)
    setEditingStampName(false)
  }

  const getCoords = () => {
    const pos = stageRef.current?.getPointerPosition()
    if (!pos) return null
    return {
      x: (pos.x - stagePan.x) / stageScale,
      y: (pos.y - stagePan.y) / stageScale,
    }
  }

  const eraseAt = (x: number, y: number) => {
    mutateActiveMap((tab) => {
      const nextStrokes = tab.strokes.filter((s) => {
        for (let i = 0; i < s.points.length; i += 2) {
          if (Math.hypot(s.points[i] - x, s.points[i + 1] - y) <= s.size * 0.65 + 14) {
            return false
          }
        }
        return true
      })
      const nextPaths = (tab.paths ?? []).filter((p) => {
        for (let i = 0; i < p.points.length; i += 2) {
          if (Math.hypot(p.points[i] - x, p.points[i + 1] - y) <= p.width + 14) {
            return false
          }
        }
        return true
      })
      return { ...tab, strokes: nextStrokes, paths: nextPaths }
    }, false)
  }

  const handleMouseDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (tool.type === 'pan') return
    const coords = getCoords()
    if (!coords) return

    if (tool.type === 'measure') {
      setMeasurePoints((prev) => [...prev, coords])
      return
    }

    if (tool.type === 'sculpt') {
      drawingRef.current = true
      const sc: MapLandSculptStroke = {
        id: `scl_${Date.now()}`,
        mode: tool.mode,
        size: brushSize,
        points: [coords.x, coords.y],
      }
      setHistoryPast((h) => [...h.slice(-19), maps])
      setHistoryFuture([])
      setMaps((prev) =>
        prev.map((t) =>
          t.id === activeMapId
            ? { ...t, landSculpts: [...(t.landSculpts ?? []), sc] }
            : t,
        ),
      )
      clearSelections()
      return
    }

    if (tool.type === 'brush') {
      drawingRef.current = true
      const stroke: MapTerrainStroke = {
        id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        brush: tool.brush,
        size: tool.brush === 'road' ? Math.max(5, Math.round(brushSize * 0.22)) : brushSize,
        opacity: brushOpacity,
        softness: brushSoftness,
        points: [coords.x, coords.y, coords.x + 1, coords.y + 1],
      }
      setHistoryPast((h) => [...h.slice(-19), maps])
      setHistoryFuture([])
      setMaps((prev) =>
        prev.map((t) =>
          t.id === activeMapId ? { ...t, strokes: [...t.strokes, stroke] } : t,
        ),
      )
      clearSelections()
      return
    }

    if (tool.type === 'path') {
      drawingRef.current = true
      const item: MapPathItem = {
        id: `pth_${Date.now()}`,
        kind: tool.kind,
        points: [coords.x, coords.y, coords.x + 1, coords.y + 1],
        width: pathWidth,
        color: tool.kind === 'border' ? borderColor : undefined,
      }
      setHistoryPast((h) => [...h.slice(-19), maps])
      setHistoryFuture([])
      setMaps((prev) =>
        prev.map((t) =>
          t.id === activeMapId ? { ...t, paths: [...(t.paths ?? []), item] } : t,
        ),
      )
      clearSelections()
      return
    }

    if (tool.type === 'eraser') {
      eraseAt(coords.x, coords.y)
      return
    }

    if (tool.type === 'stamp') {
      const count = stampMode === 'spray' ? 3 : 1
      const added: MapStampItem[] = []
      for (let i = 0; i < count; i += 1) {
        const jx = count === 1 ? 0 : (Math.random() - 0.5) * 90
        const jy = count === 1 ? 0 : (Math.random() - 0.5) * 70
        const sc = count === 1 ? 1 : 0.72 + Math.random() * 0.48
        added.push({
          id: `stp_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
          kind: tool.kind,
          label: count === 1 ? MAP_STAMP_META[tool.kind].label : '',
          x: Math.round(coords.x + jx),
          y: Math.round(coords.y + jy),
          scale: Number(sc.toFixed(2)),
          rotation: 0,
        })
      }
      mutateActiveMap((tab) => ({ ...tab, stamps: [...tab.stamps, ...added] }))
      setSelectedStampId(added[0].id)
      setSelectedLabelId(null)
      setSelectedPathId(null)
      return
    }

    if (tool.type === 'label') {
      const newLabel: MapRegionLabel = {
        id: `lbl_${Date.now()}`,
        text: 'Nova Região',
        x: Math.round(coords.x),
        y: Math.round(coords.y),
        rotation: 0,
        fontSize: 22,
        variant: 'region',
        preset: 'region',
        letterSpacing: 2,
      }
      mutateActiveMap((tab) => ({
        ...tab,
        regionLabels: [...tab.regionLabels, newLabel],
      }))
      setSelectedLabelId(newLabel.id)
      setSelectedStampId(null)
      setSelectedPathId(null)
      setTool({ type: 'select' })
      return
    }

    if (e.target === e.target.getStage()) {
      clearSelections()
    }
  }

  const handleMouseMove = () => {
    if (!drawingRef.current) return
    const coords = getCoords()
    if (!coords) return

    if (tool.type === 'sculpt') {
      const now = performance.now()
      if (now - sculptThrottleRef.current < 45) return
      sculptThrottleRef.current = now
      setMaps((prev) =>
        prev.map((t) => {
          if (t.id !== activeMapId) return t
          const list = t.landSculpts ?? []
          if (list.length === 0) return t
          const last = list[list.length - 1]
          const updated = { ...last, points: [...last.points, coords.x, coords.y] }
          return { ...t, landSculpts: [...list.slice(0, -1), updated] }
        }),
      )
      setSculptTick((v) => v + 1)
      return
    }

    if (tool.type === 'brush') {
      setMaps((prev) =>
        prev.map((t) => {
          if (t.id !== activeMapId || t.strokes.length === 0) return t
          const last = t.strokes[t.strokes.length - 1]
          const updated = { ...last, points: [...last.points, coords.x, coords.y] }
          return { ...t, strokes: [...t.strokes.slice(0, -1), updated] }
        }),
      )
      return
    }

    if (tool.type === 'path') {
      setMaps((prev) =>
        prev.map((t) => {
          if (t.id !== activeMapId) return t
          const list = t.paths ?? []
          if (list.length === 0) return t
          const last = list[list.length - 1]
          const lx = last.points[last.points.length - 2]
          const ly = last.points[last.points.length - 1]
          if (Math.hypot(coords.x - lx, coords.y - ly) < 6) return t
          const updated = { ...last, points: [...last.points, coords.x, coords.y] }
          return { ...t, paths: [...list.slice(0, -1), updated] }
        }),
      )
    }
  }

  const handleMouseUp = () => {
    if (!drawingRef.current) return
    drawingRef.current = false
    persistMaps(maps, activeMapId)
  }

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault()
    const delta = e.evt.deltaY > 0 ? -0.1 : 0.1
    setUserZoom((z) => Math.max(0.5, Math.min(2.6, Number((z + delta).toFixed(2)))))
  }

  const handleUploadUnderlay = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const dataUrl = await compressPortraitImage(file)
    mutateActiveMap((tab) => ({
      ...tab,
      underlayDataUrl: dataUrl,
      underlayOpacity: tab.underlayOpacity ?? 0.35,
    }))
  }

  const handleExportPng = (pixelRatio: 2 | 3) => {
    setExportMenuOpen(false)
    const stage = stageRef.current
    if (!stage) return
    const prevS = selectedStampId
    const prevL = selectedLabelId
    const prevP = selectedPathId
    clearSelections()
    window.setTimeout(() => {
      const dataUrl = stage.toDataURL({ pixelRatio })
      const a = document.createElement('a')
      a.href = dataUrl
      a.download = `${activeMap.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}-${pixelRatio}x.png`
      a.click()
      setSelectedStampId(prevS)
      setSelectedLabelId(prevL)
      setSelectedPathId(prevP)
    }, 60)
  }

  const selectedStamp = useMemo(
    () => activeMap.stamps.find((s) => s.id === selectedStampId) ?? null,
    [activeMap.stamps, selectedStampId],
  )
  const selectedLabel = useMemo(
    () => activeMap.regionLabels.find((l) => l.id === selectedLabelId) ?? null,
    [activeMap.regionLabels, selectedLabelId],
  )
  const selectedPath = useMemo(
    () => paths.find((p) => p.id === selectedPathId) ?? null,
    [paths, selectedPathId],
  )

  const updateSelectedStamp = (patch: Partial<MapStampItem>) => {
    if (!selectedStamp) return
    mutateActiveMap((tab) => ({
      ...tab,
      stamps: tab.stamps.map((s) => (s.id === selectedStamp.id ? { ...s, ...patch } : s)),
    }))
  }

  const duplicateSelectedStamp = () => {
    if (!selectedStamp) return
    const copy: MapStampItem = {
      ...selectedStamp,
      id: `stp_${Date.now()}_dup`,
      x: selectedStamp.x + 28,
      y: selectedStamp.y + 20,
      locked: false,
    }
    mutateActiveMap((tab) => ({ ...tab, stamps: [...tab.stamps, copy] }))
    setSelectedStampId(copy.id)
  }

  const updateSelectedLabel = (patch: Partial<MapRegionLabel>) => {
    if (!selectedLabel) return
    mutateActiveMap((tab) => ({
      ...tab,
      regionLabels: tab.regionLabels.map((l) =>
        l.id === selectedLabel.id ? { ...l, ...patch } : l,
      ),
    }))
  }

  const updateSelectedPath = (patch: Partial<MapPathItem>) => {
    if (!selectedPath) return
    mutateActiveMap((tab) => ({
      ...tab,
      paths: (tab.paths ?? []).map((p) =>
        p.id === selectedPath.id ? { ...p, ...patch } : p,
      ),
    }))
  }

  const groupedStamps = useMemo(() => {
    const q = stampSearch.trim().toLowerCase()
    return MAP_STAMP_CATEGORIES.map((cat) => {
      const items = (
        Object.entries(MAP_STAMP_META) as Array<
          [MapStampKind, { label: string; category: string }]
        >
      ).filter(([, meta]) => {
        if (meta.category !== cat.id) return false
        if (!q) return true
        return meta.label.toLowerCase().includes(q)
      })
      return { ...cat, items }
    }).filter((g) => g.items.length > 0)
  }, [stampSearch])

  const measureStats = useMemo(() => {
    if (measurePoints.length < 2) return null
    let px = 0
    for (let i = 1; i < measurePoints.length; i += 1) {
      px += Math.hypot(
        measurePoints[i].x - measurePoints[i - 1].x,
        measurePoints[i].y - measurePoints[i - 1].y,
      )
    }
    const km = (px / 100) * scaleKmPer100
    const leagues = km / 5.556
    return {
      km,
      leagues,
      walkDays: Math.max(0.1, km / 30),
      horseDays: Math.max(0.1, km / 60),
      shipDays: Math.max(0.1, km / 140),
    }
  }, [measurePoints, scaleKmPer100])

  const themeMeta = THEME_BG[activeMap.themeBg]
  const brushSwatches = useMemo(
    () =>
      MAP_TEXTURE_BRUSHES.map((b) => ({
        ...b,
        swatch: getBrushSwatchDataUrl(b.id, activeMap.styleMode),
      })),
    [activeMap.styleMode],
  )
  const stampCount = Object.keys(MAP_STAMP_META).length
  const hasLandmass = worldPreset !== 'none' || sculpts.length > 0

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col gap-1.5 overflow-hidden">
      <input
        ref={underlayInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleUploadUnderlay(e)}
        className="hidden"
      />

      {/* Linha 1: Mapa, Estilo, Gerar Mundo, Folha, Tema, Grade, Camadas */}
      <header className="glass-card relative z-30 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1">
            {renamingMapOpen ? (
              <input
                type="text"
                autoFocus
                value={activeMap.name}
                onChange={(e) =>
                  mutateActiveMap((t) => ({ ...t, name: e.target.value }), false)
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') setRenamingMapOpen(false)
                }}
                onBlur={() => setRenamingMapOpen(false)}
                className="w-44 rounded-lg border px-2 py-1 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--accent-primary)',
                  color: 'var(--ink-primary)',
                }}
              />
            ) : (
              <select
                value={activeMapId}
                onChange={(e) => {
                  setActiveMapId(e.target.value)
                  clearSelections()
                  setMeasurePoints([])
                }}
                className="max-w-[190px] rounded-lg border px-2 py-1 text-xs font-medium outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              >
                {maps.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setRenamingMapOpen((p) => !p)}
              title="Renomear mapa"
              className="rounded-lg border p-1"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={handleAddMap}
              title="Novo mapa"
              className="rounded-lg border p-1"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
            >
              <Plus className="h-3 w-3" />
            </button>
            {maps.length > 1 ? (
              <button
                type="button"
                onClick={handleDeleteCurrentMap}
                title="Excluir mapa atual"
                className="rounded-lg border p-1"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--badge-danger)' }}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            ) : null}
          </div>

          <div
            className="flex items-center gap-0.5 rounded-lg border p-0.5"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--surface-input)',
            }}
          >
            {(
              [
                ['color', 'Aquarela'],
                ['ink', 'Clássicos'],
              ] as const
            ).map(([mode, label]) => {
              const active = activeMap.styleMode === mode
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => mutateActiveMap((t) => ({ ...t, styleMode: mode }))}
                  className="rounded px-2 py-0.5 text-[10.5px] font-semibold"
                  style={{
                    backgroundColor: active ? 'var(--accent-primary)' : 'transparent',
                    color: active ? 'var(--ink-on-accent)' : 'var(--ink-secondary)',
                  }}
                >
                  {label}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setWorldMenuOpen((p) => !p)
              setLayersMenuOpen(false)
              setExportMenuOpen(false)
            }}
            className="flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-semibold"
            style={{
              borderColor: worldMenuOpen ? 'var(--accent-primary)' : 'var(--border-strong)',
              backgroundColor: worldMenuOpen ? 'var(--accent-soft)' : 'transparent',
              color: 'var(--accent-primary)',
            }}
          >
            <Globe2 className="h-3.5 w-3.5" />
            Gerar Mundo
          </button>

          <select
            value={activeMap.sheetPreset}
            onChange={(e) => {
              const preset = e.target.value as MapSheetPreset
              mutateActiveMap((t) => ({
                ...t,
                sheetPreset: preset,
                scaleKmPer100Px: SHEET_LABELS[preset].kmPer100,
              }))
            }}
            className="hidden rounded-lg border px-2 py-1 text-[10.5px] outline-none xl:block"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            {Object.entries(SHEET_LABELS).map(([id, meta]) => (
              <option key={id} value={id}>
                {meta.label}
              </option>
            ))}
          </select>

          <select
            value={activeMap.themeBg}
            onChange={(e) =>
              mutateActiveMap((t) => ({ ...t, themeBg: e.target.value as MapThemeBg }))
            }
            className="rounded-lg border px-2 py-1 text-[10.5px] outline-none"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            {Object.entries(THEME_BG).map(([id, meta]) => (
              <option key={id} value={id}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div
            className="flex items-center gap-0.5 rounded-lg border p-0.5 text-[10px]"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--surface-input)',
            }}
          >
            {(
              [
                ['none', 'Sem'],
                ['square', 'Quad'],
                ['hex', 'Hex'],
                ['dots', 'Pontos'],
              ] as const
            ).map(([g, label]) => {
              const active = activeMap.gridKind === g
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => mutateActiveMap((t) => ({ ...t, gridKind: g }))}
                  className="rounded px-1.5 py-0.5 font-medium"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-primary)' : 'var(--ink-muted)',
                  }}
                >
                  {label}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setLayersMenuOpen((p) => !p)
              setWorldMenuOpen(false)
              setExportMenuOpen(false)
            }}
            className="flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-medium"
            style={{
              borderColor: layersMenuOpen ? 'var(--accent-primary)' : 'var(--border-subtle)',
              backgroundColor: layersMenuOpen ? 'var(--accent-soft)' : 'transparent',
              color: layersMenuOpen ? 'var(--accent-primary)' : 'var(--ink-primary)',
            }}
          >
            <Layers className="h-3 w-3" />
            Camadas
          </button>
        </div>

        {/* Popover Gerar Mundo */}
        {worldMenuOpen ? (
          <div
            className="glass-card absolute top-full left-48 mt-1.5 w-[340px] space-y-3 rounded-2xl border p-3.5 shadow-2xl"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--surface-panel, #0d181a)',
            }}
          >
            <div className="flex items-center justify-between">
              <span
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--accent-primary)' }}
              >
                Gerador Procedural de Mundos
              </span>
              <button
                type="button"
                onClick={() => setWorldMenuOpen(false)}
                style={{ color: 'var(--ink-muted)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {WORLD_PRESETS.map((wp) => {
                const active = pendingPreset === wp.id
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => setPendingPreset(wp.id)}
                    className="rounded-xl border p-2 text-left transition-colors"
                    style={{
                      borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-input)',
                    }}
                  >
                    <p
                      className="text-[11px] font-semibold"
                      style={{ color: active ? 'var(--accent-primary)' : 'var(--ink-primary)' }}
                    >
                      {wp.label}
                    </p>
                    <p className="mt-0.5 text-[9.5px] leading-tight" style={{ color: 'var(--ink-muted)' }}>
                      {wp.description}
                    </p>
                  </button>
                )
              })}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-mono-meta" style={{ color: 'var(--ink-muted)' }}>
                Semente #{pendingSeed}
              </span>
              <button
                type="button"
                onClick={() => setPendingSeed(Math.floor(Math.random() * 9000) + 100)}
                className="flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
              >
                <RefreshCw className="h-3 w-3" />
                Nova semente
              </button>
            </div>
            <label
              className="flex items-center gap-2 text-[10.5px]"
              style={{ color: 'var(--ink-primary)' }}
            >
              <input
                type="checkbox"
                checked={genStarterFeatures}
                onChange={(e) => setGenStarterFeatures(e.target.checked)}
              />
              Gerar montanhas, florestas, rios e cidades iniciais
            </label>
            <button
              type="button"
              onClick={handleApplyWorld}
              className="w-full rounded-lg py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--ink-on-accent)',
              }}
            >
              Aplicar mundo
            </button>
          </div>
        ) : null}

        {/* Popover Camadas */}
        {layersMenuOpen ? (
          <div
            className="glass-card absolute top-full right-3 mt-1.5 w-[276px] space-y-2.5 rounded-2xl border p-3.5 shadow-2xl"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--surface-panel, #0d181a)',
            }}
          >
            <div className="flex items-center justify-between">
              <span
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--accent-primary)' }}
              >
                Camadas & Cartucho
              </span>
              <button
                type="button"
                onClick={() => setLayersMenuOpen(false)}
                style={{ color: 'var(--ink-muted)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-1">
              {LAYER_LABELS.map((item) => {
                const visible = layers[item.key]
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      mutateActiveMap(
                        (t) => ({
                          ...t,
                          layers: { ...DEFAULT_MAP_LAYERS, ...(t.layers ?? {}), [item.key]: !visible },
                        }),
                        false,
                      )
                    }
                    className="flex w-full items-center justify-between rounded-lg border px-2.5 py-1 text-[10.5px]"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: visible ? 'var(--surface-input)' : 'transparent',
                      color: visible ? 'var(--ink-primary)' : 'var(--ink-muted)',
                    }}
                  >
                    <span>{item.label}</span>
                    {visible ? (
                      <Eye className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                  </button>
                )
              })}
            </div>
            <div
              className="space-y-1.5 border-t pt-2 text-[10.5px]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <label className="flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
                <input
                  type="checkbox"
                  checked={activeMap.showCartouche !== false}
                  onChange={(e) =>
                    mutateActiveMap((t) => ({ ...t, showCartouche: e.target.checked }), false)
                  }
                />
                Exibir cartucho de título
              </label>
              <input
                type="text"
                value={activeMap.cartoucheSubtitle ?? ''}
                onChange={(e) =>
                  mutateActiveMap((t) => ({ ...t, cartoucheSubtitle: e.target.value }), false)
                }
                placeholder="Subtítulo do cartucho..."
                className="w-full rounded border px-2 py-1 text-[10.5px] outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
            </div>
            <div
              className="space-y-1.5 border-t pt-2 text-[10.5px]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--ink-muted)' }}>Imagem guia (rascunho)</span>
                <button
                  type="button"
                  onClick={() => underlayInputRef.current?.click()}
                  className="flex items-center gap-1 rounded border px-2 py-0.5 text-[10px]"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--accent-primary)' }}
                >
                  <ImagePlus className="h-3 w-3" />
                  Subir
                </button>
              </div>
              {activeMap.underlayDataUrl ? (
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0.05}
                    max={0.9}
                    step={0.05}
                    value={activeMap.underlayOpacity ?? 0.35}
                    onChange={(e) =>
                      mutateActiveMap(
                        (t) => ({ ...t, underlayOpacity: Number(e.target.value) }),
                        false,
                      )
                    }
                    className="flex-1 accent-[var(--accent-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      mutateActiveMap((t) => ({ ...t, underlayDataUrl: undefined }), false)
                    }
                    style={{ color: 'var(--badge-danger)' }}
                    title="Remover imagem guia"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </header>

      {/* Linha 2: Ferramentas Profissionais + Zoom + Exportar */}
      <div className="glass-card relative z-20 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1 text-[10.5px]">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setTool({ type: 'select' })}
            className="flex items-center gap-1 rounded-lg border px-2 py-1"
            style={{
              borderColor: tool.type === 'select' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              backgroundColor: tool.type === 'select' ? 'var(--accent-soft)' : 'transparent',
              color: tool.type === 'select' ? 'var(--accent-primary)' : 'var(--ink-primary)',
            }}
          >
            <MousePointer2 className="h-3 w-3" />
            Seta
          </button>
          <button
            type="button"
            onClick={() => setTool({ type: 'pan' })}
            className="flex items-center gap-1 rounded-lg border px-2 py-1"
            style={{
              borderColor: tool.type === 'pan' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              backgroundColor: tool.type === 'pan' ? 'var(--accent-soft)' : 'transparent',
              color: tool.type === 'pan' ? 'var(--accent-primary)' : 'var(--ink-primary)',
            }}
          >
            <Hand className="h-3 w-3" />
            Mover
          </button>
          <button
            type="button"
            onClick={() => setTool({ type: 'sculpt', mode: 'raise' })}
            className="flex items-center gap-1 rounded-lg border px-2 py-1"
            style={{
              borderColor: tool.type === 'sculpt' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              backgroundColor: tool.type === 'sculpt' ? 'var(--accent-soft)' : 'transparent',
              color: tool.type === 'sculpt' ? 'var(--accent-primary)' : 'var(--ink-primary)',
            }}
          >
            <Mountain className="h-3 w-3" />
            Esculpir
          </button>
          <button
            type="button"
            onClick={() => {
              setShowBrushesPanel((p) => !p)
              if (tool.type !== 'brush') setTool({ type: 'brush', brush: 'forest' })
            }}
            className="flex items-center gap-1 rounded-lg border px-2 py-1"
            style={{
              borderColor: tool.type === 'brush' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              backgroundColor: tool.type === 'brush' ? 'var(--accent-soft)' : 'transparent',
              color: tool.type === 'brush' ? 'var(--accent-primary)' : 'var(--ink-primary)',
            }}
          >
            <Paintbrush className="h-3 w-3" />
            Pincéis
          </button>
          <button
            type="button"
            onClick={() => setTool({ type: 'path', kind: 'river' })}
            className="flex items-center gap-1 rounded-lg border px-2 py-1"
            style={{
              borderColor: tool.type === 'path' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              backgroundColor: tool.type === 'path' ? 'var(--accent-soft)' : 'transparent',
              color: tool.type === 'path' ? 'var(--accent-primary)' : 'var(--ink-primary)',
            }}
          >
            <Route className="h-3 w-3" />
            Caminhos
          </button>
          <button
            type="button"
            onClick={() => setShowStampsPanel((p) => !p)}
            className="flex items-center gap-1 rounded-lg border px-2 py-1"
            style={{
              borderColor: showStampsPanel ? 'var(--accent-primary)' : 'var(--border-subtle)',
              backgroundColor: showStampsPanel ? 'var(--accent-soft)' : 'transparent',
              color: showStampsPanel ? 'var(--accent-primary)' : 'var(--ink-primary)',
            }}
          >
            <Stamp className="h-3 w-3" />
            Carimbos ({stampCount})
          </button>
          <button
            type="button"
            onClick={() => setTool({ type: 'label' })}
            className="flex items-center gap-1 rounded-lg border px-2 py-1"
            style={{
              borderColor: tool.type === 'label' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              backgroundColor: tool.type === 'label' ? 'var(--accent-soft)' : 'transparent',
              color: tool.type === 'label' ? 'var(--accent-primary)' : 'var(--ink-primary)',
            }}
          >
            <Type className="h-3 w-3" />
            Rótulo
          </button>
          <button
            type="button"
            onClick={() => {
              setTool({ type: 'measure' })
              setMeasurePoints([])
            }}
            className="flex items-center gap-1 rounded-lg border px-2 py-1"
            style={{
              borderColor: tool.type === 'measure' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              backgroundColor: tool.type === 'measure' ? 'var(--accent-soft)' : 'transparent',
              color: tool.type === 'measure' ? 'var(--accent-primary)' : 'var(--ink-primary)',
            }}
          >
            <Ruler className="h-3 w-3" />
            Medir
          </button>

          {/* Sub-opções inline da ferramenta ativa */}
          {tool.type === 'sculpt' ? (
            <div className="ml-1.5 flex items-center gap-1 border-l pl-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => setTool({ type: 'sculpt', mode: 'raise' })}
                className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                style={{
                  borderColor: tool.mode === 'raise' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: tool.mode === 'raise' ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                }}
              >
                + Terra
              </button>
              <button
                type="button"
                onClick={() => setTool({ type: 'sculpt', mode: 'lower' })}
                className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                style={{
                  borderColor: tool.mode === 'lower' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: tool.mode === 'lower' ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                }}
              >
                - Mar
              </button>
              <input
                type="range"
                min={28}
                max={120}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-14 accent-[var(--accent-primary)]"
              />
            </div>
          ) : null}

          {tool.type === 'brush' ? (
            <div className="ml-1.5 hidden items-center gap-1.5 border-l pl-2 text-[9.5px] xl:flex" style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}>
              <span>Tam.</span>
              <input
                type="range"
                min={14}
                max={110}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-12 accent-[var(--accent-primary)]"
              />
              <span>Opac.</span>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={brushOpacity}
                onChange={(e) => setBrushOpacity(Number(e.target.value))}
                className="w-12 accent-[var(--accent-primary)]"
              />
              <span>Suave</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={brushSoftness}
                onChange={(e) => setBrushSoftness(Number(e.target.value))}
                className="w-10 accent-[var(--accent-primary)]"
              />
              {hasLandmass ? (
                <label className="flex items-center gap-1" style={{ color: 'var(--ink-primary)' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(activeMap.clipBiomesToLand)}
                    onChange={(e) =>
                      mutateActiveMap((t) => ({ ...t, clipBiomesToLand: e.target.checked }), false)
                    }
                  />
                  Só terra
                </label>
              ) : null}
            </div>
          ) : null}

          {tool.type === 'path' ? (
            <div className="ml-1.5 flex items-center gap-1 border-l pl-2" style={{ borderColor: 'var(--border-subtle)' }}>
              {(Object.entries(PATH_META) as Array<[MapPathKind, (typeof PATH_META)['river']]>).map(
                ([kind, meta]) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => {
                      setTool({ type: 'path', kind })
                      setPathWidth(meta.defaultWidth)
                    }}
                    className="rounded border px-1.5 py-0.5 text-[10px]"
                    style={{
                      borderColor: tool.kind === kind ? 'var(--accent-primary)' : 'var(--border-subtle)',
                      color: tool.kind === kind ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                    }}
                  >
                    {meta.label}
                  </button>
                ),
              )}
              {tool.kind === 'border' ? (
                <input
                  type="color"
                  value={borderColor}
                  onChange={(e) => setBorderColor(e.target.value)}
                  className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent"
                  title="Cor da fronteira"
                />
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-1">
          {savedNotice ? (
            <span className="mr-1 text-[10px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
              Salvo ✓
            </span>
          ) : null}
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyPast.length === 0}
            title="Desfazer"
            className="rounded border p-1 disabled:opacity-35"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
          >
            <Undo2 className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyFuture.length === 0}
            title="Refazer"
            className="rounded border p-1 disabled:opacity-35"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
          >
            <Redo2 className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setUserZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
            title="Diminuir zoom"
            className="rounded border p-1"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
          >
            <Minus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setUserZoom(1)
              setStagePan({ x: 0, y: 0 })
            }}
            title="Ajustar à tela"
            className="font-mono-meta rounded border px-1.5 py-0.5 text-[10px]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
          >
            {Math.round(stageScale * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setUserZoom((z) => Math.min(2.6, Number((z + 0.15).toFixed(2))))}
            title="Aumentar zoom"
            className="rounded border p-1"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
          >
            <Plus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !perspective3d
              setPerspective3d(next)
              persistMaps(maps, activeMapId, next)
            }}
            title="Inclinação 3D"
            className="rounded border p-1"
            style={{
              borderColor: perspective3d ? 'var(--accent-primary)' : 'var(--border-subtle)',
              color: perspective3d ? 'var(--accent-primary)' : 'var(--ink-secondary)',
            }}
          >
            <Box className="h-3 w-3" />
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setExportMenuOpen((p) => !p)
                setWorldMenuOpen(false)
                setLayersMenuOpen(false)
              }}
              className="flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--ink-on-accent)',
              }}
            >
              <Download className="h-3 w-3" />
              Exportar
            </button>
            {exportMenuOpen ? (
              <div
                className="glass-card absolute top-full right-0 z-40 mt-1.5 w-44 space-y-1 rounded-xl border p-1.5 text-[11px] shadow-2xl"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--surface-panel, #0d181a)',
                }}
              >
                <button
                  type="button"
                  onClick={() => handleExportPng(2)}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  PNG HD (2× · 2080px)
                </button>
                <button
                  type="button"
                  onClick={() => handleExportPng(3)}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  PNG Impressão (3× · 3120px)
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Área Principal: Painel Pincéis | Canvas Konva | Painel Carimbos */}
      <div className="flex min-h-0 flex-1 gap-1.5 overflow-hidden">
        {showBrushesPanel ? (
          <aside
            className="glass-card flex w-[152px] shrink-0 flex-col rounded-xl border p-2 text-[10px]"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="mb-2 flex gap-1">
              <button
                type="button"
                onClick={() => setTool({ type: 'eraser' })}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg border py-1 font-medium"
                style={{
                  borderColor: tool.type === 'eraser' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  backgroundColor: tool.type === 'eraser' ? 'var(--accent-soft)' : 'transparent',
                  color: tool.type === 'eraser' ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                }}
              >
                <Eraser className="h-3 w-3" />
                Borracha
              </button>
              <button
                type="button"
                onClick={() => mutateActiveMap((t) => ({ ...t, strokes: [], paths: [] }))}
                className="rounded-lg border px-1.5 py-1"
                title="Limpar biomas e caminhos"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--badge-danger)' }}
              >
                Limpar
              </button>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
              {brushSwatches.map((b) => {
                const active = tool.type === 'brush' && tool.brush === b.id
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setTool({ type: 'brush', brush: b.id })}
                    className="overflow-hidden rounded-lg border text-left transition-transform hover:scale-[1.02]"
                    style={{
                      borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                      boxShadow: active ? '0 0 0 1px var(--accent-primary)' : undefined,
                    }}
                  >
                    <img src={b.swatch} alt={b.label} className="h-11 w-full object-cover" />
                    <span
                      className="block truncate px-1 py-0.5 text-[9px] font-medium"
                      style={{
                        backgroundColor: 'var(--surface-input)',
                        color: active ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                      }}
                    >
                      {b.label}
                    </span>
                  </button>
                )
              })}
            </div>
          </aside>
        ) : null}

        {/* Centro: Canvas Konva Multicamadas */}
        <section
          ref={containerRef}
          className="relative flex min-w-0 flex-1 items-center justify-center overflow-hidden rounded-xl border"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'rgba(8, 13, 15, 0.78)',
          }}
        >
          <div
            className="relative shadow-2xl transition-transform duration-200"
            style={{
              width: CANVAS_W * Math.min(stageScale, baseScale * 1.6),
              height: CANVAS_H * Math.min(stageScale, baseScale * 1.6),
              transform: perspective3d ? 'perspective(1200px) rotateX(22deg)' : undefined,
            }}
          >
            <Stage
              ref={stageRef}
              width={CANVAS_W * Math.min(stageScale, baseScale * 1.6)}
              height={CANVAS_H * Math.min(stageScale, baseScale * 1.6)}
              scaleX={stageScale}
              scaleY={stageScale}
              x={stagePan.x}
              y={stagePan.y}
              draggable={tool.type === 'pan'}
              onDragEnd={(e) => {
                if (e.target === stageRef.current) {
                  setStagePan({ x: e.target.x(), y: e.target.y() })
                }
              }}
              onWheel={handleWheel}
              onMouseDown={handleMouseDown}
              onTouchStart={handleMouseDown}
              onMouseMove={handleMouseMove}
              onTouchMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onTouchEnd={handleMouseUp}
              style={{
                cursor:
                  tool.type === 'pan'
                    ? 'grab'
                    : tool.type === 'brush' ||
                        tool.type === 'eraser' ||
                        tool.type === 'sculpt' ||
                        tool.type === 'path' ||
                        tool.type === 'measure'
                      ? 'crosshair'
                      : tool.type === 'stamp'
                        ? 'copy'
                        : 'default',
              }}
            >
              {/* Camada 1: Pergaminho + linhas de rumo */}
              <Layer ref={backdropLayerRef} listening={false}>
                <Rect x={0} y={0} width={CANVAS_W} height={CANVAS_H} fill={themeMeta.color} />
                <KonvaImage image={backdropCanvas} width={CANVAS_W} height={CANVAS_H} />
              </Layer>

              {/* Camada 2: Imagem guia (rascunho) */}
              <UnderlayLayer
                dataUrl={activeMap.underlayDataUrl}
                opacity={activeMap.underlayOpacity ?? 0.35}
              />

              {/* Camada 3: Continentes & costas procedurais */}
              <Layer ref={landmassLayerRef} listening={false}>
                <KonvaImage image={landmassCanvas} width={CANVAS_W} height={CANVAS_H} />
              </Layer>

              {/* Camada 4: Biomas & pincéis texturizados */}
              <Layer ref={biomeLayerRef} listening={false}>
                <KonvaImage image={biomeCanvas} width={CANVAS_W} height={CANVAS_H} />
              </Layer>

              {/* Camada 5: Caminhos (Rios, Estradas, Rotas, Fronteiras) */}
              {layers.paths ? (
                <Layer>
                  {paths.map((pth) => {
                    const meta = PATH_META[pth.kind]
                    const selected = selectedPathId === pth.id
                    return (
                      <Line
                        key={pth.id}
                        points={pth.points}
                        stroke={selected ? '#4dd8b5' : pth.color || meta.color}
                        strokeWidth={selected ? pth.width + 2 : pth.width}
                        dash={meta.dash}
                        lineCap="round"
                        lineJoin="round"
                        tension={0.45}
                        hitStrokeWidth={16}
                        onClick={(e) => {
                          e.cancelBubble = true
                          setSelectedPathId(pth.id)
                          setSelectedStampId(null)
                          setSelectedLabelId(null)
                        }}
                      />
                    )
                  })}
                </Layer>
              ) : null}

              {/* Camada 6: Grade cartográfica */}
              {layers.grid ? (
                <GridLayer
                  kind={activeMap.gridKind}
                  opacity={activeMap.gridOpacity}
                  strokeColor={themeMeta.inkColor}
                />
              ) : null}

              {/* Camada 7: Carimbos */}
              {layers.stamps ? (
                <Layer>
                  {activeMap.stamps.map((stamp) => (
                    <StampCanvasNode
                      key={stamp.id}
                      stamp={stamp}
                      styleMode={activeMap.styleMode}
                      selected={selectedStampId === stamp.id}
                      draggable={tool.type === 'select'}
                      hasLink={Boolean(stamp.linkedEntryId)}
                      onSelect={() => {
                        setSelectedStampId(stamp.id)
                        setSelectedLabelId(null)
                        setSelectedPathId(null)
                        setLinkPopoverOpen(false)
                        setEditingStampName(false)
                      }}
                      onDragEnd={(x, y) => {
                        mutateActiveMap((tab) => ({
                          ...tab,
                          stamps: tab.stamps.map((s) =>
                            s.id === stamp.id ? { ...s, x: Math.round(x), y: Math.round(y) } : s,
                          ),
                        }))
                      }}
                    />
                  ))}
                </Layer>
              ) : null}

              {/* Camada 8: Rótulos estilizados */}
              {layers.labels ? (
                <Layer>
                  {activeMap.regionLabels.map((lbl) => {
                    const presetKey: MapLabelPreset =
                      lbl.preset ?? (lbl.variant === 'sea' ? 'sea' : 'region')
                    const p = LABEL_PRESETS[presetKey]
                    const selected = selectedLabelId === lbl.id
                    return (
                      <Text
                        key={lbl.id}
                        x={lbl.x}
                        y={lbl.y}
                        text={lbl.text}
                        rotation={lbl.rotation}
                        fontFamily={p.fontFamily}
                        fontSize={lbl.fontSize}
                        fontStyle={p.fontStyle}
                        letterSpacing={lbl.letterSpacing ?? p.spacing}
                        fill={selected ? '#0f766e' : lbl.color || themeMeta.inkColor}
                        shadowColor={
                          activeMap.themeBg === 'noite-estelar'
                            ? 'rgba(0,0,0,0.8)'
                            : 'rgba(255,250,235,0.8)'
                        }
                        shadowBlur={4}
                        draggable={tool.type === 'select'}
                        onClick={(e) => {
                          e.cancelBubble = true
                          setSelectedLabelId(lbl.id)
                          setSelectedStampId(null)
                          setSelectedPathId(null)
                        }}
                        onDragEnd={(e) => {
                          mutateActiveMap((tab) => ({
                            ...tab,
                            regionLabels: tab.regionLabels.map((r) =>
                              r.id === lbl.id
                                ? { ...r, x: Math.round(e.target.x()), y: Math.round(e.target.y()) }
                                : r,
                            ),
                          }))
                        }}
                      />
                    )
                  })}
                </Layer>
              ) : null}

              {/* Camada 9: Moldura ornamental, rosa 8 pontas & cartucho */}
              {layers.frame ? (
                <Layer listening={false}>
                  <MapCartographyFrame
                    width={CANVAS_W}
                    height={CANVAS_H}
                    themeBg={activeMap.themeBg}
                    mapName={activeMap.name}
                    subtitle={activeMap.cartoucheSubtitle}
                    showCartouche={activeMap.showCartouche !== false}
                    scaleKmPer100Px={scaleKmPer100}
                  />
                </Layer>
              ) : null}

              {/* Régua de medição temporária */}
              {tool.type === 'measure' && measurePoints.length > 0 ? (
                <Layer listening={false}>
                  <Line
                    points={measurePoints.flatMap((p) => [p.x, p.y])}
                    stroke="#4dd8b5"
                    strokeWidth={2.5}
                    dash={[6, 4]}
                  />
                  {measurePoints.map((p, i) => (
                    <Circle
                      key={i}
                      x={p.x}
                      y={p.y}
                      radius={5}
                      fill="#4dd8b5"
                      stroke="#0b1719"
                      strokeWidth={1.5}
                    />
                  ))}
                </Layer>
              ) : null}
            </Stage>

            {/* Barra flutuante: Carimbo selecionado */}
            {selectedStamp ? (
              <div
                className="glass-card absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-xl border px-2 py-1 text-[10.5px] shadow-2xl"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                <button
                  type="button"
                  title="Diminuir"
                  onClick={() =>
                    updateSelectedStamp({
                      scale: Math.max(0.35, Number((selectedStamp.scale - 0.15).toFixed(2))),
                    })
                  }
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <Minus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Aumentar"
                  onClick={() =>
                    updateSelectedStamp({
                      scale: Math.min(2.8, Number((selectedStamp.scale + 0.15).toFixed(2))),
                    })
                  }
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <Plus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Rotacionar +15°"
                  onClick={() =>
                    updateSelectedStamp({
                      rotation: ((selectedStamp.rotation ?? 0) + 15) % 360,
                    })
                  }
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <RotateCw className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Espelhar horizontalmente"
                  onClick={() => updateSelectedStamp({ flipX: !selectedStamp.flipX })}
                  className="rounded p-1 hover:bg-white/10"
                  style={{
                    color: selectedStamp.flipX ? 'var(--accent-primary)' : 'var(--ink-primary)',
                  }}
                >
                  <FlipHorizontal2 className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Duplicar carimbo"
                  onClick={duplicateSelectedStamp}
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <Copy className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Renomear rótulo"
                  onClick={() => {
                    setEditingStampName((p) => !p)
                    setLinkPopoverOpen(false)
                  }}
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <Type className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Vincular ficha do Universo"
                  onClick={() => {
                    setLinkPopoverOpen((p) => !p)
                    setEditingStampName(false)
                  }}
                  className="rounded p-1 hover:bg-white/10"
                  style={{
                    color: selectedStamp.linkedEntryId
                      ? 'var(--accent-primary)'
                      : 'var(--ink-primary)',
                  }}
                >
                  <Link2 className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title={selectedStamp.locked ? 'Destravar' : 'Travar posição'}
                  onClick={() => updateSelectedStamp({ locked: !selectedStamp.locked })}
                  className="rounded p-1 hover:bg-white/10"
                  style={{
                    color: selectedStamp.locked ? 'var(--accent-primary)' : 'var(--ink-primary)',
                  }}
                >
                  {selectedStamp.locked ? (
                    <Lock className="h-3 w-3" />
                  ) : (
                    <Unlock className="h-3 w-3" />
                  )}
                </button>
                <button
                  type="button"
                  title="Excluir carimbo"
                  onClick={() => {
                    mutateActiveMap((tab) => ({
                      ...tab,
                      stamps: tab.stamps.filter((s) => s.id !== selectedStamp.id),
                    }))
                    setSelectedStampId(null)
                  }}
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--badge-danger)' }}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : null}

            {/* Input inline para nome do carimbo */}
            {selectedStamp && editingStampName ? (
              <div
                className="glass-card absolute bottom-12 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 shadow-2xl"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                <input
                  type="text"
                  autoFocus
                  value={selectedStamp.label}
                  onChange={(e) => updateSelectedStamp({ label: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === 'Escape') setEditingStampName(false)
                  }}
                  placeholder="Nome no mapa..."
                  className="w-44 rounded border px-2 py-1 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setEditingStampName(false)}
                  className="text-xs font-semibold"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  OK
                </button>
              </div>
            ) : null}

            {/* Barra flutuante: Rótulo selecionado */}
            {selectedLabel ? (
              <div
                className="glass-card absolute bottom-3 left-1/2 z-30 flex flex-wrap -translate-x-1/2 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[10.5px] shadow-2xl"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                <input
                  type="text"
                  value={selectedLabel.text}
                  onChange={(e) => updateSelectedLabel({ text: e.target.value })}
                  className="w-36 rounded border px-2 py-0.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
                <select
                  value={selectedLabel.preset ?? 'region'}
                  onChange={(e) => {
                    const pr = e.target.value as MapLabelPreset
                    updateSelectedLabel({
                      preset: pr,
                      variant: pr === 'sea' ? 'sea' : 'region',
                      fontSize: LABEL_PRESETS[pr].fontSize,
                      letterSpacing: LABEL_PRESETS[pr].spacing,
                    })
                  }}
                  className="rounded border px-1.5 py-0.5 text-[10px] outline-none"
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  {Object.entries(LABEL_PRESETS).map(([id, meta]) => (
                    <option key={id} value={id}>
                      {meta.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedLabel({ fontSize: Math.max(10, selectedLabel.fontSize - 2) })
                  }
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <Minus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedLabel({ fontSize: Math.min(48, selectedLabel.fontSize + 2) })
                  }
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <Plus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Girar -15°"
                  onClick={() => updateSelectedLabel({ rotation: selectedLabel.rotation - 15 })}
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Girar +15°"
                  onClick={() => updateSelectedLabel({ rotation: selectedLabel.rotation + 15 })}
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <RotateCw className="h-3 w-3" />
                </button>
                <input
                  type="color"
                  value={selectedLabel.color || themeMeta.inkColor}
                  onChange={(e) => updateSelectedLabel({ color: e.target.value })}
                  className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent"
                />
                <button
                  type="button"
                  title="Excluir rótulo"
                  onClick={() => {
                    mutateActiveMap((tab) => ({
                      ...tab,
                      regionLabels: tab.regionLabels.filter((l) => l.id !== selectedLabel.id),
                    }))
                    setSelectedLabelId(null)
                  }}
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--badge-danger)' }}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ) : null}

            {/* Barra flutuante: Caminho selecionado */}
            {selectedPath ? (
              <div
                className="glass-card absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[10.5px] shadow-2xl"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                <select
                  value={selectedPath.kind}
                  onChange={(e) =>
                    updateSelectedPath({ kind: e.target.value as MapPathKind })
                  }
                  className="rounded border px-1.5 py-0.5 text-[10px] outline-none"
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  {Object.entries(PATH_META).map(([id, meta]) => (
                    <option key={id} value={id}>
                      {meta.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedPath({ width: Math.max(1, selectedPath.width - 1) })
                  }
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="font-mono-meta text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                  {selectedPath.width}px
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedPath({ width: Math.min(18, selectedPath.width + 1) })
                  }
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <Plus className="h-3 w-3" />
                </button>
                <input
                  type="color"
                  value={selectedPath.color || PATH_META[selectedPath.kind].color}
                  onChange={(e) => updateSelectedPath({ color: e.target.value })}
                  className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent"
                />
                <button
                  type="button"
                  title="Excluir caminho"
                  onClick={() => {
                    mutateActiveMap((tab) => ({
                      ...tab,
                      paths: (tab.paths ?? []).filter((p) => p.id !== selectedPath.id),
                    }))
                    setSelectedPathId(null)
                  }}
                  className="rounded p-1 hover:bg-white/10"
                  style={{ color: 'var(--badge-danger)' }}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ) : null}

            {/* Popover vincular ficha do Universo */}
            {selectedStamp && linkPopoverOpen ? (
              <div
                className="glass-card absolute right-3 bottom-12 z-30 max-h-56 w-56 space-y-1 overflow-y-auto rounded-xl border p-2.5 text-xs shadow-2xl"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span
                    className="text-[10px] font-semibold uppercase"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    Vincular ficha
                  </span>
                  <button type="button" onClick={() => setLinkPopoverOpen(false)}>
                    <X className="h-3 w-3" style={{ color: 'var(--ink-muted)' }} />
                  </button>
                </div>
                {selectedStamp.linkedEntryId ? (
                  <button
                    type="button"
                    onClick={() => onOpenUniverseEntry(selectedStamp.linkedEntryId!)}
                    className="flex w-full items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--ink-on-accent)',
                    }}
                  >
                    <ExternalLink className="h-3 w-3" />
                    Abrir ficha vinculada
                  </button>
                ) : null}
                {universeEntries.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      updateSelectedStamp({ linkedEntryId: entry.id, label: entry.name })
                      setLinkPopoverOpen(false)
                    }}
                    className="block w-full truncate rounded border px-2 py-1 text-left text-[11px] hover:opacity-85"
                    style={{
                      borderColor:
                        selectedStamp.linkedEntryId === entry.id
                          ? 'var(--accent-primary)'
                          : 'var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    {entry.name}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Banner de medição de distância & tempo de viagem */}
          {tool.type === 'measure' ? (
            <div
              className="glass-card absolute top-2 left-1/2 z-30 flex -translate-x-1/2 flex-wrap items-center gap-3 rounded-full border px-3.5 py-1 text-[10.5px] shadow-xl"
              style={{ borderColor: 'var(--accent-primary)' }}
            >
              {measureStats ? (
                <>
                  <span className="font-mono-meta font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    {measureStats.km.toFixed(0)} km ({measureStats.leagues.toFixed(0)} léguas)
                  </span>
                  <span style={{ color: 'var(--ink-secondary)' }}>
                    A pé: {measureStats.walkDays.toFixed(1)}d
                  </span>
                  <span style={{ color: 'var(--ink-secondary)' }}>
                    A cavalo: {measureStats.horseDays.toFixed(1)}d
                  </span>
                  <span style={{ color: 'var(--ink-secondary)' }}>
                    Navio: {measureStats.shipDays.toFixed(1)}d
                  </span>
                </>
              ) : (
                <span style={{ color: 'var(--ink-secondary)' }}>
                  Clique em dois ou mais pontos do mapa para medir distância e viagem.
                </span>
              )}
              <button
                type="button"
                onClick={() => setMeasurePoints([])}
                className="text-[10px] font-semibold underline"
                style={{ color: 'var(--accent-primary)' }}
              >
                Limpar régua
              </button>
            </div>
          ) : null}
        </section>

        {/* Direita: 30 Carimbos Categorizados (1× / Spray) */}
        {showStampsPanel ? (
          <aside
            className="glass-card flex w-[198px] shrink-0 flex-col rounded-xl border p-2.5 text-[10px]"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Carimbos ({stampCount})
              </span>
              <button
                type="button"
                onClick={() => setShowStampsPanel(false)}
                style={{ color: 'var(--ink-muted)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="relative mb-2">
              <Search
                className="pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2"
                style={{ color: 'var(--ink-muted)' }}
              />
              <input
                type="search"
                value={stampSearch}
                onChange={(e) => setStampSearch(e.target.value)}
                placeholder="Buscar..."
                className="w-full rounded-lg border py-1 pr-2 pl-7 text-[10.5px] outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
            </div>

            <div
              className="mb-2.5 flex rounded-lg border p-0.5 text-[10px]"
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => setStampMode('single')}
                className="flex-1 rounded py-1 font-semibold"
                style={{
                  backgroundColor:
                    stampMode === 'single' ? 'var(--accent-primary)' : 'transparent',
                  color:
                    stampMode === 'single'
                      ? 'var(--ink-on-accent)'
                      : 'var(--ink-secondary)',
                }}
              >
                1×
              </button>
              <button
                type="button"
                onClick={() => setStampMode('spray')}
                className="flex flex-1 items-center justify-center gap-1 rounded py-1 font-semibold"
                style={{
                  backgroundColor:
                    stampMode === 'spray' ? 'var(--accent-primary)' : 'transparent',
                  color:
                    stampMode === 'spray'
                      ? 'var(--ink-on-accent)'
                      : 'var(--ink-secondary)',
                }}
              >
                <Sparkles className="h-2.5 w-2.5" />
                Spray
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-0.5">
              {groupedStamps.map((group) => (
                <div key={group.id}>
                  <h3
                    className="mb-1.5 text-[9px] font-semibold tracking-[0.14em] uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {group.label}
                  </h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    {group.items.map(([kind, meta]) => {
                      const active = tool.type === 'stamp' && tool.kind === kind
                      return (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => setTool({ type: 'stamp', kind })}
                          title={meta.label}
                          className="flex flex-col items-center justify-center rounded-lg border bg-[#f5edd8] p-1 transition-transform hover:scale-[1.04]"
                          style={{
                            borderColor: active
                              ? 'var(--accent-primary)'
                              : 'rgba(0,0,0,0.12)',
                            boxShadow: active
                              ? '0 0 0 2px var(--accent-primary)'
                              : undefined,
                          }}
                        >
                          <img
                            src={getStampPreviewDataUrl(kind, activeMap.styleMode)}
                            alt={meta.label}
                            className="h-9 w-full object-contain"
                          />
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  )
}
