import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import type Konva from 'konva'
import {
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
  CheckCircle2,
  Download,
  FileDown,
  ImagePlus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { applyCoverImageToBook, saveCoverDesign } from '@/db/repositories'
import { exportCoverToPdf } from '@/features/covers/coverPdfExporter'
import { COVER_PRESETS } from '@/features/covers/coverPresets'
import type { Book, CoverDesignRecord } from '@/types/studio'

interface CoverStudioCanvaProps {
  book: Book
  design: CoverDesignRecord | undefined
  trimWidthMm: number
  trimHeightMm: number
  spineWidthMm: number
  openCoverWidthMm: number
  openCoverHeightMm: number
  onOpen3D?: () => void
}

function createInitialDesign(book: Book): CoverDesignRecord {
  return {
    bookId: book.id,
    backgroundColor: book.cover.backgroundColor,
    secondaryColor: book.cover.secondaryColor,
    spineColor: book.cover.secondaryColor,
    accentColor: book.cover.accentColor,
    textColor: book.cover.textColor,
    titleText: book.title,
    subtitleText: book.subtitle ?? '',
    authorText: book.author,
    backSynopsis: book.synopsis,
    spineText: book.title,
    titleFontSize: 34,
    authorFontSize: 15,
    titleY: 118,
    authorY: 368,
    imageDataUrl: book.cover.customImageDataUrl,
    imageOpacity: 0.55,
    showSpineGuides: true,
    viewMode: 'full-wrap',
    ornament: book.cover.ornament,
    flapWidthMm: 70,
    includeFlaps: true,
    leftFlapBio: `${book.author} escreve narrativas imersivas unindo atmosfera, mistério e personagens memoráveis.`,
    rightFlapQuotes: '“Uma jornada inesquecível da primeira à última página.”',
    coverMode: 'impressa',
    colorSpace: 'cmyk',
    unit: 'mm',
    showStudioSeal: true,
    showIsbnBox: true,
    bookmarkQuote: '“Toda grande história começa no silêncio antes da primeira frase.”',
    updatedAt: Date.now(),
  }
}

function compressBgImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const img = new window.Image()
      img.onload = () => {
        const maxSide = 1100
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.width * scale))
        canvas.height = Math.max(1, Math.round(img.height * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(result)
          return
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
      img.src = result
    }
    reader.onerror = () => reject(new Error('Falha ao carregar o arquivo.'))
    reader.readAsDataURL(file)
  })
}

function formatDim(mm: number, unit: 'mm' | 'cm' | 'in'): string {
  if (unit === 'cm') return `${(mm / 10).toFixed(1)} cm`
  if (unit === 'in') return `${(mm / 25.4).toFixed(2)} pol`
  return `${mm.toFixed(1)} mm`
}

