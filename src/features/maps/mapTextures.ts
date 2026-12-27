import type { MapStyleMode, MapTerrainBrush } from '@/types/studio'

export interface MapTextureBrushMeta {
  id: MapTerrainBrush
  label: string
  category: string
}

export const MAP_TEXTURE_BRUSHES: ReadonlyArray<MapTextureBrushMeta> = [
  { id: 'pure-black', label: 'Tinta negra', category: 'Basicos' },
  { id: 'ethereal-water', label: 'Água etérea', category: 'Água' },
  { id: 'deep-water', label: 'Água profunda', category: 'Água' },
  { id: 'shallow-water', label: 'Água rasa', category: 'Água' },
  { id: 'sand', label: 'Areia', category: 'Terreno' },
  { id: 'cobblestone', label: 'Calçada vila', category: 'Urbano' },
  { id: 'meadow', label: 'Campo florido', category: 'Terreno' },
  { id: 'land', label: 'Continente', category: 'Terreno' },
  { id: 'forest', label: 'Floresta', category: 'Terreno' },
  { id: 'desert', label: 'Deserto', category: 'Terreno' },
  { id: 'rock', label: 'Rocha', category: 'Terreno' },
  { id: 'snow', label: 'Neve', category: 'Terreno' },
  { id: 'swamp', label: 'Pântano', category: 'Terreno' },
  { id: 'water', label: 'Lago clássico', category: 'Água' },
  { id: 'road', label: 'Estrada', category: 'Urbano' },
]

const TILE = 96
const patternCache = new Map<string, HTMLCanvasElement>()
const swatchCache = new Map<string, string>()

