import { useEffect, useState } from 'react'
import { Group, Image as KonvaImage, Layer, Line, Rect, Stage, Text } from 'react-konva'
import type { CoverConfig } from '@/types/studio'

interface BookCoverCanvasProps {
  title: string
  subtitle?: string
  author: string
  genre: string
  cover: CoverConfig
  width?: number
  height?: number
  className?: string
}

function OrnamentGlyph({
  ornament,
  x,
  y,
  color,
  size,
}: {
  ornament: CoverConfig['ornament']
  x: number
  y: number
  color: string
  size: number
}) {
  if (ornament === 'none') return null

  if (ornament === 'diamond') {
    return (
      <Line
        points={[
          x,
          y - size,
          x + size * 0.72,
          y,
          x,
          y + size,
          x - size * 0.72,
          y,
        ]}
        closed
        stroke={color}
        strokeWidth={1.3}
        fill="transparent"
        opacity={0.9}
      />
    )
  }

  if (ornament === 'crest') {
    return (
      <Group x={x} y={y}>
        <Line
          points={[
            -size * 0.75,
            -size * 0.7,
            size * 0.75,
            -size * 0.7,
            size * 0.6,
            size * 0.25,
            0,
            size,
            -size * 0.6,
            size * 0.25,
          ]}
          closed
          stroke={color}
          strokeWidth={1.3}
          opacity={0.9}
        />
        <Line
          points={[0, -size * 0.45, 0, size * 0.62]}
          stroke={color}
          strokeWidth={1}
          opacity={0.75}
        />
      </Group>
    )
  }

  if (ornament === 'wave') {
    return (
      <Line
        points={[
          x - size * 1.4,
          y,
          x - size * 0.7,
          y - size * 0.42,
          x,
          y,
          x + size * 0.7,
          y + size * 0.42,
          x + size * 1.4,
          y,
        ]}
        stroke={color}
        strokeWidth={1.5}
        tension={0.45}
        opacity={0.85}
      />
    )
  }

  // star
  return (
    <Group x={x} y={y}>
      <Line
        points={[0, -size, 0, size]}
        stroke={color}
        strokeWidth={1.3}
        opacity={0.92}
      />
      <Line
        points={[-size, 0, size, 0]}
        stroke={color}
        strokeWidth={1.3}
        opacity={0.92}
      />
      <Line
        points={[-size * 0.48, -size * 0.48, size * 0.48, size * 0.48]}
        stroke={color}
        strokeWidth={1}
        opacity={0.72}
      />
      <Line
        points={[size * 0.48, -size * 0.48, -size * 0.48, size * 0.48]}
        stroke={color}
        strokeWidth={1}
        opacity={0.72}
      />
    </Group>
  )
}