export function CoverStudioCanva({
  book,
  design: storedDesign,
  trimWidthMm,
  trimHeightMm,
  spineWidthMm,
  openCoverWidthMm,
  openCoverHeightMm,
  onOpen3D,
}: CoverStudioCanvaProps) {
  const stageRef = useRef<Konva.Stage | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const stageWrapRef = useRef<HTMLDivElement | null>(null)
  const [wrapWidth, setWrapWidth] = useState(690)

  const [design, setDesign] = useState<CoverDesignRecord>(() => ({
    ...createInitialDesign(book),
    ...storedDesign,
  }))
  const [loadedBg, setLoadedBg] = useState<{ src: string; el: HTMLImageElement } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    const el = stageWrapRef.current
    if (!el) return
    const update = () => {
      setWrapWidth(Math.max(260, el.clientWidth - 40))
    }
    update()
    const obs = new ResizeObserver(update)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    const src = design.imageDataUrl
    if (!src) return
    let cancelled = false
    const img = new window.Image()
    img.onload = () => {
      if (!cancelled) setLoadedBg({ src, el: img })
    }
    img.src = src
    return () => {
      cancelled = true
      img.onload = null
    }
  }, [design.imageDataUrl])

  const bgImage =
    design.imageDataUrl && loadedBg?.src === design.imageDataUrl
      ? loadedBg.el
      : null

  const updateDesign = (patch: Partial<CoverDesignRecord>) => {
    setDesign((prev) => {
      const next = { ...prev, ...patch, updatedAt: Date.now() }
      void saveCoverDesign(next)
      return next
    })
  }

  const coverMode = design.coverMode ?? (design.viewMode === 'front-only' ? 'ebook' : 'impressa')
  const unit = design.unit ?? 'mm'
  const flapMm = design.flapWidthMm ?? 70
  const showFlaps = Boolean(design.includeFlaps && coverMode === 'impressa')

  const frontH = 440
  const pxPerMm = frontH / Math.max(100, trimHeightMm)
  const frontW = Math.round(trimWidthMm * pxPerMm)
  const spineW = Math.max(26, Math.round(spineWidthMm * pxPerMm))
  const flapW = showFlaps ? Math.round(flapMm * pxPerMm) : 0

  const isBookmark = coverMode === 'marcador'
  const isFullWrap = coverMode === 'impressa' || coverMode === 'capa-dura'
  const bookmarkW = 145
  const bookmarkH = 460

  const stageW = isBookmark
    ? bookmarkW
    : isFullWrap
      ? flapW * 2 + frontW * 2 + spineW
      : frontW
  const stageH = isBookmark ? bookmarkH : frontH

  const backX = isFullWrap ? flapW : 0
  const spineX = isFullWrap ? flapW + frontW : 0
  const frontX = isFullWrap ? flapW + frontW + spineW : 0
  const rightFlapX = isFullWrap ? flapW + frontW + spineW + frontW : 0

  const totalWidthMm = showFlaps
    ? openCoverWidthMm + flapMm * 2
    : openCoverWidthMm

  const displayScale = useMemo(
    () => Math.min(1, wrapWidth / stageW),
    [wrapWidth, stageW],
  )

  const handleUploadImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const dataUrl = await compressBgImage(file)
    updateDesign({ imageDataUrl: dataUrl })
  }

  const handleApplyToBook = async () => {
    const stage = stageRef.current
    if (!stage || isBookmark) return
    const dataUrl = stage.toDataURL({
      x: frontX * displayScale,
      y: 0,
      width: frontW * displayScale,
      height: frontH * displayScale,
      pixelRatio: 2.2 / displayScale,
      mimeType: 'image/png',
    })
    await applyCoverImageToBook(book.id, dataUrl, {
      backgroundColor: design.backgroundColor,
      secondaryColor: design.secondaryColor,
      accentColor: design.accentColor,
      textColor: design.textColor,
      ornament: design.ornament,
    })
    setNotice('Capa aplicada à Biblioteca e ao EPUB!')
    window.setTimeout(() => setNotice(null), 2600)
  }

  const handleExportPng = () => {
    const stage = stageRef.current
    if (!stage) return
    const prevGuides = design.showSpineGuides
    setDesign((prev) => ({ ...prev, showSpineGuides: false }))
    window.setTimeout(() => {
      const dataUrl = stage.toDataURL({
        pixelRatio: 2.4 / displayScale,
        mimeType: 'image/png',
      })
      const a = document.createElement('a')
      const slug = book.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/gi, '-')
        .replace(/^-|-$/g, '')
      a.href = dataUrl
      a.download = `${slug || 'capa'}-${coverMode}.png`
      a.click()
      setDesign((prev) => ({ ...prev, showSpineGuides: prevGuides }))
    }, 60)
  }

  const handleExportPdf = async () => {
    const stage = stageRef.current
    if (!stage) return
    const prevGuides = design.showSpineGuides
    setDesign((prev) => ({ ...prev, showSpineGuides: false }))
    window.setTimeout(() => {
      void (async () => {
        const dataUrl = stage.toDataURL({
          pixelRatio: 2.4 / displayScale,
          mimeType: 'image/png',
        })
        const slug = book.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/gi, '-')
          .replace(/^-|-$/g, '')
        const res = await exportCoverToPdf({
          dataUrl,
          widthMm: isBookmark ? 50 : isFullWrap ? totalWidthMm : trimWidthMm + 6,
          heightMm: isBookmark ? 180 : openCoverHeightMm,
          bleedMm: 3,
          title: book.title,
          filename: `${slug || 'capa'}-${coverMode}.pdf`,
        })
        const blob = new Blob([new Uint8Array(res.bytes)], { type: 'application/pdf' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = res.filename
        a.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        setDesign((prev) => ({ ...prev, showSpineGuides: prevGuides }))
        setNotice(`PDF da capa gerado: ${res.filename}`)
        window.setTimeout(() => setNotice(null), 2600)
      })()
    }, 60)
  }

  const fieldStyle = {
    backgroundColor: 'var(--surface-input)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--ink-primary)',
  }

  return (
    <div className="space-y-4">
      {/* Abas de Modo: Impressa | Capa dura | E-book | Marcadores */}
      <div className="studio-panel flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-2.5">
        <div className="flex flex-wrap gap-1">
          {(
            [
              { id: 'impressa', label: 'Impressa' },
              { id: 'capa-dura', label: 'Capa dura' },
              { id: 'ebook', label: 'E-book' },
              { id: 'marcador', label: 'Marcadores' },
            ] as const
          ).map((mode) => {
            const active = coverMode === mode.id
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() =>
                  updateDesign({
                    coverMode: mode.id,
                    viewMode: mode.id === 'ebook' ? 'front-only' : 'full-wrap',
                  })
                }
                aria-pressed={active}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: active
                    ? 'var(--accent-primary)'
                    : 'var(--surface-input)',
                  color: active ? 'var(--ink-on-accent)' : 'var(--ink-secondary)',
                }}
              >
                {mode.label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <select
            aria-label="Unidade de medida"
            value={unit}
            onChange={(e) =>
              updateDesign({ unit: e.target.value as 'mm' | 'cm' | 'in' })
            }
            className="rounded-lg border px-2 py-1 outline-none"
            style={fieldStyle}
          >
            <option value="mm">mm</option>
            <option value="cm">cm</option>
            <option value="in">pol</option>
          </select>
          <select
            aria-label="Espaço de cor"
            value={design.colorSpace ?? 'cmyk'}
            onChange={(e) =>
              updateDesign({ colorSpace: e.target.value as 'cmyk' | 'rgb' })
            }
            className="rounded-lg border px-2 py-1 outline-none"
            style={fieldStyle}
          >
            <option value="cmyk">Gráfica (CMYK)</option>
            <option value="rgb">Digital (RGB)</option>
          </select>
          {onOpen3D ? (
            <button
              type="button"
              onClick={onOpen3D}
              className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              <Box className="h-3.5 w-3.5" />
              Ver livro 3D
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[330px_minmax(0,1fr)]">
        {/* Controles */}
        <aside className="studio-panel space-y-3.5 rounded-2xl border p-4">
          <div className="flex items-center justify-between">
            <h2
              className="font-display text-2xl font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              Diagramar Capa
            </h2>
            <span
              className="font-mono-meta text-[10px]"
              style={{ color: 'var(--accent-primary)' }}
            >
              Lombada: {formatDim(spineWidthMm, unit)}
            </span>
          </div>

          {/* Paletas */}
          <div className="grid grid-cols-6 gap-1.5">
            {COVER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                title={preset.label}
                onClick={() =>
                  updateDesign({
                    backgroundColor: preset.config.backgroundColor,
                    secondaryColor: preset.config.secondaryColor,
                    spineColor: preset.config.secondaryColor,
                    accentColor: preset.config.accentColor,
                    textColor: preset.config.textColor,
                  })
                }
                className="flex h-7 items-center justify-center rounded-md border"
                style={{
                  background: `linear-gradient(135deg, ${preset.config.backgroundColor}, ${preset.config.secondaryColor})`,
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: preset.config.accentColor }}
                />
              </button>
            ))}
          </div>

          {/* Imagem */}
          <div className="flex gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleUploadImage(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
                backgroundColor: 'var(--surface-input)',
              }}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Imagem de fundo
            </button>
            {design.imageDataUrl ? (
              <button
                type="button"
                onClick={() => updateDesign({ imageDataUrl: undefined })}
                aria-label="Remover imagem"
                className="rounded-lg border p-1.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--badge-danger)',
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {(
              [
                ['backgroundColor', 'Fundo'],
                ['secondaryColor', 'Base'],
                ['spineColor', 'Lomb.'],
                ['accentColor', 'Ouro'],
                ['textColor', 'Texto'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex flex-col gap-1 text-center text-[9px]"
                style={{ color: 'var(--ink-muted)' }}
              >
                <input
                  type="color"
                  value={design[key]}
                  onChange={(e) => updateDesign({ [key]: e.target.value })}
                  className="h-7 w-full cursor-pointer rounded border p-0.5"
                  style={fieldStyle}
                />
                {label}
              </label>
            ))}
          </div>

          {isBookmark ? (
            <label className="block text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              Frase do marcador (50 × 180 mm)
              <textarea
                rows={4}
                value={design.bookmarkQuote ?? ''}
                onChange={(e) => updateDesign({ bookmarkQuote: e.target.value })}
                className="font-editorial mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={fieldStyle}
              />
            </label>
          ) : (
            <div className="space-y-2">
              <label className="block text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                Título (arrastável)
                <input
                  type="text"
                  value={design.titleText}
                  onChange={(e) => updateDesign({ titleText: e.target.value })}
                  className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                  style={fieldStyle}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  Autor(a)
                  <input
                    type="text"
                    value={design.authorText}
                    onChange={(e) => updateDesign({ authorText: e.target.value })}
                    className="mt-1 w-full rounded-lg border px-2 py-1.5 text-xs outline-none"
                    style={fieldStyle}
                  />
                </label>
                <label className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  Lombada
                  <input
                    type="text"
                    value={design.spineText}
                    onChange={(e) => updateDesign({ spineText: e.target.value })}
                    className="mt-1 w-full rounded-lg border px-2 py-1.5 text-xs outline-none"
                    style={fieldStyle}
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                  Tam. título ({design.titleFontSize}px)
                  <input
                    type="range"
                    min={20}
                    max={48}
                    value={design.titleFontSize}
                    onChange={(e) =>
                      updateDesign({ titleFontSize: Number(e.target.value) })
                    }
                    className="studio-slider mt-1 w-full"
                  />
                </label>
                <label className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                  Tam. autor ({design.authorFontSize}px)
                  <input
                    type="range"
                    min={11}
                    max={24}
                    value={design.authorFontSize}
                    onChange={(e) =>
                      updateDesign({ authorFontSize: Number(e.target.value) })
                    }
                    className="studio-slider mt-1 w-full"
                  />
                </label>
              </div>

              {coverMode === 'impressa' ? (
                <div
                  className="space-y-2 rounded-xl border p-2.5"
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <label className="flex cursor-pointer items-center gap-1.5" style={{ color: 'var(--ink-secondary)' }}>
                      <input
                        type="checkbox"
                        checked={showFlaps}
                        onChange={(e) =>
                          updateDesign({ includeFlaps: e.target.checked })
                        }
                      />
                      Orelhas da capa
                    </label>
                    {showFlaps ? (
                      <input
                        type="number"
                        min={40}
                        max={100}
                        value={flapMm}
                        onChange={(e) =>
                          updateDesign({ flapWidthMm: Number(e.target.value) || 70 })
                        }
                        aria-label="Largura da orelha em mm"
                        className="font-mono-meta w-16 rounded border px-1.5 py-0.5 text-[10px]"
                        style={fieldStyle}
                      />
                    ) : null}
                  </div>
                  {showFlaps ? (
                    <>
                      <textarea
                        rows={2}
                        placeholder="Orelha esq. (sobre o autor)"
                        value={design.leftFlapBio ?? ''}
                        onChange={(e) =>
                          updateDesign({ leftFlapBio: e.target.value })
                        }
                        className="w-full rounded border px-2 py-1 text-[10px] outline-none"
                        style={fieldStyle}
                      />
                      <textarea
                        rows={2}
                        placeholder="Orelha dir. (citações / epígrafes)"
                        value={design.rightFlapQuotes ?? ''}
                        onChange={(e) =>
                          updateDesign({ rightFlapQuotes: e.target.value })
                        }
                        className="w-full rounded border px-2 py-1 text-[10px] outline-none"
                        style={fieldStyle}
                      />
                    </>
                  ) : null}
                </div>
              ) : null}

              {isFullWrap ? (
                <label className="block text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  Sinopse da contracapa
                  <textarea
                    rows={2}
                    value={design.backSynopsis}
                    onChange={(e) => updateDesign({ backSynopsis: e.target.value })}
                    className="font-editorial mt-1 w-full rounded-lg border px-2 py-1 text-xs outline-none"
                    style={fieldStyle}
                  />
                </label>
              ) : null}

              <div className="flex flex-wrap gap-3 pt-1 text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                <label className="flex cursor-pointer items-center gap-1">
                  <input
                    type="checkbox"
                    checked={design.showSpineGuides}
                    onChange={(e) =>
                      updateDesign({ showSpineGuides: e.target.checked })
                    }
                  />
                  Guias
                </label>
                <label className="flex cursor-pointer items-center gap-1">
                  <input
                    type="checkbox"
                    checked={design.showIsbnBox ?? true}
                    onChange={(e) =>
                      updateDesign({ showIsbnBox: e.target.checked })
                    }
                  />
                  ISBN
                </label>
                <label className="flex cursor-pointer items-center gap-1">
                  <input
                    type="checkbox"
                    checked={design.showStudioSeal ?? true}
                    onChange={(e) =>
                      updateDesign({ showStudioSeal: e.target.checked })
                    }
                  />
                  Selo TheBooks
                </label>
              </div>
            </div>
          )}
        </aside>

        {/* Palco Konva */}
        <div className="space-y-3">
          <div className="studio-panel flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5">
            <div className="font-mono-meta text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {isBookmark
                ? 'Marcador: 50 × 180 mm'
                : isFullWrap
                  ? `Aberta: ${formatDim(totalWidthMm, unit)} × ${formatDim(openCoverHeightMm, unit)}`
                  : `Frente: ${formatDim(trimWidthMm, unit)} × ${formatDim(trimHeightMm, unit)}`}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {notice ? (
                <span
                  role="status"
                  className="font-mono-meta flex items-center gap-1 text-[11px]"
                  style={{ color: 'var(--badge-success)' }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {notice}
                </span>
              ) : null}
              {!isBookmark ? (
                <button
                  type="button"
                  onClick={() => void handleApplyToBook()}
                  className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--ink-on-accent)',
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Aplicar capa
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void handleExportPdf()}
                className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--surface-input)',
                  color: 'var(--ink-primary)',
                }}
              >
                <FileDown className="h-3.5 w-3.5" />
                Gerar PDF da capa
              </button>
              <button
                type="button"
                onClick={handleExportPng}
                className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <Download className="h-3.5 w-3.5" />
                PNG
              </button>
            </div>
          </div>

          <div
            ref={stageWrapRef}
            className="studio-panel flex flex-col items-center justify-center overflow-x-auto rounded-2xl border p-5"
          >
            <Stage
              ref={stageRef}
              width={Math.round(stageW * displayScale)}
              height={Math.round(stageH * displayScale)}
              scaleX={displayScale}
              scaleY={displayScale}
            >
              <Layer>
                <Rect
                  width={stageW}
                  height={stageH}
                  fillLinearGradientStartPoint={{ x: 0, y: 0 }}
                  fillLinearGradientEndPoint={{ x: stageW, y: stageH }}
                  fillLinearGradientColorStops={[
                    0,
                    design.backgroundColor,
                    1,
                    design.secondaryColor,
                  ]}
                />

                {isBookmark ? (
                  <Group>
                    {bgImage ? (
                      <KonvaImage
                        image={bgImage}
                        width={bookmarkW}
                        height={bookmarkH}
                        opacity={design.imageOpacity}
                      />
                    ) : null}
                    <Rect
                      x={10}
                      y={10}
                      width={bookmarkW - 20}
                      height={bookmarkH - 20}
                      stroke={design.accentColor}
                      strokeWidth={1.4}
                      opacity={0.78}
                    />
                    <Text
                      x={18}
                      y={50}
                      width={bookmarkW - 36}
                      text={design.titleText}
                      align="center"
                      fontFamily="Cormorant Garamond, Georgia, serif"
                      fontSize={22}
                      fontStyle="bold"
                      fill={design.textColor}
                    />
                    <Text
                      x={20}
                      y={190}
                      width={bookmarkW - 40}
                      text={design.bookmarkQuote ?? ''}
                      align="center"
                      fontFamily="Lora, Georgia, serif"
                      fontSize={12}
                      fontStyle="italic"
                      lineHeight={1.55}
                      fill={design.textColor}
                      opacity={0.9}
                    />
                    <Text
                      x={16}
                      y={bookmarkH - 48}
                      width={bookmarkW - 32}
                      text={design.authorText.toUpperCase()}
                      align="center"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                      fontSize={10}
                      letterSpacing={1.5}
                      fill={design.accentColor}
                    />
                  </Group>
                ) : (
                  <>
                    {/* Orelha Esquerda (Autor) */}
                    {showFlaps ? (
                      <Group x={0}>
                        <Rect width={flapW} height={frontH} fill="rgba(0,0,0,0.18)" />
                        <Text
                          x={12}
                          y={56}
                          width={flapW - 24}
                          text="SOBRE O AUTOR"
                          align="center"
                          fontFamily="Plus Jakarta Sans, sans-serif"
                          fontSize={8}
                          letterSpacing={1.6}
                          fill={design.accentColor}
                        />
                        <Text
                          x={12}
                          y={84}
                          width={flapW - 24}
                          text={design.leftFlapBio ?? ''}
                          fontFamily="Lora, Georgia, serif"
                          fontSize={10}
                          lineHeight={1.5}
                          fill={design.textColor}
                          opacity={0.86}
                        />
                      </Group>
                    ) : null}

                    {/* Contracapa */}
                    {isFullWrap ? (
                      <Group x={backX}>
                        <Rect
                          x={18}
                          y={18}
                          width={frontW - 36}
                          height={frontH - 36}
                          stroke={design.accentColor}
                          strokeWidth={1}
                          opacity={0.45}
                        />
                        <Text
                          x={28}
                          y={44}
                          width={frontW - 56}
                          text="SINOPSE"
                          align="center"
                          fontFamily="Cormorant Garamond, Georgia, serif"
                          fontSize={14}
                          letterSpacing={2}
                          fill={design.accentColor}
                        />
                        <Text
                          x={28}
                          y={78}
                          width={frontW - 56}
                          text={design.backSynopsis || 'Sinopse da obra.'}
                          fontFamily="Lora, Georgia, serif"
                          fontSize={11.5}
                          lineHeight={1.5}
                          fill={design.textColor}
                          opacity={0.88}
                        />
                        {(design.showIsbnBox ?? true) ? (
                          <Group x={frontW - 102} y={frontH - 68}>
                            <Rect width={74} height={42} fill="#ffffff" cornerRadius={2} />
                            <Text
                              x={4}
                              y={10}
                              width={66}
                              text="ISBN"
                              align="center"
                              fontFamily="JetBrains Mono, monospace"
                              fontSize={8}
                              fill="#222222"
                            />
                            <Text
                              x={4}
                              y={24}
                              width={66}
                              text="|||| ||| || |||"
                              align="center"
                              fontFamily="JetBrains Mono, monospace"
                              fontSize={9}
                              fill="#111111"
                            />
                          </Group>
                        ) : null}
                      </Group>
                    ) : null}

                    {/* Lombada */}
                    {isFullWrap ? (
                      <Group x={spineX}>
                        <Rect
                          width={spineW}
                          height={frontH}
                          fill={design.spineColor}
                          opacity={0.95}
                        />
                        <Text
                          x={spineW / 2 + 6}
                          y={44}
                          width={frontH - 88}
                          text={`${design.spineText || design.titleText}  ·  ${design.authorText}`}
                          rotation={90}
                          align="center"
                          fontFamily="Cormorant Garamond, Georgia, serif"
                          fontSize={Math.max(9, Math.min(13, spineW * 0.42))}
                          fontStyle="bold"
                          fill={design.textColor}
                        />
                      </Group>
                    ) : null}

                    {/* Frente */}
                    <Group x={frontX}>
                      {bgImage ? (
                        <Group>
                          <KonvaImage
                            image={bgImage}
                            width={frontW}
                            height={frontH}
                            opacity={design.imageOpacity}
                          />
                          <Rect
                            width={frontW}
                            height={frontH}
                            fillLinearGradientStartPoint={{ x: 0, y: 0 }}
                            fillLinearGradientEndPoint={{ x: 0, y: frontH }}
                            fillLinearGradientColorStops={[
                              0,
                              'rgba(0,0,0,0.42)',
                              0.5,
                              'rgba(0,0,0,0.12)',
                              1,
                              'rgba(0,0,0,0.62)',
                            ]}
                          />
                        </Group>
                      ) : null}

                      <Rect
                        x={18}
                        y={18}
                        width={frontW - 36}
                        height={frontH - 36}
                        stroke={design.accentColor}
                        strokeWidth={1.5}
                        opacity={0.7}
                      />

                      <Text
                        x={24}
                        y={42}
                        width={frontW - 48}
                        text={book.genre.toUpperCase()}
                        align="center"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                        fontSize={10}
                        letterSpacing={2.2}
                        fill={design.accentColor}
                      />

                      <Group
                        x={0}
                        y={design.titleY}
                        draggable
                        onDragEnd={(e) => {
                          updateDesign({
                            titleY: Math.max(40, Math.min(340, Math.round(e.target.y()))),
                          })
                        }}
                      >
                        <Text
                          x={26}
                          y={0}
                          width={frontW - 52}
                          text={design.titleText}
                          align="center"
                          fontFamily="Cormorant Garamond, Georgia, serif"
                          fontSize={design.titleFontSize}
                          fontStyle="bold"
                          lineHeight={1.1}
                          fill={design.textColor}
                        />
                        {design.subtitleText ? (
                          <Text
                            x={30}
                            y={design.titleFontSize * 2.5}
                            width={frontW - 60}
                            text={design.subtitleText}
                            align="center"
                            fontFamily="Lora, Georgia, serif"
                            fontSize={12}
                            fontStyle="italic"
                            fill={design.textColor}
                            opacity={0.84}
                          />
                        ) : null}
                      </Group>

                      <Text
                        x={26}
                        y={design.authorY}
                        width={frontW - 52}
                        draggable
                        onDragEnd={(e) => {
                          updateDesign({
                            authorY: Math.max(120, Math.min(frontH - 42, Math.round(e.target.y()))),
                          })
                        }}
                        text={design.authorText.toUpperCase()}
                        align="center"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                        fontSize={design.authorFontSize}
                        fontStyle="600"
                        letterSpacing={1.6}
                        fill={design.accentColor}
                      />

                      {(design.showStudioSeal ?? true) ? (
                        <Text
                          x={26}
                          y={frontH - 32}
                          width={frontW - 52}
                          text="THEBOOKS"
                          align="center"
                          fontFamily="JetBrains Mono, monospace"
                          fontSize={7.5}
                          letterSpacing={2.2}
                          fill={design.accentColor}
                          opacity={0.62}
                        />
                      ) : null}
                    </Group>

                    {/* Orelha Direita (Citações) */}
                    {showFlaps ? (
                      <Group x={rightFlapX}>
                        <Rect width={flapW} height={frontH} fill="rgba(0,0,0,0.18)" />
                        <Text
                          x={12}
                          y={84}
                          width={flapW - 24}
                          text={design.rightFlapQuotes ?? ''}
                          align="center"
                          fontFamily="Lora, Georgia, serif"
                          fontSize={10.5}
                          fontStyle="italic"
                          lineHeight={1.55}
                          fill={design.textColor}
                          opacity={0.88}
                        />
                      </Group>
                    ) : null}

                    {/* Guias técnicas de gráfica */}
                    {isFullWrap && design.showSpineGuides ? (
                      <Group listening={false}>
                        {showFlaps ? (
                          <Line
                            points={[backX, 0, backX, frontH]}
                            stroke="#00e5ff"
                            strokeWidth={1}
                            dash={[6, 4]}
                            opacity={0.75}
                          />
                        ) : null}
                        <Line
                          points={[spineX, 0, spineX, frontH]}
                          stroke="#00e5ff"
                          strokeWidth={1}
                          dash={[6, 4]}
                          opacity={0.75}
                        />
                        <Line
                          points={[frontX, 0, frontX, frontH]}
                          stroke="#00e5ff"
                          strokeWidth={1}
                          dash={[6, 4]}
                          opacity={0.75}
                        />
                        {showFlaps ? (
                          <Line
                            points={[rightFlapX, 0, rightFlapX, frontH]}
                            stroke="#00e5ff"
                            strokeWidth={1}
                            dash={[6, 4]}
                            opacity={0.75}
                          />
                        ) : null}
                        <Rect
                          x={5}
                          y={5}
                          width={stageW - 10}
                          height={stageH - 10}
                          stroke="#ff6b6b"
                          strokeWidth={1}
                          dash={[3, 4]}
                          opacity={0.6}
                        />
                      </Group>
                    ) : null}
                  </>
                )}
              </Layer>
            </Stage>

            <div className="font-mono-meta mt-3 flex flex-wrap justify-center gap-4 text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              <span>-- dobra (ciano)</span>
              <span>···· sangria/corte (vermelho)</span>
              <span>ISBN contracapa</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