function pseudoRand(seed: number): () => number {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function drawSpeckles(
  ctx: CanvasRenderingContext2D,
  rand: () => number,
  color: string,
  count: number,
  maxR: number,
  alpha: number,
) {
  ctx.fillStyle = color
  ctx.globalAlpha = alpha
  for (let i = 0; i < count; i += 1) {
    const x = rand() * TILE
    const y = rand() * TILE
    const r = 0.8 + rand() * maxR
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function drawWaves(
  ctx: CanvasRenderingContext2D,
  stroke: string,
  rows: number,
  amp: number,
  alpha: number,
) {
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1.4
  ctx.globalAlpha = alpha
  for (let r = 0; r < rows; r += 1) {
    const yBase = (r + 0.5) * (TILE / rows)
    ctx.beginPath()
    for (let x = 0; x <= TILE; x += 4) {
      const y = yBase + Math.sin((x / TILE) * Math.PI * 4 + r * 1.1) * amp
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

function drawHatching(
  ctx: CanvasRenderingContext2D,
  color: string,
  step: number,
  alpha: number,
) {
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.globalAlpha = alpha
  for (let i = -TILE; i < TILE * 2; i += step) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i - TILE, TILE)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

export function getBrushPatternCanvas(
  brush: MapTerrainBrush,
  mode: MapStyleMode,
): HTMLCanvasElement {
  const key = `${brush}:${mode}`
  const existing = patternCache.get(key)
  if (existing) return existing

  const canvas = document.createElement('canvas')
  canvas.width = TILE
  canvas.height = TILE
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  const rand = pseudoRand(
    brush.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 7) +
      (mode === 'ink' ? 101 : 0),
  )

  if (mode === 'ink') {
    const inkBg: Record<MapTerrainBrush, string> = {
      'pure-black': '#141210',
      'ethereal-water': '#c6cfc7',
      'deep-water': '#8d968d',
      'shallow-water': '#d4d8cc',
      water: '#bcc1b4',
      sand: '#dfd0ad',
      cobblestone: '#b8aa91',
      meadow: '#cbc3a4',
      land: '#dfd0af',
      forest: '#9f9478',
      desert: '#d7be8d',
      rock: '#9c9282',
      snow: '#ece6d8',
      swamp: '#9b9b82',
      road: '#5c4228',
    }
    ctx.fillStyle = inkBg[brush]
    ctx.fillRect(0, 0, TILE, TILE)

    if (brush === 'ethereal-water' || brush === 'deep-water' || brush === 'shallow-water' || brush === 'water') {
      drawWaves(ctx, '#394037', 7, 2.5, 0.35)
    } else if (brush === 'sand' || brush === 'desert') {
      drawWaves(ctx, '#7e6238', 6, 3.2, 0.25)
      drawSpeckles(ctx, rand, '#5e4626', 60, 1.3, 0.18)
    } else if (brush === 'cobblestone') {
      ctx.strokeStyle = '#3c3124'
      ctx.lineWidth = 1.2
      for (let row = 0; row < 6; row += 1) {
        const y = row * 16
        const offset = row % 2 === 0 ? 0 : 8
        for (let col = -1; col < 7; col += 1) {
          ctx.fillStyle = rand() > 0.5 ? '#c6b89e' : '#a99a80'
          ctx.fillRect(col * 16 + offset + 1, y + 1, 14, 14)
          ctx.strokeRect(col * 16 + offset + 1, y + 1, 14, 14)
        }
      }
    } else if (brush === 'forest' || brush === 'rock' || brush === 'swamp') {
      drawHatching(ctx, '#2f2419', 7, 0.25)
      drawSpeckles(ctx, rand, '#2f2419', 48, 2.2, 0.22)
    } else {
      drawSpeckles(ctx, rand, '#4b3b26', 45, 1.5, 0.16)
    }
  } else {
    // Aquarela (color)
    switch (brush) {
      case 'pure-black':
        ctx.fillStyle = '#090a0c'
        ctx.fillRect(0, 0, TILE, TILE)
        break
      case 'ethereal-water':
        ctx.fillStyle = '#6ec2c4'
        ctx.fillRect(0, 0, TILE, TILE)
        drawSpeckles(ctx, rand, '#a5f3fc', 36, 12, 0.24)
        drawWaves(ctx, '#e0f7fa', 6, 3.4, 0.36)
        break
      case 'deep-water':
        ctx.fillStyle = '#1b4965'
        ctx.fillRect(0, 0, TILE, TILE)
        drawSpeckles(ctx, rand, '#0f2f44', 28, 15, 0.32)
        drawWaves(ctx, '#5fa8d3', 7, 3, 0.28)
        break
      case 'shallow-water':
      case 'water':
        ctx.fillStyle = '#4895ad'
        ctx.fillRect(0, 0, TILE, TILE)
        drawSpeckles(ctx, rand, '#8ed6dc', 30, 12, 0.22)
        drawWaves(ctx, '#caf0f8', 6, 2.6, 0.32)
        break
      case 'sand':
      case 'desert':
        ctx.fillStyle = '#e0bc80'
        ctx.fillRect(0, 0, TILE, TILE)
        drawWaves(ctx, '#b88b4a', 7, 3.6, 0.36)
        drawSpeckles(ctx, rand, '#f6e2bc', 55, 2.1, 0.28)
        break
      case 'cobblestone':
        ctx.fillStyle = '#6f736e'
        ctx.fillRect(0, 0, TILE, TILE)
        ctx.strokeStyle = '#3c3e3a'
        ctx.lineWidth = 1.6
        for (let row = 0; row < 6; row += 1) {
          const y = row * 16
          const offset = row % 2 === 0 ? 0 : 9
          for (let col = -1; col < 7; col += 1) {
            ctx.fillStyle =
              rand() > 0.6 ? '#a3a69e' : rand() > 0.3 ? '#8d9088' : '#7b7e76'
            ctx.beginPath()
            ctx.roundRect(col * 16 + offset + 1.5, y + 1.5, 13, 13, 4)
            ctx.fill()
            ctx.stroke()
          }
        }
        break
      case 'meadow':
        ctx.fillStyle = '#7ea653'
        ctx.fillRect(0, 0, TILE, TILE)
        drawSpeckles(ctx, rand, '#61873c', 45, 7, 0.24)
        drawSpeckles(ctx, rand, '#fef08a', 26, 1.8, 0.65)
        drawSpeckles(ctx, rand, '#f8fafc', 18, 1.5, 0.55)
        break
      case 'forest':
        ctx.fillStyle = '#3f6e44'
        ctx.fillRect(0, 0, TILE, TILE)
        drawSpeckles(ctx, rand, '#254a2b', 42, 9, 0.35)
        drawSpeckles(ctx, rand, '#6fa05d', 36, 5, 0.25)
        break
      case 'rock':
        ctx.fillStyle = '#7b7d82'
        ctx.fillRect(0, 0, TILE, TILE)
        drawSpeckles(ctx, rand, '#525459', 38, 10, 0.3)
        drawSpeckles(ctx, rand, '#b0b3b8', 32, 6, 0.25)
        break
      case 'snow':
        ctx.fillStyle = '#e7edf2'
        ctx.fillRect(0, 0, TILE, TILE)
        drawSpeckles(ctx, rand, '#cbd5e1', 35, 9, 0.28)
        drawSpeckles(ctx, rand, '#ffffff', 42, 4, 0.65)
        break
      case 'swamp':
        ctx.fillStyle = '#5d6b47'
        ctx.fillRect(0, 0, TILE, TILE)
        drawSpeckles(ctx, rand, '#39452a', 36, 10, 0.35)
        drawSpeckles(ctx, rand, '#879862', 28, 5, 0.28)
        break
      case 'road':
        ctx.fillStyle = '#9c6638'
        ctx.fillRect(0, 0, TILE, TILE)
        drawSpeckles(ctx, rand, '#704523', 45, 2.2, 0.3)
        break
      case 'land':
      default:
        ctx.fillStyle = '#98b46d'
        ctx.fillRect(0, 0, TILE, TILE)
        drawSpeckles(ctx, rand, '#759351', 38, 10, 0.24)
        drawSpeckles(ctx, rand, '#c5d896', 28, 6, 0.22)
        break
    }
  }

  patternCache.set(key, canvas)
  return canvas
}

export function getBrushSwatchDataUrl(
  brush: MapTerrainBrush,
  mode: MapStyleMode,
): string {
  const key = `${brush}:${mode}`
  const existing = swatchCache.get(key)
  if (existing) return existing
  const url = getBrushPatternCanvas(brush, mode).toDataURL('image/png')
  swatchCache.set(key, url)
  return url
}
