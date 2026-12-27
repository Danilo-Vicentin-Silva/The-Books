import { useRef, useState, type PointerEvent } from 'react'
import { BookOpen, Bookmark, RotateCcw, Sparkles, X } from 'lucide-react'
import { updateBookQuickMeta } from '@/db/repositories'
import type { Book, Book3DFinish, CoverDesignRecord } from '@/types/studio'

interface Book3DViewerModalProps {
  book: Book
  spineWidthMm: number
  totalPages: number
  trimLabel?: string
  coverDesign?: CoverDesignRecord
  onClose: () => void
  onOpenFlipReader: () => void
}

const FINISH_OPTIONS: ReadonlyArray<{
  id: Book3DFinish
  label: string
  swatch: string
  overlayCss: string
  gloss: boolean
}> = [
  {
    id: 'padrao',
    label: 'Padrão',
    swatch: 'linear-gradient(135deg, #2d2622, #5e4b3d)',
    overlayCss: 'linear-gradient(125deg, rgba(255,255,255,0.12) 0%, transparent 45%, rgba(0,0,0,0.22) 100%)',
    gloss: false,
  },
  {
    id: 'brilho',
    label: 'Brilho',
    swatch: 'linear-gradient(135deg, #4b6cb7, #dce7ff)',
    overlayCss: 'linear-gradient(118deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.06) 36%, rgba(0,0,0,0.18) 100%)',
    gloss: true,
  },
  {
    id: 'fosco',
    label: 'Fosco',
    swatch: 'linear-gradient(135deg, #3c3a37, #615e5a)',
    overlayCss: 'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.07), rgba(0,0,0,0.18))',
    gloss: false,
  },
  {
    id: 'linho',
    label: 'Linho',
    swatch: 'repeating-linear-gradient(45deg, #a89984 0 2px, #8c7c66 2px 4px)',
    overlayCss:
      'repeating-linear-gradient(0deg, rgba(255,255,255,0.07) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(0,0,0,0.08) 0 1px, transparent 1px 3px)',
    gloss: false,
  },
  {
    id: 'couro',
    label: 'Couro',
    swatch: 'linear-gradient(135deg, #4a2a1a, #24130b)',
    overlayCss:
      'radial-gradient(ellipse at 25% 20%, rgba(255,205,150,0.16), transparent 55%), repeating-radial-gradient(circle at 40% 40%, rgba(0,0,0,0.1) 0 2px, transparent 2px 6px)',
    gloss: false,
  },
  {
    id: 'artesanal',
    label: 'Artesanal',
    swatch: 'linear-gradient(135deg, #d8c7a3, #9e8158)',
    overlayCss:
      'radial-gradient(circle at 75% 70%, rgba(92,62,28,0.22), transparent 60%), linear-gradient(135deg, rgba(255,244,214,0.18), rgba(66,46,24,0.18))',
    gloss: false,
  },
  {
    id: 'plastificado',
    label: 'Plastificado',
    swatch: 'linear-gradient(135deg, #2b333d, #c6dcf2)',
    overlayCss:
      'linear-gradient(108deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.12) 18%, transparent 32%, rgba(255,255,255,0.22) 62%, transparent 78%)',
    gloss: true,
  },
  {
    id: 'holografico',
    label: 'Holográfico',
    swatch: 'linear-gradient(135deg, #ff7eb3, #7afcff, #feff9c, #b983ff)',
    overlayCss:
      'linear-gradient(125deg, rgba(255,100,200,0.28) 0%, rgba(80,235,255,0.28) 32%, rgba(255,245,120,0.24) 62%, rgba(168,110,255,0.32) 100%)',
    gloss: true,
  },
]

const LIGHT_MODES = [
  {
    id: 'estudio',
    label: 'Luz: estúdio',
    bg: 'radial-gradient(ellipse 70% 55% at 50% 42%, #242126 0%, #0d0c0f 70%, #060607 100%)',
  },
  {
    id: 'quente',
    label: 'Luz: vela',
    bg: 'radial-gradient(ellipse 68% 55% at 45% 40%, #3a2315 0%, #140c08 72%, #070403 100%)',
  },
  {
    id: 'dramatica',
    label: 'Luz: galeria',
    bg: 'radial-gradient(ellipse 52% 48% at 50% 34%, #202d3b 0%, #0a0e14 68%, #040507 100%)',
  },
] as const

const PAPER_EDGES = [
  { id: 'polen', label: 'Pólen Soft 80g', color: '#ede0c2', lines: '#cfbe98' },
  { id: 'offset', label: 'Offset Branco', color: '#f2f2ee', lines: '#d5d5ce' },
  { id: 'dourado', label: 'Corte Dourado', color: '#d4af37', lines: '#9e7d19' },
] as const