export function BookCoverCanvas({
  title,
  subtitle,
  author,
  genre,
  cover,
  width = 180,
  height = 270,
  className = '',
}: BookCoverCanvasProps) {
  const [loadedImage, setLoadedImage] = useState<{
    src: string
    el: HTMLImageElement
  } | null>(null)
  const imageSrc = cover.customImageDataUrl

  useEffect(() => {
    if (!imageSrc) return
    let cancelled = false
    const img = new window.Image()
    img.onload = () => {
      if (!cancelled) {
        setLoadedImage({ src: imageSrc, el: img })
      }
    }
    img.onerror = () => {
      if (!cancelled) {
        setLoadedImage(null)
      }
    }
    img.src = imageSrc
    return () => {
      cancelled = true
      img.onload = null
      img.onerror = null
    }
  }, [imageSrc])

  const imageEl = imageSrc && loadedImage?.src === imageSrc ? loadedImage.el : null

  const pad = Math.round(width * 0.095)
  const titleFontSize = Math.max(
    12,
    Math.min(Math.round(width * 0.118), title.length > 26 ? Math.round(width * 0.095) : Math.round(width * 0.112)),
  )
  const authorFontSize = Math.max(9, Math.round(width * 0.056))
  const genreFontSize = Math.max(8, Math.round(width * 0.045))
  const subtitleFontSize = Math.max(8, Math.round(width * 0.048))
  const hasImage = Boolean(imageEl)
  void hasImage

  const gridLines: number[] = []
  if (cover.style === 'cyber-grid') {
    for (let y = Math.round(height * 0.14); y < height; y += Math.max(14, Math.round(height * 0.075))) {
      gridLines.push(y)
    }
  }

  return (
    <div
      className={`book-cover-stage overflow-hidden rounded-[4px] rounded-l-[2px] select-none ${className}`}
      style={{ width, height }}
    >
      <Stage width={width} height={height} listening={false}>
        <Layer>
          {/* Fundo gradiente */}
          <Rect
            width={width}
            height={height}
            fillLinearGradientStartPoint={{ x: 0, y: 0 }}
            fillLinearGradientEndPoint={{ x: width, y: height }}
            fillLinearGradientColorStops={[
              0,
              cover.backgroundColor,
              1,
              cover.secondaryColor,
            ]}
          />

          {/* Imagem enviada pelo usuário (exibida limpa, sem texto duplicado) */}
          {imageEl ? (
            <KonvaImage
              image={imageEl}
              width={width}
              height={height}
              opacity={1}
            />
          ) : (
            <>
              {/* Padronagem sutil por estilo */}
              {cover.style === 'cyber-grid'
                ? gridLines.map((y) => (
                    <Line
                      key={`gy-${y}`}
                      points={[0, y, width, y]}
                      stroke={cover.accentColor}
                      strokeWidth={0.6}
                      opacity={0.14}
                    />
                  ))
                : null}

              {cover.style === 'modern-editorial' ? (
                <Rect
                  x={0}
                  y={height * 0.68}
                  width={width}
                  height={height * 0.32}
                  fill={cover.accentColor}
                  opacity={0.14}
                />
              ) : null}

              {/* Molduras conforme estilo editorial */}
              {(cover.style === 'dark-grimoire' || cover.style === 'ornate-classic') ? (
                <Group>
                  <Rect
                    x={width * 0.055}
                    y={height * 0.04}
                    width={width * 0.89}
                    height={height * 0.92}
                    stroke={cover.accentColor}
                    strokeWidth={cover.style === 'dark-grimoire' ? 1.4 : 1}
                    opacity={0.65}
                  />
                  <Rect
                    x={width * 0.08}
                    y={height * 0.058}
                    width={width * 0.84}
                    height={height * 0.884}
                    stroke={cover.accentColor}
                    strokeWidth={0.7}
                    opacity={0.4}
                  />
                </Group>
              ) : null}

              {cover.style === 'minimal-foil' ? (
                <Line
                  points={[pad + 14, height * 0.62, width - pad - 14, height * 0.62]}
                  stroke={cover.accentColor}
                  strokeWidth={1.1}
                  opacity={0.75}
                />
              ) : null}

              {cover.style === 'cyber-grid' ? (
                <Group>
                  <Line
                    points={[pad, height * 0.085, width - pad, height * 0.085]}
                    stroke={cover.accentColor}
                    strokeWidth={1.8}
                    opacity={0.85}
                  />
                  <Line
                    points={[pad, height * 0.915, width - pad, height * 0.915]}
                    stroke={cover.accentColor}
                    strokeWidth={1.2}
                    opacity={0.65}
                  />
                </Group>
              ) : null}

              {/* Gênero no topo */}
              <Text
                x={pad}
                y={height * 0.095}
                width={width - pad * 2}
                text={genre.toUpperCase()}
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize={genreFontSize}
                fontStyle="600"
                letterSpacing={1.8}
                align="center"
                fill={cover.accentColor}
                opacity={0.92}
              />

              {/* Ornamento */}
              <OrnamentGlyph
                ornament={cover.ornament}
                x={width / 2}
                y={height * 0.21}
                color={cover.accentColor}
                size={Math.max(8, width * 0.068)}
              />

              {/* Título principal */}
              <Text
                x={pad}
                y={height * 0.29}
                width={width - pad * 2}
                text={title || 'Título do Livro'}
                fontFamily={
                  cover.style === 'cyber-grid'
                    ? 'Plus Jakarta Sans, sans-serif'
                    : 'Cormorant Garamond, Georgia, serif'
                }
                fontSize={titleFontSize}
                fontStyle="bold"
                lineHeight={1.1}
                align="center"
                fill={cover.textColor}
              />

              {/* Subtítulo */}
              {subtitle ? (
                <Text
                  x={pad}
                  y={height * 0.65}
                  width={width - pad * 2}
                  text={subtitle}
                  fontFamily="Lora, Georgia, serif"
                  fontSize={subtitleFontSize}
                  fontStyle="italic"
                  lineHeight={1.22}
                  align="center"
                  fill={cover.textColor}
                  opacity={0.8}
                />
              ) : null}

              {/* Autor no rodapé */}
              <Text
                x={pad}
                y={height * 0.845}
                width={width - pad * 2}
                text={(author || 'Autor(a)').toUpperCase()}
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize={authorFontSize}
                fontStyle="500"
                letterSpacing={1.2}
                align="center"
                fill={cover.textColor}
                opacity={0.88}
              />
            </>
          )}

          {/* Vinco de lombada e brilho lateral realista */}
          <Rect
            x={0}
            y={0}
            width={Math.max(8, width * 0.06)}
            height={height}
            fillLinearGradientStartPoint={{ x: 0, y: 0 }}
            fillLinearGradientEndPoint={{ x: Math.max(8, width * 0.06), y: 0 }}
            fillLinearGradientColorStops={[
              0,
              'rgba(0,0,0,0.42)',
              0.55,
              'rgba(255,255,255,0.1)',
              1,
              'rgba(0,0,0,0)',
            ]}
          />
          <Line
            points={[width * 0.055, 0, width * 0.055, height]}
            stroke="rgba(0,0,0,0.22)"
            strokeWidth={1}
          />
        </Layer>
      </Stage>
    </div>
  )
}
