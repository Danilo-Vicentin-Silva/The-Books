import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  BookCopy,
  BookOpen,
  Box,
  ChevronLeft,
  Eye,
  FileDown,
  FileText,
  ImagePlus,
  Layout,
  Palette,
  Search,
  Sparkles,
  Tablet,
  Trash2,
  X,
} from 'lucide-react'
import { recordExportActivity, saveTypesettingConfig } from '@/db/repositories'
import { CoverStudioCanva } from '@/features/covers/CoverStudioCanva'
import {
  estimatePages16x23,
  extractParagraphsFromHtml,
} from '@/features/editor/editorialMetrics'
import { compressPortraitImage } from '@/features/encyclopedia/universeMeta'
import {
  ORNAMENT_CATALOG,
  ORNAMENT_CATEGORIES,
  getOrnamentById,
  type OrnamentCategory,
} from '@/features/typesetting/ornamentCatalog'
import { exportBookToEpub } from '@/features/typesetting/epubExporter'
import { exportBookToPdf } from '@/features/typesetting/pdfExporter'
import {
  CHAPTER_OPENING_TEMPLATES,
  PAPER_STOCKS,
  TRIM_FORMATS,
  calculateSpineSpec,
  createDefaultTypesettingConfig,
} from '@/features/typesetting/typesettingMeta'
import type {
  Book,
  BookTrimFormat,
  Chapter,
  CoverDesignRecord,
  PaperStockId,
  TypesettingConfig,
  TypesettingSpreadImage,
} from '@/types/studio'

interface TypesettingStudioViewProps {
  book: Book
  chapters: Chapter[]
  storedConfig: TypesettingConfig | undefined
  storedCoverDesign: CoverDesignRecord | undefined
  onOpen3D: () => void
  onOpenFlipReader: () => void
}

type StudioMode = 'hub' | 'book' | 'cover'
type ActiveSelection = { kind: 'front'; id: 'titlepage' | 'credits' } | { kind: 'chapter'; id: string }

const PX_PER_MM = 2.6

function createDefaultSpreadImage(dataUrl: string): TypesettingSpreadImage {
  return {
    dataUrl,
    opacity: 96,
    featherTop: 0,
    featherBottom: 0,
    featherLeft: 0,
    featherRight: 18,
    blurMm: 0,
    fullSpread: false,
    positionMode: 'behind',
    altText: '',
  }
}

function buildFeatherMask(img: TypesettingSpreadImage): string | undefined {
  const grads: string[] = []
  if (img.featherTop > 0) {
    grads.push(`linear-gradient(to bottom, transparent 0%, black ${img.featherTop}%)`)
  }
  if (img.featherBottom > 0) {
    grads.push(`linear-gradient(to top, transparent 0%, black ${img.featherBottom}%)`)
  }
  if (img.featherLeft > 0) {
    grads.push(`linear-gradient(to right, transparent 0%, black ${img.featherLeft}%)`)
  }
  if (img.featherRight > 0) {
    grads.push(`linear-gradient(to left, transparent 0%, black ${img.featherRight}%)`)
  }
  if (grads.length === 0) return undefined
  return grads.join(', ')
}

function getBodyFontFamily(font?: TypesettingConfig['bodyFontFamily']): string {
  if (font === 'cormorant') return "'Cormorant Garamond', Georgia, serif"
  if (font === 'jakarta') return "'Plus Jakarta Sans', system-ui, sans-serif"
  return "'Lora', Georgia, serif"
}

