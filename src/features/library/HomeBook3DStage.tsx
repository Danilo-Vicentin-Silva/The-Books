import { useRef, useState, type PointerEvent } from 'react'
import { BookOpen, Palette } from 'lucide-react'
import { updateBookQuickMeta } from '@/db/repositories'
import type { Book, CoverDesignRecord } from '@/types/studio'

interface HomeBook3DStageProps {
  book: Book
  coverDesign?: CoverDesignRecord
  onOpenDiagramCover: () => void
  onOpenFull3D: () => void
}

export function HomeBook3DStage({
  book,
  coverDesign,
  onOpenDiagramCover,
  onOpenFull3D,
}: HomeBook3DStageProps) {
  const [rotX, setRotX] = useState(5)
  const [rotY, setRotY] = useState(-24)
  const [hardcover, setHardcover] = useState<boolean>(Boolean(book.hardcover))
  const dragRef = useRef<{ x: number; y: number; rx: number; ry: number; moved: boolean } | null>(
    null,
  )

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { x: e.clientX, y: e.clientY, rx: rotX, ry: rotY, moved: false }
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.x
    const dy = e.clientY - dragRef.current.y
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragRef.current.moved = true
    setRotY(Math.max(-72, Math.min(72, dragRef.current.ry + dx * 0.45)))
    setRotX(Math.max(-24, Math.min(28, dragRef.current.rx - dy * 0.35)))
  }

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    dragRef.current = null
  }

  const handleToggleHardcover = () => {
    const next = !hardcover
    setHardcover(next)
    void updateBookQuickMeta(book.id, { hardcover: next })
  }

  const bookW = 204
  const bookH = 304
  const thickness = hardcover ? 38 : 30
  const halfD = thickness / 2
  const edgeW = thickness - (hardcover ? 6 : 2)

  const bgColor = coverDesign?.backgroundColor ?? book.cover.backgroundColor
  const secondaryColor = coverDesign?.secondaryColor ?? book.cover.secondaryColor
  const spineColor = coverDesign?.spineColor ?? book.cover.secondaryColor
  const accentColor = coverDesign?.accentColor ?? book.cover.accentColor
  const textColor = coverDesign?.textColor ?? book.cover.textColor
  const coverImage = book.cover.customImageDataUrl

  const pageTexture =
    'repeating-linear-gradient(90deg, #ede5d4 0px, #ede5d4 1px, #d9cfb8 1px, #d9cfb8 2.5px)'

  const quote =
    book.tagline?.trim() ||
    (book.synopsis.trim()
      ? `"${book.synopsis.trim().slice(0, 82)}${book.synopsis.trim().length > 82 ? '…' : ''}"`
      : `"Toda grande história nasce no silêncio antes da primeira página."`)

  return (
    <div className="flex flex-col items-center justify-center gap-5 py-2">
      {/* Chips superiores */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={handleToggleHardcover}
          aria-pressed={hardcover}
          className="glass-card flex items-center gap-1.5 rounded-lg border px-3 py-1 text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors"
          style={{
            borderColor: hardcover ? 'var(--accent-primary)' : 'var(--border-subtle)',
            color: hardcover ? 'var(--accent-primary)' : 'var(--ink-secondary)',
          }}
        >
          <BookOpen className="h-3 w-3" />
          Capa dura
        </button>

        <button
          type="button"
          onClick={onOpenDiagramCover}
          className="glass-card flex items-center gap-1.5 rounded-lg border px-3 py-1 text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors hover:opacity-90"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-secondary)',
          }}
        >
          <Palette className="h-3 w-3" />
          Diagramar capa
        </button>
      </div>

      {/* Palco 3D interativo */}
      <div
        className="relative flex h-[346px] w-full max-w-[340px] cursor-grab items-center justify-center select-none active:cursor-grabbing"
        style={{ perspective: '1150px' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={onOpenFull3D}
        title="Arraste para girar · duplo clique para abrir o visualizador completo"
      >
        {/* Aura traseira suave */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-56 w-56 rounded-full opacity-25 blur-3xl"
          style={{ backgroundColor: accentColor }}
        />

        {/* Sombra de apoio */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 h-7 w-52 rounded-full blur-xl"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.52)' }}
        />

        <div
          className="relative transition-transform duration-75 ease-out"
          style={{
            width: bookW,
            height: bookH,
            transformStyle: 'preserve-3d',
            transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`,
          }}
        >
          {/* Frente */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{
              transform: `translateZ(${halfD}px)`,
              borderRadius: hardcover ? '2px 5px 5px 2px' : '1px 3px 3px 1px',
              background: `linear-gradient(155deg, ${bgColor}, ${secondaryColor})`,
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
              <div className="flex h-full flex-col items-center justify-between p-5 text-center">
                <span
                  className="text-[9px] font-semibold tracking-[0.22em] uppercase"
                  style={{ color: accentColor }}
                >
                  {book.genre}
                </span>
                <div>
                  <h3
                    className="font-display text-2xl font-bold leading-tight"
                    style={{ color: textColor }}
                  >
                    {book.title}
                  </h3>
                  {book.subtitle ? (
                    <p
                      className="font-editorial mt-1.5 text-[10px] italic opacity-80"
                      style={{ color: textColor }}
                    >
                      {book.subtitle}
                    </p>
                  ) : null}
                </div>
                <span
                  className="text-[10px] font-semibold tracking-[0.18em] uppercase"
                  style={{ color: accentColor }}
                >
                  {book.author}
                </span>
              </div>
            )}
            <div
              className="pointer-events-none absolute top-0 bottom-0 left-2.5 w-px"
              style={{ backgroundColor: 'rgba(0,0,0,0.35)' }}
            />
          </div>

          {/* Contracapa */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{
              transform: `rotateY(180deg) translateZ(${halfD}px)`,
              borderRadius: hardcover ? '5px 2px 2px 5px' : '3px 1px 1px 3px',
              background: `linear-gradient(155deg, ${secondaryColor}, ${bgColor})`,
            }}
          />

          {/* Lombada */}
          <div
            className="absolute top-0 left-0 flex items-center justify-center overflow-hidden"
            style={{
              width: thickness,
              height: bookH,
              transform: `translateX(${-thickness / 2}px) rotateY(-90deg)`,
              background: spineColor,
              boxShadow: 'inset 0 0 8px rgba(0,0,0,0.45)',
            }}
          >
            <span
              className="font-display whitespace-nowrap text-[9.5px] font-bold tracking-[0.14em]"
              style={{ color: textColor, transform: 'rotate(90deg)' }}
            >
              {book.title}
            </span>
          </div>

          {/* Corte direito das páginas (alinhado com left-0 para não deslocar!) */}
          <div
            className="absolute top-[3px] left-0"
            style={{
              width: edgeW,
              height: bookH - 6,
              transform: `translateX(${bookW - edgeW / 2 - (hardcover ? 3 : 1)}px) rotateY(90deg)`,
              background: pageTexture,
              boxShadow: 'inset 0 0 8px rgba(0,0,0,0.2)',
            }}
          />

          {/* Corte superior */}
          <div
            className="absolute top-0 left-[3px]"
            style={{
              width: bookW - (hardcover ? 6 : 2),
              height: edgeW,
              transform: `translateY(${-edgeW / 2 + (hardcover ? 3 : 0)}px) rotateX(90deg)`,
              background: pageTexture,
            }}
          />

          {/* Corte inferior */}
          <div
            className="absolute bottom-0 left-[3px]"
            style={{
              width: bookW - (hardcover ? 6 : 2),
              height: edgeW,
              transform: `translateY(${edgeW / 2 - (hardcover ? 3 : 0)}px) rotateX(-90deg)`,
              background: pageTexture,
            }}
          />
        </div>
      </div>

      {/* Frase / epígrafe em itálico */}
      <p
        className="font-editorial max-w-[300px] text-center text-xs italic leading-relaxed"
        style={{ color: 'var(--ink-secondary)' }}
      >
        {quote}
      </p>
    </div>
  )
}