export function Book3DViewerModal({
  book,
  spineWidthMm,
  totalPages,
  trimLabel = '16 × 23 cm',
  coverDesign,
  onClose,
  onOpenFlipReader,
}: Book3DViewerModalProps) {
  const [rotY, setRotY] = useState(-26)
  const [rotX, setRotX] = useState(6)
  const [panX, setPanX] = useState(0)
  const [panY, setPanY] = useState(0)
  const [finish, setFinish] = useState<Book3DFinish>(
    book.preferredFinish ?? coverDesign?.finish3d ?? 'padrao',
  )
  const [hardcover, setHardcover] = useState<boolean>(book.hardcover ?? true)
  const [lightId, setLightId] = useState<'estudio' | 'quente' | 'dramatica'>('estudio')
  const [paperEdgeId, setPaperEdgeId] = useState<'polen' | 'offset' | 'dourado'>('polen')
  const [spotVarnish, setSpotVarnish] = useState(false)
  const [hasRibbon, setHasRibbon] = useState(true)

  const dragRef = useRef<{
    startX: number
    startY: number
    baseRotY: number
    baseRotX: number
    basePanX: number
    basePanY: number
    shift: boolean
  } | null>(null)

  const bookW = 248
  const bookH = 356
  const thickness = Math.max(24, Math.min(72, Math.round(spineWidthMm * 1.45)))
  const halfD = thickness / 2

  const bgColor = coverDesign?.backgroundColor ?? book.cover.backgroundColor
  const secondaryColor = coverDesign?.secondaryColor ?? book.cover.secondaryColor
  const spineColor = coverDesign?.spineColor ?? secondaryColor
  const accentColor = coverDesign?.accentColor ?? book.cover.accentColor
  const textColor = coverDesign?.textColor ?? book.cover.textColor
  const coverImage = coverDesign?.imageDataUrl ?? book.cover.customImageDataUrl

  const finishMeta =
    FINISH_OPTIONS.find((f) => f.id === finish) ?? FINISH_OPTIONS[0]
  const lightMeta =
    LIGHT_MODES.find((l) => l.id === lightId) ?? LIGHT_MODES[0]
  const edgeMeta =
    PAPER_EDGES.find((p) => p.id === paperEdgeId) ?? PAPER_EDGES[0]

  const handleSelectFinish = (next: Book3DFinish) => {
    setFinish(next)
    void updateBookQuickMeta(book.id, { preferredFinish: next })
  }

  const handleToggleHardcover = () => {
    const next = !hardcover
    setHardcover(next)
    void updateBookQuickMeta(book.id, { hardcover: next })
  }

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      baseRotY: rotY,
      baseRotX: rotX,
      basePanX: panX,
      basePanY: panY,
      shift: e.shiftKey,
    }
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (d.shift) {
      setPanX(d.basePanX + dx)
      setPanY(d.basePanY + dy)
    } else {
      setRotY(d.baseRotY + dx * 0.55)
      setRotX(Math.max(-42, Math.min(42, d.baseRotX - dy * 0.38)))
    }
  }

  const handlePointerUp = () => {
    dragRef.current = null
  }

  const handleResetView = () => {
    setRotY(-26)
    setRotX(6)
    setPanX(0)
    setPanY(0)
  }

  const pageTexture = `repeating-linear-gradient(90deg, ${edgeMeta.color} 0px, ${edgeMeta.color} 2px, ${edgeMeta.lines} 2px, ${edgeMeta.lines} 3px)`

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col justify-between overflow-hidden text-[#f3ece2]"
      style={{ background: lightMeta.bg }}
      role="dialog"
      aria-modal="true"
      aria-label={`Visualizador 3D de ${book.title}`}
    >
      {/* Topo */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div>
          <h2 className="font-display text-2xl font-semibold leading-none text-[#f7f0e4]">
            {book.title}
          </h2>
          <p className="font-mono-meta mt-1 text-[11px] text-[#b8afa2]">
            {book.author} · {trimLabel} · lombada {spineWidthMm} mm · {totalPages} pág.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden text-[11px] text-[#9e968c] md:inline">
            Arraste = girar · Shift+arraste = mover · duplo clique = centralizar
          </span>
          <button
            type="button"
            onClick={handleResetView}
            className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Centralizar
          </button>
          <button
            type="button"
            onClick={onOpenFlipReader}
            className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--ink-on-accent)',
            }}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Folhear o livro
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar visualizador 3D"
            className="rounded-full border border-white/15 bg-white/5 p-2 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Palco 3D interativo */}
      <div
        className="relative flex flex-1 cursor-grab items-center justify-center select-none active:cursor-grabbing"
        style={{ perspective: '1300px' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleResetView}
      >
        {/* Sombra de estúdio no piso */}
        <div
          className="pointer-events-none absolute h-16 w-80 rounded-full blur-2xl"
          style={{
            bottom: '12%',
            background: 'rgba(0,0,0,0.68)',
          }}
        />

        <div
          className="relative transition-transform duration-75 ease-out"
          style={{
            width: bookW,
            height: bookH,
            transformStyle: 'preserve-3d',
            transform: `translate3d(${panX}px, ${panY}px, 0) rotateX(${rotX}deg) rotateY(${rotY}deg)`,
          }}
        >
          {/* Frente */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{
              transform: `translateZ(${halfD}px)`,
              borderRadius: hardcover ? '2px 5px 5px 2px' : '1px 3px 3px 1px',
              background: `linear-gradient(145deg, ${bgColor}, ${secondaryColor})`,
              boxShadow: hardcover
                ? 'inset 5px 0 10px rgba(0,0,0,0.45), inset -1px 0 2px rgba(255,255,255,0.18)'
                : 'inset 3px 0 6px rgba(0,0,0,0.35)',
            }}
          >
            {coverImage ? (
              <img
                src={coverImage}
                alt={book.title}
                draggable={false}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-between p-6 text-center">
                <span
                  className="text-[10px] font-semibold tracking-[0.22em] uppercase"
                  style={{ color: accentColor }}
                >
                  {book.genre}
                </span>
                <div>
                  <h3
                    className={`font-display text-3xl font-bold leading-tight ${
                      spotVarnish ? 'drop-shadow-[0_0_8px_rgba(255,230,150,0.65)]' : ''
                    }`}
                    style={{ color: textColor }}
                  >
                    {book.title}
                  </h3>
                  {book.subtitle ? (
                    <p
                      className="font-editorial mt-2 text-xs italic opacity-85"
                      style={{ color: textColor }}
                    >
                      {book.subtitle}
                    </p>
                  ) : null}
                </div>
                <span
                  className="text-xs font-semibold tracking-[0.18em] uppercase"
                  style={{ color: accentColor }}
                >
                  {book.author}
                </span>
              </div>
            )}

            {/* Vinco de dobra da lombada */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 left-3 w-px"
              style={{ background: 'rgba(0,0,0,0.38)' }}
            />
            {/* Acabamento / Material */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: finishMeta.overlayCss,
                mixBlendMode: finishMeta.gloss ? 'screen' : 'normal',
              }}
            />
            {spotVarnish ? (
              <div
                className="pointer-events-none absolute inset-3 rounded border"
                style={{
                  borderColor: 'rgba(255,235,175,0.45)',
                  boxShadow: 'inset 0 0 18px rgba(255,235,175,0.18)',
                }}
              />
            ) : null}
          </div>

          {/* Contracapa */}
          <div
            className="absolute inset-0 flex flex-col justify-between overflow-hidden p-6"
            style={{
              transform: `rotateY(180deg) translateZ(${halfD}px)`,
              borderRadius: hardcover ? '5px 2px 2px 5px' : '3px 1px 1px 3px',
              background: `linear-gradient(145deg, ${secondaryColor}, ${bgColor})`,
              boxShadow: 'inset -5px 0 12px rgba(0,0,0,0.45)',
            }}
          >
            <div>
              <span
                className="text-[10px] font-semibold tracking-[0.2em] uppercase"
                style={{ color: accentColor }}
              >
                Sinopse
              </span>
              <p
                className="font-editorial mt-3 line-clamp-[10] text-xs leading-relaxed opacity-90"
                style={{ color: textColor }}
              >
                {coverDesign?.backSynopsis || book.synopsis || 'Sinopse da obra.'}
              </p>
            </div>
            <div className="flex items-end justify-between">
              <span
                className="text-[9px] tracking-[0.18em] uppercase opacity-75"
                style={{ color: accentColor }}
              >
                TheBooks
              </span>
              <div className="rounded bg-white px-2.5 py-1.5 text-[7px] font-bold tracking-widest text-neutral-900">
                |||| ||| || |||
              </div>
            </div>
            <div
              className="pointer-events-none absolute inset-0"
              style={{ background: finishMeta.overlayCss }}
            />
          </div>

          {/* Lombada */}
          <div
            className="absolute top-0 left-0 flex items-center justify-center overflow-hidden"
            style={{
              width: thickness,
              height: bookH,
              transform: `translateX(${-thickness / 2}px) rotateY(-90deg)`,
              background: spineColor,
              boxShadow: 'inset 0 0 10px rgba(0,0,0,0.45)',
            }}
          >
            <span
              className="font-display whitespace-nowrap text-xs font-bold tracking-[0.12em]"
              style={{
                color: textColor,
                transform: 'rotate(90deg)',
              }}
            >
              {book.title} · {book.author}
            </span>
            <div
              className="pointer-events-none absolute inset-0"
              style={{ background: finishMeta.overlayCss }}
            />
          </div>

          {/* Corte direito (folhas) */}
          <div
            className="absolute top-[4px] left-0"
            style={{
              width: thickness - (hardcover ? 6 : 2),
              height: bookH - 8,
              transform: `translateX(${bookW - (thickness - (hardcover ? 6 : 2)) / 2 - (hardcover ? 3 : 1)}px) rotateY(90deg)`,
              background: pageTexture,
              boxShadow: 'inset 0 0 10px rgba(0,0,0,0.22)',
            }}
          />

          {/* Corte superior */}
          <div
            className="absolute top-0 left-[3px]"
            style={{
              width: bookW - (hardcover ? 6 : 2),
              height: thickness - (hardcover ? 6 : 2),
              transform: `translateY(${-(thickness - (hardcover ? 6 : 2)) / 2 + (hardcover ? 3 : 0)}px) rotateX(90deg)`,
              background: pageTexture,
            }}
          />

          {/* Corte inferior + fita marcadora */}
          <div
            className="absolute bottom-0 left-[3px]"
            style={{
              width: bookW - (hardcover ? 6 : 2),
              height: thickness - (hardcover ? 6 : 2),
              transform: `translateY(${(thickness - (hardcover ? 6 : 2)) / 2 - (hardcover ? 3 : 0)}px) rotateX(-90deg)`,
              background: pageTexture,
            }}
          />

          {hasRibbon ? (
            <div
              className="pointer-events-none absolute left-14 w-3.5 shadow-md"
              style={{
                top: bookH - 6,
                height: 44,
                background: accentColor,
                clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)',
                transform: `translateZ(${halfD - 8}px)`,
              }}
            />
          ) : null}
        </div>
      </div>

      {/* Painel inferior de acabamentos e controles de cena */}
      <footer className="flex flex-col items-center gap-2.5 px-4 pb-5">
        <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-black/55 px-3 py-2 backdrop-blur-md">
          {FINISH_OPTIONS.map((opt) => {
            const active = finish === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectFinish(opt.id)}
                aria-pressed={active}
                className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors"
                style={{
                  borderColor: active ? 'var(--accent-primary)' : 'rgba(255,255,255,0.14)',
                  backgroundColor: active ? 'rgba(255,255,255,0.14)' : 'transparent',
                  color: active ? '#fff' : '#d2c9bc',
                }}
              >
                <span
                  className="h-3 w-3 rounded-full border border-white/40"
                  style={{ background: opt.swatch }}
                />
                {opt.label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/12 bg-black/45 px-3 py-1.5 text-[11px] text-[#d5cdc1] backdrop-blur-md">
          <button
            type="button"
            onClick={handleToggleHardcover}
            className="rounded-full px-2.5 py-1 font-medium hover:bg-white/10"
            style={{ color: hardcover ? 'var(--accent-primary)' : undefined }}
          >
            {hardcover ? 'Capa dura' : 'Brochura'}
          </button>
          <span className="h-3 w-px bg-white/15" />
          <select
            aria-label="Iluminação do estúdio"
            value={lightId}
            onChange={(e) => setLightId(e.target.value as typeof lightId)}
            className="bg-transparent px-1 py-0.5 outline-none"
          >
            {LIGHT_MODES.map((m) => (
              <option key={m.id} value={m.id} className="bg-neutral-900 text-white">
                {m.label}
              </option>
            ))}
          </select>
          <span className="h-3 w-px bg-white/15" />
          <select
            aria-label="Tipo de papel do corte"
            value={paperEdgeId}
            onChange={(e) => setPaperEdgeId(e.target.value as typeof paperEdgeId)}
            className="bg-transparent px-1 py-0.5 outline-none"
          >
            {PAPER_EDGES.map((p) => (
              <option key={p.id} value={p.id} className="bg-neutral-900 text-white">
                {p.label}
              </option>
            ))}
          </select>
          <span className="h-3 w-px bg-white/15" />
          <button
            type="button"
            onClick={() => setSpotVarnish((prev) => !prev)}
            className="flex items-center gap-1 rounded-full px-2 py-1 hover:bg-white/10"
            style={{ color: spotVarnish ? 'var(--accent-primary)' : undefined }}
          >
            <Sparkles className="h-3 w-3" />
            {spotVarnish ? 'Verniz ativo' : 'Sem verniz'}
          </button>
          <span className="h-3 w-px bg-white/15" />
          <button
            type="button"
            onClick={() => setHasRibbon((prev) => !prev)}
            className="flex items-center gap-1 rounded-full px-2 py-1 hover:bg-white/10"
            style={{ color: hasRibbon ? 'var(--accent-primary)' : undefined }}
          >
            <Bookmark className="h-3 w-3" />
            {hasRibbon ? 'Com fita' : 'Marcar'}
          </button>
        </div>
      </footer>
    </div>
  )
}