export function TypesettingStudioView({
  book,
  chapters,
  storedConfig,
  storedCoverDesign,
  onOpen3D,
  onOpenFlipReader,
}: TypesettingStudioViewProps) {
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const [studioMode, setStudioMode] = useState<StudioMode>('hub')
  const [config, setConfig] = useState<TypesettingConfig>(
    () => storedConfig ?? createDefaultTypesettingConfig(book),
  )
  const [selection, setSelection] = useState<ActiveSelection>(() =>
    chapters[0]
      ? { kind: 'chapter', id: chapters[0].id }
      : { kind: 'front', id: 'titlepage' },
  )
  const [rightInspector, setRightInspector] = useState<'typography' | 'image'>('typography')
  const [openMenu, setOpenMenu] = useState<'tema' | 'pagina' | 'mostrar' | null>(null)
  const [ornamentOpen, setOrnamentOpen] = useState(false)
  const [ornamentSearch, setOrnamentSearch] = useState('')
  const [ornamentCat, setOrnamentCat] = useState<OrnamentCategory | 'todos'>('todos')
  const [showRulers, setShowRulers] = useState(true)
  const [showGuides, setShowGuides] = useState(true)
  const [zoom, setZoom] = useState(0.62)
  const [exportingPdf, setExportingPdf] = useState(false)
  const [exportingEpub, setExportingEpub] = useState(false)
  const [exportNotice, setExportNotice] = useState<{
    kind: 'ok' | 'error'
    text: string
  } | null>(null)

  const updateConfig = (patch: Partial<TypesettingConfig>) => {
    setConfig((prev) => {
      const next: TypesettingConfig = {
        ...prev,
        ...patch,
        updatedAt: Date.now(),
      }
      void saveTypesettingConfig(next)
      return next
    })
  }

  const chapterStartPages = useMemo(() => {
    let cursor =
      1 +
      (config.includeHalfTitle ? 1 : 0) +
      (config.includeTitlePage ? 1 : 0) +
      (config.includeCreditsPage ? 1 : 0) +
      (config.dedication.trim() ? 1 : 0)
    const map: Record<string, { startPage: number; pages: number }> = {}
    chapters.forEach((ch) => {
      const est = Math.max(
        1,
        Math.ceil(
          estimatePages16x23(
            extractParagraphsFromHtml(ch.contentHtml),
            Math.round(config.fontSizePt * 1.6),
            config.lineHeight + 0.35,
          ),
        ),
      )
      map[ch.id] = { startPage: cursor, pages: est }
      cursor += est
    })
    return { map, totalPages: Math.max(24, cursor - 1) }
  }, [chapters, config])

  const spinePageInput =
    config.manualPageOverride && config.manualPageOverride > 0
      ? config.manualPageOverride
      : chapterStartPages.totalPages

  const trim = TRIM_FORMATS[config.trimFormat]
  const spineSpec = useMemo(
    () => calculateSpineSpec(spinePageInput, config.paperStock, config.trimFormat),
    [spinePageInput, config.paperStock, config.trimFormat],
  )

  const activeChapter = useMemo(() => {
    if (selection.kind === 'chapter') {
      return chapters.find((c) => c.id === selection.id) ?? chapters[0] ?? null
    }
    return null
  }, [selection, chapters])

  const activeSpreadKey =
    selection.kind === 'chapter' && activeChapter
      ? activeChapter.id
      : selection.id
  const activeSpreadImage = config.spreadImages?.[activeSpreadKey] ?? null
  const activeOrnament = getOrnamentById(config.selectedOrnamentId)

  const filteredOrnaments = useMemo(() => {
    const q = ornamentSearch.trim().toLowerCase()
    return ORNAMENT_CATALOG.filter((item) => {
      if (ornamentCat !== 'todos' && item.category !== ornamentCat) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [ornamentSearch, ornamentCat])

  const updateSpreadImage = (patch: Partial<TypesettingSpreadImage>) => {
    if (!activeSpreadImage) return
    const nextImages = {
      ...(config.spreadImages ?? {}),
      [activeSpreadKey]: { ...activeSpreadImage, ...patch },
    }
    updateConfig({ spreadImages: nextImages })
  }

  const handleUploadSpreadImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const dataUrl = await compressPortraitImage(file)
    const nextImages = {
      ...(config.spreadImages ?? {}),
      [activeSpreadKey]: createDefaultSpreadImage(dataUrl),
    }
    updateConfig({ spreadImages: nextImages })
    setRightInspector('image')
  }

  const handleRemoveSpreadImage = () => {
    if (!config.spreadImages?.[activeSpreadKey]) return
    const nextImages = { ...config.spreadImages }
    delete nextImages[activeSpreadKey]
    updateConfig({ spreadImages: nextImages })
    setRightInspector('typography')
  }

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleExportPdf = async () => {
    setExportingPdf(true)
    setExportNotice(null)
    try {
      const result = await exportBookToPdf(book, chapters, config)
      const pdfBytes = new Uint8Array(result.bytes)
      const blob = new Blob([pdfBytes], { type: 'application/pdf' })
      triggerDownload(blob, result.filename)
      await recordExportActivity(
        book.id,
        'PDF',
        result.filename,
        `${result.pageCount} páginas · ${trim.label}`,
      )
      setExportNotice({
        kind: 'ok',
        text: `PDF gerado: ${result.filename} (${result.pageCount} pág., ${Math.round(result.bytes.length / 1024)} KB).`,
      })
    } catch (err) {
      setExportNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erro ao exportar PDF.',
      })
    } finally {
      setExportingPdf(false)
    }
  }

  const handleExportEpub = async () => {
    setExportingEpub(true)
    setExportNotice(null)
    try {
      const result = await exportBookToEpub(
        book,
        chapters,
        config,
        book.cover.customImageDataUrl,
      )
      triggerDownload(result.blob, result.filename)
      await recordExportActivity(
        book.id,
        'EPUB',
        result.filename,
        `${result.chapterCount} cap. · ${Math.round(result.bytesLength / 1024)} KB`,
      )
      setExportNotice({
        kind: 'ok',
        text: `EPUB gerado: ${result.filename} (${result.chapterCount} cap., ${Math.round(result.bytesLength / 1024)} KB).`,
      })
    } catch (err) {
      setExportNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erro ao exportar EPUB.',
      })
    } finally {
      setExportingEpub(false)
    }
  }

  /* =========================================================
     1. HUB: DIAGRAMAR LIVRO vs DIAGRAMAR CAPA
  ========================================================= */
  if (studioMode === 'hub') {
    return (
      <div className="flex min-h-[calc(100vh-5rem)] flex-col items-center justify-center px-4 py-10">
        <div className="flex flex-col items-center text-center">
          <div
            className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
              boxShadow:
                '0 0 32px color-mix(in srgb, var(--accent-primary) 28%, transparent)',
            }}
          >
            <Sparkles className="h-6 w-6" />
          </div>
          <h1
            className="font-display text-4xl font-semibold tracking-[0.14em] uppercase"
            style={{ color: 'var(--ink-primary)' }}
          >
            Diagramação
          </h1>
          <p className="mt-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
            O que você quer montar agora?
          </p>
        </div>

        <div className="mt-8 grid w-full max-w-3xl gap-5 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setStudioMode('book')}
            className="glass-card group flex flex-col items-center rounded-3xl border px-8 py-10 text-center transition-all hover:-translate-y-0.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span
              className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border transition-colors"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              <BookOpen className="h-7 w-7" />
            </span>
            <h2
              className="font-display text-xl font-semibold tracking-[0.08em] uppercase"
              style={{ color: 'var(--ink-primary)' }}
            >
              Diagramar Livro
            </h2>
            <p
              className="mt-2.5 max-w-xs text-xs leading-relaxed"
              style={{ color: 'var(--ink-secondary)' }}
            >
              O miolo do livro: capítulos, páginas, tipografia, ornamentos SVG e
              exportação de PDF de impressão e e-book.
            </p>
            <span
              className="mt-5 text-[11px] font-semibold tracking-wider uppercase opacity-80 group-hover:opacity-100"
              style={{ color: 'var(--accent-primary)' }}
            >
              Abrir →
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStudioMode('cover')}
            className="glass-card group flex flex-col items-center rounded-3xl border px-8 py-10 text-center transition-all hover:-translate-y-0.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span
              className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border transition-colors"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              <Layout className="h-7 w-7" />
            </span>
            <h2
              className="font-display text-xl font-semibold tracking-[0.08em] uppercase"
              style={{ color: 'var(--ink-primary)' }}
            >
              Diagramar Capa
            </h2>
            <p
              className="mt-2.5 max-w-xs text-xs leading-relaxed"
              style={{ color: 'var(--ink-secondary)' }}
            >
              A capa aberta — contracapa, lombada e capa — na medida da gráfica: a
              lombada sai do seu miolo, com sangria e marcas de corte.
            </p>
            <span
              className="mt-5 text-[11px] font-semibold tracking-wider uppercase opacity-80 group-hover:opacity-100"
              style={{ color: 'var(--accent-primary)' }}
            >
              Abrir →
            </span>
          </button>
        </div>

        <div
          className="glass-card mt-8 flex flex-wrap items-center justify-center gap-4 rounded-full border px-5 py-2 text-[11px]"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
        >
          <span className="font-mono-meta">
            {trim.widthMm}×{trim.heightMm}mm · lombada {spineSpec.spineMm}mm (
            {spineSpec.pagesUsed} págs) · {PAPER_STOCKS[config.paperStock].label}
          </span>
          <button
            type="button"
            onClick={onOpenFlipReader}
            className="flex items-center gap-1 font-semibold hover:underline"
            style={{ color: 'var(--ink-primary)' }}
          >
            <BookCopy className="h-3.5 w-3.5" />
            Folhear
          </button>
          <button
            type="button"
            onClick={onOpen3D}
            className="flex items-center gap-1 font-semibold hover:underline"
            style={{ color: 'var(--accent-primary)' }}
          >
            <Box className="h-3.5 w-3.5" />
            Livro 3D
          </button>
        </div>
      </div>
    )
  }

  /* =========================================================
     2. MODO CAPA (Canva Cover Studio)
  ========================================================= */
  if (studioMode === 'cover') {
    return (
      <div className="space-y-4">
        <div className="glass-card flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStudioMode('hub')}
              className="flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Modos
            </button>
            <span
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--accent-primary)' }}
            >
              <Palette className="mr-1 inline h-3.5 w-3.5" />
              Estúdio de Capa
            </span>
          </div>
          <span className="font-mono-meta text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
            {trim.widthMm}×{trim.heightMm}mm · lombada {spineSpec.spineMm}mm · sangria{' '}
            {spineSpec.bleedMm}mm
          </span>
        </div>

        <CoverStudioCanva
          book={book}
          design={storedCoverDesign}
          trimWidthMm={trim.widthMm}
          trimHeightMm={trim.heightMm}
          spineWidthMm={spineSpec.spineMm}
          openCoverWidthMm={spineSpec.openCoverWidthMm}
          openCoverHeightMm={spineSpec.openCoverHeightMm}
          onOpen3D={onOpen3D}
        />
      </div>
    )
  }

  /* =========================================================
     3. MODO LIVRO: Editor WYSIWYG em Spreads Duplos + Réguas mm
  ========================================================= */
  const pageW = Math.round(trim.widthMm * PX_PER_MM * zoom)
  const pageH = Math.round(trim.heightMm * PX_PER_MM * zoom)
  const marginInnerPx = Math.round(config.innerMarginMm * PX_PER_MM * zoom)
  const marginOuterPx = Math.round(config.outerMarginMm * PX_PER_MM * zoom)
  const marginTopPx = Math.round(config.topMarginMm * PX_PER_MM * zoom)
  const marginBottomPx = Math.round(config.bottomMarginMm * PX_PER_MM * zoom)
  const textAreaW = Math.max(
    40,
    trim.widthMm - config.innerMarginMm - config.outerMarginMm,
  )
  const textAreaH = Math.max(
    60,
    trim.heightMm - config.topMarginMm - config.bottomMarginMm,
  )

  const chapterParagraphs = activeChapter
    ? extractParagraphsFromHtml(activeChapter.contentHtml)
    : []
  const chapterIndex = activeChapter
    ? chapters.findIndex((c) => c.id === activeChapter.id)
    : -1
  const rightPageNumber = activeChapter
    ? chapterStartPages.map[activeChapter.id]?.startPage ?? 1
    : selection.id === 'credits'
      ? 2
      : 1
  const leftPageNumber = Math.max(1, rightPageNumber - 1)

  const hTicks: number[] = []
  for (let mm = -Math.floor(trim.widthMm); mm <= Math.floor(trim.widthMm); mm += 20) {
    hTicks.push(mm)
  }
  const vTicks: number[] = []
  for (let mm = 0; mm <= Math.floor(trim.heightMm); mm += 20) {
    vTicks.push(mm)
  }

  const featherMask = activeSpreadImage ? buildFeatherMask(activeSpreadImage) : undefined
  const bodyFontCss = getBodyFontFamily(config.bodyFontFamily)
  const fieldStyle = {
    backgroundColor: 'var(--surface-input)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--ink-primary)',
  }

  return (
    <div className="relative flex h-[calc(100vh-3.5rem)] flex-col gap-2 overflow-hidden">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleUploadSpreadImage(e)}
        className="hidden"
      />

      {/* Barra Superior DOCUMENTO */}
      <header className="glass-card relative z-30 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="mr-1 hidden text-[9.5px] font-semibold tracking-[0.16em] uppercase xl:inline"
            style={{ color: 'var(--ink-muted)' }}
          >
            Documento
          </span>
          <button
            type="button"
            onClick={() => setStudioMode('hub')}
            className="flex items-center gap-1 rounded-lg border px-2 py-1 font-medium"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
          >
            <ChevronLeft className="h-3 w-3" />
            Modos
          </button>

          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'tema' ? null : 'tema'))}
            className="rounded-lg border px-2 py-1"
            style={{
              borderColor: openMenu === 'tema' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              color: openMenu === 'tema' ? 'var(--accent-primary)' : 'var(--ink-secondary)',
            }}
          >
            Tema ▾
          </button>
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'pagina' ? null : 'pagina'))}
            className="rounded-lg border px-2 py-1"
            style={{
              borderColor: openMenu === 'pagina' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              color: openMenu === 'pagina' ? 'var(--accent-primary)' : 'var(--ink-secondary)',
            }}
          >
            Página ▾
          </button>
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'mostrar' ? null : 'mostrar'))}
            className="rounded-lg border px-2 py-1"
            style={{
              borderColor: openMenu === 'mostrar' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              color: openMenu === 'mostrar' ? 'var(--accent-primary)' : 'var(--ink-secondary)',
            }}
          >
            <Eye className="mr-1 inline h-3 w-3" />
            Mostrar ▾
          </button>

          <span className="mx-0.5 h-4 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

          <button
            type="button"
            onClick={() => setOrnamentOpen((p) => !p)}
            className="flex items-center gap-1 rounded-lg border px-2 py-1 font-medium"
            style={{
              borderColor: ornamentOpen ? 'var(--accent-primary)' : 'var(--border-subtle)',
              color: ornamentOpen ? 'var(--accent-primary)' : 'var(--ink-primary)',
            }}
          >
            <Sparkles className="h-3 w-3" />
            Ornamentos
          </button>
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="flex items-center gap-1 rounded-lg border px-2 py-1 font-medium"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
          >
            <ImagePlus className="h-3 w-3" />
            Imagem
          </button>

          <span className="mx-0.5 hidden h-4 w-px md:inline-block" style={{ backgroundColor: 'var(--border-subtle)' }} />

          <div className="hidden items-center gap-1.5 md:flex">
            <span style={{ color: 'var(--ink-muted)' }}>Zoom</span>
            <input
              type="range"
              min={0.55}
              max={1.25}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-16 accent-[var(--accent-primary)]"
            />
            <button
              type="button"
              onClick={() => setZoom(0.62)}
              className="rounded border px-1.5 py-0.5 text-[10px]"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
            >
              Ajustar
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="font-mono-meta hidden text-[10px] 2xl:inline"
            style={{ color: 'var(--ink-muted)' }}
          >
            {trim.widthMm}×{trim.heightMm}mm · lombada {spineSpec.spineMm}mm (
            {spineSpec.pagesUsed} págs) · sangria {spineSpec.bleedMm}mm
          </span>
          <button
            type="button"
            onClick={() => void handleExportEpub()}
            disabled={exportingEpub}
            className="flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold disabled:opacity-60"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
          >
            <Tablet className="h-3 w-3" />
            {exportingEpub ? 'Gerando...' : 'EPUB'}
          </button>
          <button
            type="button"
            onClick={() => void handleExportPdf()}
            disabled={exportingPdf}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold disabled:opacity-60"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--ink-on-accent)',
            }}
          >
            <FileDown className="h-3 w-3" />
            {exportingPdf ? 'Gerando...' : 'Gerar PDF'}
          </button>
        </div>

        {/* Menus suspensos */}
        {openMenu === 'tema' ? (
          <div
            className="glass-card absolute top-full left-16 mt-1.5 w-72 space-y-3 rounded-xl border p-3.5 shadow-2xl"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
                Tema & Papel
              </span>
              <button type="button" onClick={() => setOpenMenu(null)} style={{ color: 'var(--ink-muted)' }}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="block text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                Estilo de abertura
              </label>
              <select
                value={config.chapterOpening}
                onChange={(e) =>
                  updateConfig({
                    chapterOpening: e.target.value as TypesettingConfig['chapterOpening'],
                  })
                }
                className="w-full rounded-lg border px-2 py-1.5 text-xs outline-none"
                style={fieldStyle}
              >
                {CHAPTER_OPENING_TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                Papel (cálculo de lombada)
              </label>
              <select
                value={config.paperStock}
                onChange={(e) =>
                  updateConfig({ paperStock: e.target.value as PaperStockId })
                }
                className="w-full rounded-lg border px-2 py-1.5 text-xs outline-none"
                style={fieldStyle}
              >
                {Object.entries(PAPER_STOCKS).map(([id, st]) => (
                  <option key={id} value={id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs" style={{ color: 'var(--ink-primary)' }}>
              <input
                type="checkbox"
                checked={config.useDropCap}
                onChange={(e) => updateConfig({ useDropCap: e.target.checked })}
              />
              Usar letra capitular no 1º parágrafo
            </label>
          </div>
        ) : null}

        {openMenu === 'pagina' ? (
          <div
            className="glass-card absolute top-full left-28 mt-1.5 max-h-[75vh] w-80 space-y-2.5 overflow-y-auto rounded-xl border p-3.5 shadow-2xl"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
                Página, Margens & Créditos
              </span>
              <button type="button" onClick={() => setOpenMenu(null)} style={{ color: 'var(--ink-muted)' }}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <select
              value={config.trimFormat}
              onChange={(e) =>
                updateConfig({ trimFormat: e.target.value as BookTrimFormat })
              }
              className="w-full rounded-lg border px-2 py-1.5 text-xs outline-none"
              style={fieldStyle}
            >
              {Object.entries(TRIM_FORMATS).map(([id, t]) => (
                <option key={id} value={id}>
                  {t.label} — {t.note}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2 text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              <label>
                Interna (mm)
                <input
                  type="number"
                  min={10}
                  max={35}
                  value={config.innerMarginMm}
                  onChange={(e) => updateConfig({ innerMarginMm: Number(e.target.value) || 20 })}
                  className="mt-0.5 w-full rounded border px-2 py-1 text-xs outline-none"
                  style={fieldStyle}
                />
              </label>
              <label>
                Externa (mm)
                <input
                  type="number"
                  min={10}
                  max={35}
                  value={config.outerMarginMm}
                  onChange={(e) => updateConfig({ outerMarginMm: Number(e.target.value) || 16 })}
                  className="mt-0.5 w-full rounded border px-2 py-1 text-xs outline-none"
                  style={fieldStyle}
                />
              </label>
              <label>
                Superior (mm)
                <input
                  type="number"
                  min={10}
                  max={35}
                  value={config.topMarginMm}
                  onChange={(e) => updateConfig({ topMarginMm: Number(e.target.value) || 20 })}
                  className="mt-0.5 w-full rounded border px-2 py-1 text-xs outline-none"
                  style={fieldStyle}
                />
              </label>
              <label>
                Inferior (mm)
                <input
                  type="number"
                  min={10}
                  max={35}
                  value={config.bottomMarginMm}
                  onChange={(e) => updateConfig({ bottomMarginMm: Number(e.target.value) || 20 })}
                  className="mt-0.5 w-full rounded border px-2 py-1 text-xs outline-none"
                  style={fieldStyle}
                />
              </label>
            </div>
            <div className="space-y-1.5 border-t pt-2 text-[10.5px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.includeTitlePage}
                  onChange={(e) => updateConfig({ includeTitlePage: e.target.checked })}
                />
                Folha de rosto
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.includeCreditsPage}
                  onChange={(e) => updateConfig({ includeCreditsPage: e.target.checked })}
                />
                Página de créditos
              </label>
              <input
                type="text"
                value={config.publisherName}
                onChange={(e) => updateConfig({ publisherName: e.target.value })}
                placeholder="Editora / selo"
                className="w-full rounded border px-2 py-1 text-xs outline-none"
                style={fieldStyle}
              />
              <input
                type="text"
                value={config.isbn}
                onChange={(e) => updateConfig({ isbn: e.target.value })}
                placeholder="ISBN (opcional)"
                className="w-full rounded border px-2 py-1 text-xs outline-none"
                style={fieldStyle}
              />
            </div>
          </div>
        ) : null}

        {openMenu === 'mostrar' ? (
          <div
            className="glass-card absolute top-full left-44 mt-1.5 w-56 space-y-2 rounded-xl border p-3 text-xs shadow-2xl"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
          >
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={showRulers}
                onChange={(e) => setShowRulers(e.target.checked)}
              />
              Réguas em milímetros
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={showGuides}
                onChange={(e) => setShowGuides(e.target.checked)}
              />
              Guias de margem
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.showRunningHeader}
                onChange={(e) => updateConfig({ showRunningHeader: e.target.checked })}
              />
              Cabeçalho corrente
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.showPageNumbers}
                onChange={(e) => updateConfig({ showPageNumbers: e.target.checked })}
              />
              Numeração de páginas
            </label>
          </div>
        ) : null}
      </header>

      {exportNotice ? (
        <div
          className="flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs"
          style={{
            borderColor:
              exportNotice.kind === 'ok' ? 'var(--badge-success)' : 'var(--badge-danger)',
            color:
              exportNotice.kind === 'ok' ? 'var(--badge-success)' : 'var(--badge-danger)',
            backgroundColor: 'var(--surface-input)',
          }}
        >
          <span>{exportNotice.text}</span>
          <button type="button" onClick={() => setExportNotice(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* Corpo 3 colunas: Capítulos | Canvas Spread Duplo | Inspetor */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-[204px_minmax(0,1fr)_264px]">
        {/* Esquerda: CAPÍTULOS */}
        <aside
          className="glass-card hidden min-h-0 flex-col rounded-xl border p-2.5 lg:flex"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="mb-2 border-b pb-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <h2
              className="text-[10px] font-semibold tracking-[0.16em] uppercase"
              style={{ color: 'var(--accent-primary)' }}
            >
              Capítulos
            </h2>
            <p className="font-mono-meta mt-0.5 text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              {chapters.length} caps · {chapterStartPages.totalPages} págs
            </p>
          </div>

          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
            <button
              type="button"
              onClick={() => setSelection({ kind: 'front', id: 'titlepage' })}
              className="flex w-full items-center justify-between rounded-lg border px-2 py-1.5 text-left text-[11px]"
              style={{
                borderColor:
                  selection.kind === 'front' && selection.id === 'titlepage'
                    ? 'var(--accent-primary)'
                    : 'transparent',
                backgroundColor:
                  selection.kind === 'front' && selection.id === 'titlepage'
                    ? 'var(--accent-soft)'
                    : 'transparent',
                color: 'var(--ink-secondary)',
              }}
            >
              <span className="flex items-center gap-1.5 truncate">
                <FileText className="h-3 w-3 shrink-0" />
                Folha de Rosto
              </span>
              <span className="font-mono-meta text-[9.5px]" style={{ color: 'var(--ink-muted)' }}>
                p. 1
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSelection({ kind: 'front', id: 'credits' })}
              className="flex w-full items-center justify-between rounded-lg border px-2 py-1.5 text-left text-[11px]"
              style={{
                borderColor:
                  selection.kind === 'front' && selection.id === 'credits'
                    ? 'var(--accent-primary)'
                    : 'transparent',
                backgroundColor:
                  selection.kind === 'front' && selection.id === 'credits'
                    ? 'var(--accent-soft)'
                    : 'transparent',
                color: 'var(--ink-secondary)',
              }}
            >
              <span className="truncate">Créditos</span>
              <span className="font-mono-meta text-[9.5px]" style={{ color: 'var(--ink-muted)' }}>
                p. 2
              </span>
            </button>

            <div className="my-1.5 h-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

            {chapters.map((ch) => {
              const active = selection.kind === 'chapter' && selection.id === ch.id
              const hasImg = Boolean(config.spreadImages?.[ch.id])
              const startP = chapterStartPages.map[ch.id]?.startPage ?? 1
              return (
                <div
                  key={ch.id}
                  className="rounded-lg border p-2 transition-colors"
                  style={{
                    borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-input)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setSelection({ kind: 'chapter', id: ch.id })}
                    className="flex w-full items-start justify-between gap-1 text-left"
                  >
                    <span
                      className="truncate text-[10.5px] font-semibold uppercase"
                      style={{ color: active ? 'var(--accent-primary)' : 'var(--ink-primary)' }}
                    >
                      {ch.title}
                    </span>
                    <span className="font-mono-meta shrink-0 text-[9.5px]" style={{ color: 'var(--ink-muted)' }}>
                      p. {startP}
                    </span>
                  </button>
                  <div className="mt-1.5 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelection({ kind: 'chapter', id: ch.id })
                        if (hasImg) {
                          setRightInspector('image')
                        } else {
                          window.setTimeout(() => imageInputRef.current?.click(), 0)
                        }
                      }}
                      className="rounded border px-1.5 py-0.5 text-[9px]"
                      style={{
                        borderColor: hasImg ? 'var(--accent-primary)' : 'var(--border-subtle)',
                        color: hasImg ? 'var(--accent-primary)' : 'var(--ink-muted)',
                      }}
                    >
                      {hasImg ? 'Imagem ✓' : '+ Imagem'}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </aside>

        {/* Centro: Canvas Spread Duplo com Réguas em Milímetros */}
        <section
          className="relative flex min-h-0 flex-col overflow-auto rounded-xl border p-4"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'rgba(8, 13, 15, 0.72)',
          }}
        >
          <div className="m-auto flex flex-col items-start">
            {/* Régua Horizontal mm */}
            {showRulers ? (
              <div
                className="font-mono-meta ml-7 flex h-5 items-end overflow-hidden border-b text-[8.5px]"
                style={{
                  width: pageW * 2,
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-muted)',
                }}
              >
                <div className="relative h-full w-full">
                  {hTicks.map((mm) => {
                    const leftPx = (trim.widthMm + mm) * PX_PER_MM * zoom
                    return (
                      <div
                        key={mm}
                        className="absolute bottom-0 flex flex-col items-center"
                        style={{ left: leftPx, transform: 'translateX(-50%)' }}
                      >
                        <span>{mm}</span>
                        <span
                          className="h-1.5 w-px"
                          style={{ backgroundColor: 'var(--border-strong)' }}
                        />
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : null}

            <div className="flex">
              {/* Régua Vertical mm */}
              {showRulers ? (
                <div
                  className="font-mono-meta relative mr-1 w-6 border-r text-[8.5px]"
                  style={{
                    height: pageH,
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-muted)',
                  }}
                >
                  {vTicks.map((mm) => (
                    <div
                      key={mm}
                      className="absolute right-0 flex items-center gap-0.5 pr-0.5"
                      style={{
                        top: mm * PX_PER_MM * zoom,
                        transform: 'translateY(-50%)',
                      }}
                    >
                      <span>{mm}</span>
                      <span
                        className="h-px w-1"
                        style={{ backgroundColor: 'var(--border-strong)' }}
                      />
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Spread Duplo (Página Esquerda + Página Direita) */}
              <div
                className="relative flex overflow-hidden rounded-sm shadow-2xl"
                style={{
                  width: pageW * 2,
                  height: pageH,
                  backgroundColor: '#faf7f0',
                  color: '#221c16',
                }}
              >
                {/* Imagem ocupando duas páginas */}
                {activeSpreadImage?.fullSpread ? (
                  <img
                    src={activeSpreadImage.dataUrl}
                    alt={activeSpreadImage.altText || 'Ilustração página dupla'}
                    onClick={() => setRightInspector('image')}
                    className={`pointer-events-auto absolute inset-0 h-full w-full cursor-pointer object-cover ${
                      activeSpreadImage.positionMode === 'infront' ? 'z-20' : 'z-0'
                    }`}
                    style={{
                      opacity: activeSpreadImage.opacity / 100,
                      filter:
                        activeSpreadImage.blurMm > 0
                          ? `blur(${activeSpreadImage.blurMm * 1.4}px)`
                          : undefined,
                      maskImage: featherMask,
                      WebkitMaskImage: featherMask,
                      maskComposite: 'intersect',
                    }}
                  />
                ) : null}

                {/* Página Esquerda (Verso) */}
                <div
                  className="relative flex-1 overflow-hidden border-r"
                  style={{
                    width: pageW,
                    height: pageH,
                    borderColor: 'rgba(0,0,0,0.12)',
                    boxShadow: 'inset -18px 0 28px -18px rgba(0,0,0,0.22)',
                  }}
                >
                  {activeSpreadImage && !activeSpreadImage.fullSpread ? (
                    <div
                      className="group relative h-full w-full cursor-pointer"
                      onClick={() => setRightInspector('image')}
                    >
                      <img
                        src={activeSpreadImage.dataUrl}
                        alt={activeSpreadImage.altText || 'Ilustração de capítulo'}
                        className="h-full w-full object-cover"
                        style={{
                          opacity: activeSpreadImage.opacity / 100,
                          filter:
                            activeSpreadImage.blurMm > 0
                              ? `blur(${activeSpreadImage.blurMm * 1.4}px)`
                              : undefined,
                          maskImage: featherMask,
                          WebkitMaskImage: featherMask,
                          maskComposite: 'intersect',
                        }}
                      />
                      <div className="absolute top-3 left-1/2 flex -translate-x-1/2 gap-1 rounded-lg bg-black/70 p-1 text-[9.5px] text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            imageInputRef.current?.click()
                          }}
                          className="rounded px-2 py-0.5 hover:bg-white/15"
                        >
                          Trocar
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleRemoveSpreadImage()
                          }}
                          className="rounded px-2 py-0.5 text-red-300 hover:bg-white/15"
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="flex h-full flex-col items-center justify-center p-6 text-center"
                      style={{
                        paddingTop: marginTopPx,
                        paddingBottom: marginBottomPx,
                        paddingLeft: marginOuterPx,
                        paddingRight: marginInnerPx,
                      }}
                    >
                      {showGuides ? (
                        <div
                          className="pointer-events-none absolute border border-dashed"
                          style={{
                            top: marginTopPx,
                            bottom: marginBottomPx,
                            left: marginOuterPx,
                            right: marginInnerPx,
                            borderColor: 'rgba(80, 140, 210, 0.45)',
                          }}
                        />
                      ) : null}
                      {config.showRunningHeader && selection.kind === 'chapter' ? (
                        <span
                          className="absolute top-4 text-[8px] tracking-[0.2em] uppercase opacity-55"
                          style={{ fontFamily: bodyFontCss }}
                        >
                          {book.title}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        className="rounded-xl border border-dashed border-black/20 px-4 py-3 text-[10px] text-black/45 transition-colors hover:border-black/40 hover:text-black/70"
                      >
                        <ImagePlus className="mx-auto mb-1 h-4 w-4" />
                        Inserir arte de abertura
                      </button>
                      {config.showPageNumbers && selection.kind === 'chapter' ? (
                        <span
                          className="font-mono-meta absolute bottom-3 text-[9px] opacity-55"
                          style={{ left: marginOuterPx }}
                        >
                          {leftPageNumber}
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Página Direita (Frente — Abertura / Conteúdo) */}
                <div
                  className="relative flex-1 overflow-hidden"
                  style={{
                    width: pageW,
                    height: pageH,
                    boxShadow: 'inset 18px 0 28px -18px rgba(0,0,0,0.16)',
                  }}
                >
                  {showGuides ? (
                    <div
                      className="pointer-events-none absolute border border-dashed"
                      style={{
                        top: marginTopPx,
                        bottom: marginBottomPx,
                        left: marginInnerPx,
                        right: marginOuterPx,
                        borderColor: 'rgba(80, 140, 210, 0.45)',
                      }}
                    >
                      <span className="font-mono-meta absolute -top-4 left-0 rounded bg-sky-600/85 px-1 text-[7.5px] text-white">
                        L {textAreaW.toFixed(1)} × A {textAreaH.toFixed(1)} mm
                      </span>
                    </div>
                  ) : null}

                  <div
                    className="relative z-10 flex h-full flex-col overflow-hidden"
                    style={{
                      paddingTop: marginTopPx,
                      paddingBottom: marginBottomPx,
                      paddingLeft: marginInnerPx,
                      paddingRight: marginOuterPx,
                      fontFamily: bodyFontCss,
                    }}
                  >
                    {selection.kind === 'front' && selection.id === 'titlepage' ? (
                      <div className="flex flex-1 flex-col items-center justify-between py-6 text-center">
                        <span className="text-[9px] tracking-[0.22em] uppercase opacity-60">
                          {book.author}
                        </span>
                        <div className="space-y-3">
                          <h2 className="font-display text-2xl font-bold uppercase tracking-wider">
                            {book.title}
                          </h2>
                          <button
                            type="button"
                            onClick={() => setOrnamentOpen(true)}
                            className="mx-auto block w-28 text-black/75 hover:opacity-70"
                            title="Trocar ornamento SVG"
                          >
                            <svg
                              viewBox={activeOrnament.viewBox}
                              className="h-auto w-full"
                              dangerouslySetInnerHTML={{
                                __html: activeOrnament.svgInner,
                              }}
                            />
                          </button>
                          {book.subtitle ? (
                            <p className="text-xs italic opacity-75">{book.subtitle}</p>
                          ) : null}
                        </div>
                        <span className="text-[8.5px] tracking-[0.18em] uppercase opacity-60">
                          {config.publisherName} · {config.city} · {config.publicationYear}
                        </span>
                      </div>
                    ) : selection.kind === 'front' && selection.id === 'credits' ? (
                      <div className="flex flex-1 flex-col justify-end space-y-2 text-[8.5px] leading-relaxed opacity-80">
                        <p className="font-semibold uppercase">
                          © {config.publicationYear} {config.copyrightHolder}
                        </p>
                        <p>{config.editionLabel}</p>
                        {config.isbn ? <p>ISBN: {config.isbn}</p> : null}
                        <p>{config.creditsText}</p>
                      </div>
                    ) : (
                      <>
                        {config.showRunningHeader ? (
                          <div className="mb-2 text-center text-[7.5px] tracking-[0.18em] uppercase opacity-50">
                            {activeChapter?.title || book.title}
                          </div>
                        ) : null}

                        <div className="mb-3 text-center">
                          <span className="text-[8.5px] tracking-[0.2em] uppercase opacity-65">
                            {chapterIndex >= 0
                              ? `${chapterIndex + 1}. ${activeChapter?.title}`
                              : book.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => setOrnamentOpen(true)}
                            className="mx-auto mt-1.5 block w-28 text-black/75 hover:opacity-60"
                            title="Clique para trocar ornamento SVG"
                          >
                            <svg
                              viewBox={activeOrnament.viewBox}
                              className="h-auto w-full"
                              dangerouslySetInnerHTML={{
                                __html: activeOrnament.svgInner,
                              }}
                            />
                          </button>
                        </div>

                        <div
                          className="min-h-0 flex-1 overflow-hidden"
                          style={{
                            fontSize: `${Math.max(7.5, config.fontSizePt * zoom * 0.85)}px`,
                            lineHeight: config.lineHeight,
                            textAlign: config.textAlign ?? 'justify',
                            hyphens: config.hyphenate !== false ? 'auto' : 'none',
                          }}
                        >
                          {chapterParagraphs.length === 0 ? (
                            <p className="italic opacity-45">
                              Escreva no Manuscrito para visualizar a diagramação real deste
                              capítulo.
                            </p>
                          ) : (
                            chapterParagraphs.slice(0, 9).map((para, idx) => {
                              const noIndent =
                                idx === 0 && (config.firstParaNoIndent ?? true)
                              const indentEm = noIndent
                                ? 0
                                : config.firstLineIndentEm ?? 1.2
                              return (
                                <p
                                  key={idx}
                                  style={{
                                    textIndent: `${indentEm}em`,
                                    marginBottom: `${config.paragraphSpacingEm ?? 0.25}em`,
                                  }}
                                >
                                  {idx === 0 && config.useDropCap && para.length > 1 ? (
                                    <>
                                      <span className="font-display float-left mr-1 text-3xl font-bold leading-[0.82]">
                                        {para.charAt(0)}
                                      </span>
                                      {para.slice(1)}
                                    </>
                                  ) : (
                                    para
                                  )}
                                </p>
                              )
                            })
                          )}
                        </div>

                        {config.showPageNumbers ? (
                          <div className="mt-1 text-center font-mono-meta text-[8.5px] opacity-55">
                            {rightPageNumber}
                          </div>
                        ) : null}
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Popover Pesquisável de Ornamentos SVG */}
          {ornamentOpen ? (
            <div
              className="glass-card fixed right-8 bottom-6 z-40 w-[390px] max-w-[92vw] space-y-2.5 rounded-2xl border p-3.5 shadow-2xl"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                    style={{ color: 'var(--ink-muted)' }}
                  />
                  <input
                    type="search"
                    autoFocus
                    value={ornamentSearch}
                    onChange={(e) => setOrnamentSearch(e.target.value)}
                    placeholder="Buscar arte... (ex.: espada, lua, filete)"
                    className="w-full rounded-lg border py-1.5 pr-2.5 pl-8 text-xs outline-none"
                    style={fieldStyle}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setOrnamentOpen(false)}
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1">
                {ORNAMENT_CATEGORIES.map((cat) => {
                  const active = ornamentCat === cat.id
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setOrnamentCat(cat.id)}
                      className="rounded-full border px-2 py-0.5 text-[10px]"
                      style={{
                        borderColor: active
                          ? 'var(--accent-primary)'
                          : 'var(--border-subtle)',
                        backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                        color: active ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                      }}
                    >
                      {cat.label}
                    </button>
                  )
                })}
              </div>

              <div className="grid max-h-60 grid-cols-3 gap-2 overflow-y-auto pr-0.5">
                {filteredOrnaments.map((orn) => {
                  const selected = activeOrnament.id === orn.id
                  return (
                    <button
                      key={orn.id}
                      type="button"
                      onClick={() => {
                        updateConfig({ selectedOrnamentId: orn.id })
                      }}
                      title={orn.name}
                      className="flex flex-col items-center justify-center rounded-xl border bg-[#faf7f0] p-2 text-[#1d1915] transition-all hover:scale-[1.03]"
                      style={{
                        borderColor: selected
                          ? 'var(--accent-primary)'
                          : 'rgba(0,0,0,0.12)',
                        boxShadow: selected
                          ? '0 0 0 2px var(--accent-primary)'
                          : undefined,
                      }}
                    >
                      <svg
                        viewBox={orn.viewBox}
                        className="h-8 w-full"
                        dangerouslySetInnerHTML={{ __html: orn.svgInner }}
                      />
                      <span className="mt-1 truncate text-[8.5px] font-medium opacity-75">
                        {orn.name}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}
        </section>

        {/* Direita: Inspetor (Tipografia do Corpo | Imagem PNG) */}
        <aside
          className="glass-card hidden min-h-0 flex-col rounded-xl border p-3 lg:flex"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="mb-3 flex gap-1 rounded-lg border p-0.5 text-[10px]" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--surface-input)' }}>
            <button
              type="button"
              onClick={() => setRightInspector('typography')}
              className="flex-1 rounded-md py-1 font-semibold uppercase"
              style={{
                backgroundColor:
                  rightInspector === 'typography' ? 'var(--accent-soft)' : 'transparent',
                color:
                  rightInspector === 'typography'
                    ? 'var(--accent-primary)'
                    : 'var(--ink-muted)',
              }}
            >
              Tipografia
            </button>
            <button
              type="button"
              onClick={() => setRightInspector('image')}
              className="flex-1 rounded-md py-1 font-semibold uppercase"
              style={{
                backgroundColor:
                  rightInspector === 'image' ? 'var(--accent-soft)' : 'transparent',
                color:
                  rightInspector === 'image'
                    ? 'var(--accent-primary)'
                    : 'var(--ink-muted)',
              }}
            >
              Imagem (PNG)
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-0.5 text-[11px]">
            {rightInspector === 'typography' ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-primary)' }}>
                    Tipografia do corpo
                  </span>
                  <span
                    className="rounded-full border px-2 py-0.5 text-[8.5px] font-semibold uppercase"
                    style={{
                      borderColor: 'var(--accent-primary)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    Livro inteiro
                  </span>
                </div>

                <label className="block space-y-1" style={{ color: 'var(--ink-muted)' }}>
                  <span>Fonte</span>
                  <select
                    value={config.bodyFontFamily ?? 'lora'}
                    onChange={(e) =>
                      updateConfig({
                        bodyFontFamily: e.target.value as TypesettingConfig['bodyFontFamily'],
                      })
                    }
                    className="w-full rounded-lg border px-2 py-1.5 text-xs outline-none"
                    style={fieldStyle}
                  >
                    <option value="lora">Lora (Editorial)</option>
                    <option value="cormorant">Cormorant Garamond</option>
                    <option value="jakarta">Plus Jakarta Sans</option>
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2" style={{ color: 'var(--ink-muted)' }}>
                  <label className="space-y-1">
                    <span>Corpo (pt)</span>
                    <input
                      type="number"
                      step={0.5}
                      min={8.5}
                      max={16}
                      value={config.fontSizePt}
                      onChange={(e) =>
                        updateConfig({ fontSizePt: Number(e.target.value) || 11 })
                      }
                      className="w-full rounded-lg border px-2 py-1 text-xs outline-none"
                      style={fieldStyle}
                    />
                  </label>
                  <label className="space-y-1">
                    <span>Entrelinha</span>
                    <input
                      type="number"
                      step={0.05}
                      min={1.1}
                      max={2.1}
                      value={config.lineHeight}
                      onChange={(e) =>
                        updateConfig({ lineHeight: Number(e.target.value) || 1.45 })
                      }
                      className="w-full rounded-lg border px-2 py-1 text-xs outline-none"
                      style={fieldStyle}
                    />
                  </label>
                  <label className="space-y-1">
                    <span>Alinhar</span>
                    <select
                      value={config.textAlign ?? 'justify'}
                      onChange={(e) =>
                        updateConfig({
                          textAlign: e.target.value as 'justify' | 'left',
                        })
                      }
                      className="w-full rounded-lg border px-2 py-1 text-xs outline-none"
                      style={fieldStyle}
                    >
                      <option value="justify">Justificado</option>
                      <option value="left">Esquerda</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span>Recuo 1ª (em)</span>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      max={3}
                      value={config.firstLineIndentEm ?? 1.2}
                      onChange={(e) =>
                        updateConfig({
                          firstLineIndentEm: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full rounded-lg border px-2 py-1 text-xs outline-none"
                      style={fieldStyle}
                    />
                  </label>
                </div>

                <label className="block space-y-1" style={{ color: 'var(--ink-muted)' }}>
                  <span>Espaço entre parágrafos (em)</span>
                  <input
                    type="number"
                    step={0.05}
                    min={0}
                    max={1.5}
                    value={config.paragraphSpacingEm ?? 0.25}
                    onChange={(e) =>
                      updateConfig({
                        paragraphSpacingEm: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-lg border px-2 py-1 text-xs outline-none"
                    style={fieldStyle}
                  />
                </label>

                <div className="space-y-1.5 text-[10.5px]" style={{ color: 'var(--ink-primary)' }}>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.firstParaNoIndent ?? true}
                      onChange={(e) =>
                        updateConfig({ firstParaNoIndent: e.target.checked })
                      }
                    />
                    1º parágrafo sem recuo
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.hyphenate !== false}
                      onChange={(e) => updateConfig({ hyphenate: e.target.checked })}
                    />
                    Hifenizar palavras no fim da linha
                  </label>
                </div>

                <div className="space-y-1.5 border-t pt-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                    Onde cada capítulo abre
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        ['right', 'Direita'],
                        ['left', 'Esquerda'],
                        ['next', 'Próxima'],
                      ] as const
                    ).map(([id, label]) => {
                      const active = (config.chapterStartSide ?? 'next') === id
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => updateConfig({ chapterStartSide: id })}
                          className="rounded-lg border py-1 text-[10px] font-medium"
                          style={{
                            borderColor: active
                              ? 'var(--accent-primary)'
                              : 'var(--border-subtle)',
                            backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                            color: active
                              ? 'var(--accent-primary)'
                              : 'var(--ink-secondary)',
                          }}
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex gap-1.5 border-t pt-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <button
                    type="button"
                    onClick={onOpenFlipReader}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg border py-1.5 text-[10.5px] font-semibold"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
                  >
                    <BookOpen className="h-3 w-3" />
                    Folhear
                  </button>
                  <button
                    type="button"
                    onClick={onOpen3D}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg border py-1.5 text-[10.5px] font-semibold"
                    style={{
                      borderColor: 'var(--border-strong)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    <Box className="h-3 w-3" />
                    3D
                  </button>
                </div>
              </>
            ) : activeSpreadImage ? (
              <>
                <label className="block space-y-1" style={{ color: 'var(--ink-muted)' }}>
                  <span className="flex justify-between">
                    <span>Opacidade (%)</span>
                    <span className="font-mono-meta">{activeSpreadImage.opacity}%</span>
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={activeSpreadImage.opacity}
                    onChange={(e) =>
                      updateSpreadImage({ opacity: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--accent-primary)]"
                  />
                </label>

                <div className="space-y-2 border-t pt-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
                    Escorrido nas bordas (dissolve na página)
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                    {(
                      [
                        ['featherTop', 'Topo'],
                        ['featherBottom', 'Base'],
                        ['featherLeft', 'Esquerda'],
                        ['featherRight', 'Direita'],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="space-y-0.5">
                        <span className="flex justify-between">
                          <span>{label}</span>
                          <span className="font-mono-meta">{activeSpreadImage[key]}%</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={60}
                          value={activeSpreadImage[key]}
                          onChange={(e) =>
                            updateSpreadImage({ [key]: Number(e.target.value) })
                          }
                          className="w-full accent-[var(--accent-primary)]"
                        />
                      </label>
                    ))}
                  </div>
                  <label className="block space-y-0.5 text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                    <span className="flex justify-between">
                      <span>Desfoque (mm)</span>
                      <span className="font-mono-meta">{activeSpreadImage.blurMm}</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      step={0.5}
                      value={activeSpreadImage.blurMm}
                      onChange={(e) =>
                        updateSpreadImage({ blurMm: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--accent-primary)]"
                    />
                  </label>
                </div>

                <label className="flex items-center gap-2 text-[10.5px]" style={{ color: 'var(--ink-primary)' }}>
                  <input
                    type="checkbox"
                    checked={activeSpreadImage.fullSpread}
                    onChange={(e) =>
                      updateSpreadImage({ fullSpread: e.target.checked })
                    }
                  />
                  Ocupa as duas páginas (página dupla)
                </label>

                <div className="grid grid-cols-2 gap-1 text-[10px]">
                  {(
                    [
                      ['behind', 'Atrás do texto'],
                      ['infront', 'Na frente'],
                    ] as const
                  ).map(([id, label]) => {
                    const active = activeSpreadImage.positionMode === id
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateSpreadImage({ positionMode: id })}
                        className="rounded-lg border py-1 font-medium"
                        style={{
                          borderColor: active
                            ? 'var(--accent-primary)'
                            : 'var(--border-subtle)',
                          backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                          color: active
                            ? 'var(--accent-primary)'
                            : 'var(--ink-secondary)',
                        }}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>

                <label className="block space-y-1 text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                  <span>Descrição p/ e-book</span>
                  <input
                    type="text"
                    value={activeSpreadImage.altText ?? ''}
                    onChange={(e) =>
                      updateSpreadImage({ altText: e.target.value })
                    }
                    placeholder="Texto alternativo..."
                    className="w-full rounded-lg border px-2 py-1 text-xs outline-none"
                    style={fieldStyle}
                  />
                </label>

                <button
                  type="button"
                  onClick={handleRemoveSpreadImage}
                  className="flex w-full items-center justify-center gap-1 rounded-lg border py-1.5 text-[10.5px] font-semibold"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--badge-danger)',
                  }}
                >
                  <Trash2 className="h-3 w-3" />
                  Remover imagem
                </button>
              </>
            ) : (
              <div className="space-y-3 py-8 text-center">
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Nenhuma imagem anexada à página atual.
                </p>
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--ink-on-accent)',
                  }}
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  Escolher PNG / JPG
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
