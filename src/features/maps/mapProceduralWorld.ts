import type {
  MapLandSculptStroke,
  MapLayerVisibility,
  MapPathItem,
  MapRegionLabel,
  MapStampItem,
  MapStyleMode,
  MapThemeBg,
  MapWorldPreset,
} from '@/types/studio'

export const DEFAULT_MAP_LAYERS: MapLayerVisibility = {
  parchment: true,
  landmass: true,
  biomes: true,
  paths: true,
  grid: true,
  stamps: true,
  labels: true,
  frame: true,
}

export interface WorldPresetMeta {
  id: MapWorldPreset
  label: string
  description: string
}

export const WORLD_PRESETS: ReadonlyArray<WorldPresetMeta> = [
  {
    id: 'continent',
    label: 'Continente',
    description: 'Grande massa continental cercada por oceanos e baías.',
  },
  {
    id: 'archipelago',
    label: 'Arquipélago',
    description: 'Cadeia orgânica de ilhas grandes e atóis.',
  },
  {
    id: 'twin-realms',
    label: 'Dois Reinos',
    description: 'Duas terras separadas por um estreito marítimo.',
  },
  {
    id: 'coast-bay',
    label: 'Costa & Baía',
    description: 'Litoral dramático com grande golfo central.',
  },
  {
    id: 'pangaea',
    label: 'Pangeia',
    description: 'Supercontinente vasto para impérios extensos.',
  },
  {
    id: 'none',
    label: 'Folha limpa',
    description: 'Pergaminho em branco para desenhar do zero.',
  },
]

const FIELD_W = 520
const FIELD_H = 330

function hash2D(ix: number, iy: number, seed: number): number {
  let n = ix * 374761393 + iy * 668265263 + seed * 1442695041
  n = (n ^ (n >> 13)) * 1274126177
  n = n ^ (n >> 16)
  return ((n >>> 0) % 100000) / 100000
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t)
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = smoothstep(x - ix)
  const fy = smoothstep(y - iy)
  const v00 = hash2D(ix, iy, seed)
  const v10 = hash2D(ix + 1, iy, seed)
  const v01 = hash2D(ix, iy + 1, seed)
  const v11 = hash2D(ix + 1, iy + 1, seed)
  const a = v00 + (v10 - v00) * fx
  const b = v01 + (v11 - v01) * fx
  return a + (b - a) * fy
}

export function fbm2D(x: number, y: number, seed: number, octaves = 4): number {
  let value = 0
  let amp = 0.5
  let freq = 1
  let norm = 0
  for (let i = 0; i < octaves; i += 1) {
    value += amp * valueNoise2D(x * freq, y * freq, seed + i * 97)
    norm += amp
    amp *= 0.5
    freq *= 2.02
  }
  return value / norm
}

function mulberry32(seed: number): () => number {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function computeLandField(
  canvasW: number,
  canvasH: number,
  preset: MapWorldPreset,
  seed: number,
  sculpts: MapLandSculptStroke[],
): Float32Array {
  const field = new Float32Array(FIELD_W * FIELD_H)
  const hasPreset = preset !== 'none'

  const rand = mulberry32(seed * 17 + 13)
  const islands =
    preset === 'archipelago'
      ? Array.from({ length: 7 }, (_, idx) => ({
          cx: 0.2 + rand() * 0.6,
          cy: 0.22 + rand() * 0.56,
          r: idx < 2 ? 0.22 : 0.12 + rand() * 0.1,
        }))
      : []

  for (let gy = 0; gy < FIELD_H; gy += 1) {
    const ny = gy / (FIELD_H - 1)
    for (let gx = 0; gx < FIELD_W; gx += 1) {
      const nx = gx / (FIELD_W - 1)
      let base = 0.0

      if (hasPreset) {
        const dx = (nx - 0.5) * 2
        const dy = (ny - 0.5) * 2
        const n = fbm2D(nx * 5.2, ny * 3.8, seed, 4)

        if (preset === 'continent') {
          const dist = Math.hypot(dx * 1.05, dy * 1.18)
          const falloff = Math.max(0, 1 - Math.pow(dist, 1.55))
          base = n * 0.72 + falloff * 0.52 - 0.24
        } else if (preset === 'pangaea') {
          const dist = Math.hypot(dx * 0.92, dy * 1.02)
          const falloff = Math.max(0, 1 - Math.pow(dist, 1.9))
          base = n * 0.55 + falloff * 0.65 - 0.18
        } else if (preset === 'twin-realms') {
          const dLeft = Math.hypot((nx - 0.27) * 2.55, (ny - 0.52) * 2.05)
          const dRight = Math.hypot((nx - 0.73) * 2.45, (ny - 0.48) * 2.05)
          const f = Math.max(0, 1 - Math.min(dLeft, dRight))
          base = n * 0.65 + f * 0.62 - 0.28
        } else if (preset === 'coast-bay') {
          const coastBias = 1.05 - nx * 0.92
          const bay = Math.exp(-Math.pow((nx - 0.56) / 0.22, 2) - Math.pow((ny - 0.54) / 0.25, 2))
          base = n * 0.58 + coastBias * 0.44 - bay * 0.48 - 0.14
        } else if (preset === 'archipelago') {
          let best = 0
          for (let i = 0; i < islands.length; i += 1) {
            const isl = islands[i]
            const d = Math.hypot((nx - isl.cx) / isl.r, (ny - isl.cy) / (isl.r * 1.18))
            best = Math.max(best, Math.max(0, 1 - d))
          }
          base = n * 0.58 + best * 0.62 - 0.34
        }

        // Keep clean margin inside ornate map border
        const edgeX = Math.min(nx, 1 - nx)
        const edgeY = Math.min(ny, 1 - ny)
        const edgeFade = Math.min(1, Math.min(edgeX, edgeY) / 0.08)
        base *= 0.3 + 0.7 * edgeFade
      }

      field[gy * FIELD_W + gx] = base
    }
  }

  // Apply user land sculpting strokes (raise / lower organic coastlines)
  if (sculpts.length > 0) {
    for (let s = 0; s < sculpts.length; s += 1) {
      const st = sculpts[s]
      const radX = (st.size / canvasW) * FIELD_W * 0.68
      const radY = (st.size / canvasH) * FIELD_H * 0.68
      const rCeilX = Math.ceil(radX) + 1
      const rCeilY = Math.ceil(radY) + 1
      const sign = st.mode === 'raise' ? 1 : -1

      for (let i = 0; i < st.points.length; i += 2) {
        const px = (st.points[i] / canvasW) * (FIELD_W - 1)
        const py = (st.points[i + 1] / canvasH) * (FIELD_H - 1)
        const x0 = Math.max(0, Math.floor(px - rCeilX))
        const x1 = Math.min(FIELD_W - 1, Math.ceil(px + rCeilX))
        const y0 = Math.max(0, Math.floor(py - rCeilY))
        const y1 = Math.min(FIELD_H - 1, Math.ceil(py + rCeilY))

        for (let gy = y0; gy <= y1; gy += 1) {
          for (let gx = x0; gx <= x1; gx += 1) {
            const d = Math.hypot((gx - px) / Math.max(1, radX), (gy - py) / Math.max(1, radY))
            if (d < 1) {
              const jitter = 0.75 + 0.5 * fbm2D(gx * 0.14, gy * 0.14, seed + 511, 2)
              const fall = (1 - d) * (1 - d) * 0.68 * jitter
              const idx = gy * FIELD_W + gx
              if (sign > 0) {
                field[idx] = Math.max(field[idx], 0.52 + fall * 0.35)
              } else {
                field[idx] = Math.min(field[idx], 0.44 - fall * 0.45)
              }
            }
          }
        }
      }
    }
  }

  return field
}

function getThemeColors(themeBg: MapThemeBg, styleMode: MapStyleMode) {
  if (themeBg === 'mar-profundo') {
    return {
      paper: '#1b4965',
      washA: '#13374f',
      washB: '#286485',
      rhumb: 'rgba(186, 230, 253, 0.08)',
      vignette: 'rgba(6, 18, 28, 0.52)',
      landLow: styleMode === 'ink' ? '#d8c8a2' : '#c8be96',
      landHigh: styleMode === 'ink' ? '#eadec0' : '#dfd4ad',
      coastInk: '#1c2a33',
      shallowWater: 'rgba(103, 188, 212, 0.32)',
      ripple: 'rgba(202, 240, 248, 0.28)',
    }
  }
  if (themeBg === 'noite-estelar') {
    return {
      paper: '#131826',
      washA: '#0b0e17',
      washB: '#1f2840',
      rhumb: 'rgba(226, 232, 240, 0.06)',
      vignette: 'rgba(2, 4, 10, 0.62)',
      landLow: styleMode === 'ink' ? '#434b5c' : '#2f3d3e',
      landHigh: styleMode === 'ink' ? '#5c6578' : '#4a5a52',
      coastInk: '#94a3b8',
      shallowWater: 'rgba(94, 129, 172, 0.24)',
      ripple: 'rgba(148, 163, 184, 0.24)',
    }
  }
  if (themeBg === 'papel-limpo') {
    return {
      paper: '#faf7f0',
      washA: '#f2ece0',
      washB: '#e8e0cf',
      rhumb: 'rgba(70, 56, 38, 0.055)',
      vignette: 'rgba(120, 104, 78, 0.14)',
      landLow: styleMode === 'ink' ? '#efe7d5' : '#cfd9b8',
      landHigh: styleMode === 'ink' ? '#f8f2e4' : '#e4ebd0',
      coastInk: '#3d3020',
      shallowWater: styleMode === 'ink' ? 'rgba(140, 122, 92, 0.16)' : 'rgba(95, 168, 200, 0.28)',
      ripple: styleMode === 'ink' ? 'rgba(90, 74, 52, 0.22)' : 'rgba(59, 130, 166, 0.28)',
    }
  }
  // pergaminho (default)
  return {
    paper: '#efe3c6',
    washA: '#e2d0a8',
    washB: '#f6eed9',
    rhumb: 'rgba(84, 62, 34, 0.075)',
    vignette: 'rgba(78, 52, 24, 0.28)',
    landLow: styleMode === 'ink' ? '#e7d7b2' : '#c9c297',
    landHigh: styleMode === 'ink' ? '#f2e6c9' : '#dfd4ad',
    coastInk: '#3e2d1b',
    shallowWater: styleMode === 'ink' ? 'rgba(110, 88, 58, 0.18)' : 'rgba(74, 152, 174, 0.34)',
    ripple: styleMode === 'ink' ? 'rgba(78, 58, 34, 0.24)' : 'rgba(46, 114, 140, 0.3)',
  }
}

export function renderPaperBackdrop(
  canvas: HTMLCanvasElement,
  themeBg: MapThemeBg,
  styleMode: MapStyleMode,
  visible: boolean,
): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  if (!visible) return

  const c = getThemeColors(themeBg, styleMode)
  ctx.fillStyle = c.paper
  ctx.fillRect(0, 0, w, h)

  // Soft watercolor mottling washes
  const rand = mulberry32(42 + themeBg.length * 13)
  for (let i = 0; i < 14; i += 1) {
    const cx = rand() * w
    const cy = rand() * h
    const r = 110 + rand() * 240
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    grad.addColorStop(0, i % 2 === 0 ? c.washA : c.washB)
    grad.addColorStop(1, 'transparent')
    ctx.globalAlpha = 0.26
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  // Subtle parchment grain specks
  ctx.fillStyle = themeBg === 'noite-estelar' ? '#ffffff' : '#5e4528'
  ctx.globalAlpha = themeBg === 'noite-estelar' ? 0.14 : 0.045
  for (let i = 0; i < 900; i += 1) {
    const x = rand() * w
    const y = rand() * h
    ctx.fillRect(x, y, rand() * 1.8, rand() * 1.8)
  }
  ctx.globalAlpha = 1

  // Antique compass rhumb lines radiating across ocean
  const originX = w - 92
  const originY = 92
  ctx.save()
  ctx.strokeStyle = c.rhumb
  ctx.lineWidth = 1
  for (let i = 0; i < 16; i += 1) {
    const ang = (i * Math.PI) / 8
    ctx.beginPath()
    ctx.moveTo(originX, originY)
    ctx.lineTo(originX + Math.cos(ang) * w * 1.4, originY + Math.sin(ang) * w * 1.4)
    ctx.stroke()
  }
  ctx.restore()

  // Edge vignette
  const vig = ctx.createRadialGradient(
    w * 0.5,
    h * 0.5,
    Math.min(w, h) * 0.34,
    w * 0.5,
    h * 0.5,
    Math.hypot(w, h) * 0.55,
  )
  vig.addColorStop(0, 'transparent')
  vig.addColorStop(1, c.vignette)
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, w, h)
}

function parseRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const n = parseInt(clean, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function parseRgba(rgba: string): [number, number, number, number] {
  const m = rgba.match(/[\d.]+/g)
  if (!m || m.length < 3) return [90, 150, 175, 0.3]
  return [Number(m[0]), Number(m[1]), Number(m[2]), m[3] !== undefined ? Number(m[3]) : 1]
}

export function renderLandmassCanvas(
  canvas: HTMLCanvasElement,
  maskCanvas: HTMLCanvasElement,
  preset: MapWorldPreset,
  seed: number,
  sculpts: MapLandSculptStroke[],
  themeBg: MapThemeBg,
  styleMode: MapStyleMode,
  visible: boolean,
): boolean {
  const ctx = canvas.getContext('2d')
  const mCtx = maskCanvas.getContext('2d')
  if (!ctx || !mCtx) return false

  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  mCtx.clearRect(0, 0, w, h)

  if (preset === 'none' && sculpts.length === 0) return false
  if (!visible) return true

  const field = computeLandField(w, h, preset, seed, sculpts)
  const c = getThemeColors(themeBg, styleMode)
  const low = parseRgb(c.landLow)
  const high = parseRgb(c.landHigh)
  const ink = parseRgb(c.coastInk)
  const shallow = parseRgba(c.shallowWater)
  const rip = parseRgba(c.ripple)

  const off = document.createElement('canvas')
  off.width = FIELD_W
  off.height = FIELD_H
  const oCtx = off.getContext('2d')
  if (!oCtx) return false

  const offMask = document.createElement('canvas')
  offMask.width = FIELD_W
  offMask.height = FIELD_H
  const omCtx = offMask.getContext('2d')
  if (!omCtx) return false

  const img = oCtx.createImageData(FIELD_W, FIELD_H)
  const mImg = omCtx.createImageData(FIELD_W, FIELD_H)
  const d = img.data
  const md = mImg.data
  const thresh = 0.5

  for (let y = 0; y < FIELD_H; y += 1) {
    for (let x = 0; x < FIELD_W; x += 1) {
      const idx = y * FIELD_W + x
      const val = field[idx]
      const p = idx * 4

      if (val >= thresh) {
        // Landmass
        const elev = Math.min(1, (val - thresh) / 0.42)
        const isCoast =
          x === 0 ||
          x === FIELD_W - 1 ||
          y === 0 ||
          y === FIELD_H - 1 ||
          field[idx - 1] < thresh ||
          field[idx + 1] < thresh ||
          field[idx - FIELD_W] < thresh ||
          field[idx + FIELD_W] < thresh

        if (isCoast) {
          d[p] = ink[0]
          d[p + 1] = ink[1]
          d[p + 2] = ink[2]
          d[p + 3] = 240
        } else {
          const isNearCoast = elev < 0.045
          const innerShadow = isNearCoast ? 0.94 : 1
          d[p] = Math.round((low[0] + (high[0] - low[0]) * elev) * innerShadow)
          d[p + 1] = Math.round((low[1] + (high[1] - low[1]) * elev) * innerShadow)
          d[p + 2] = Math.round((low[2] + (high[2] - low[2]) * elev) * innerShadow)
          d[p + 3] = 255
        }
        md[p] = 255
        md[p + 1] = 255
        md[p + 2] = 255
        md[p + 3] = 255
      } else if (val >= thresh - 0.14) {
        // Shallow coastal water glow + 2 antique ripple contour rings
        const distNorm = (thresh - val) / 0.14
        const isRipple =
          (distNorm > 0.24 && distNorm < 0.285) ||
          (distNorm > 0.56 && distNorm < 0.595)

        if (isRipple) {
          d[p] = rip[0]
          d[p + 1] = rip[1]
          d[p + 2] = rip[2]
          d[p + 3] = Math.round(rip[3] * 255 * (1 - distNorm * 0.45))
        } else {
          d[p] = shallow[0]
          d[p + 1] = shallow[1]
          d[p + 2] = shallow[2]
          d[p + 3] = Math.round(shallow[3] * 255 * (1 - distNorm))
        }
      }
    }
  }

  oCtx.putImageData(img, 0, 0)
  omCtx.putImageData(mImg, 0, 0)

  ctx.imageSmoothingEnabled = true
  ctx.drawImage(off, 0, 0, w, h)
  mCtx.imageSmoothingEnabled = true
  mCtx.drawImage(offMask, 0, 0, w, h)
  return true
}

export function generateStarterFeatures(
  canvasW: number,
  canvasH: number,
  preset: MapWorldPreset,
  seed: number,
): {
  stamps: MapStampItem[]
  paths: MapPathItem[]
  labels: MapRegionLabel[]
} {
  if (preset === 'none') {
    return { stamps: [], paths: [], labels: [] }
  }

  const field = computeLandField(canvasW, canvasH, preset, seed, [])
  const rand = mulberry32(seed * 31 + 7)
  const stamps: MapStampItem[] = []
  const paths: MapPathItem[] = []
  const labels: MapRegionLabel[] = []

  const isFar = (x: number, y: number, minDist: number) =>
    stamps.every((s) => Math.hypot(s.x - x, s.y - y) >= minDist)

  // Sample mountain peaks
  const peaks: Array<{ x: number; y: number; h: number }> = []
  const plains: Array<{ x: number; y: number; h: number }> = []

  for (let gy = 14; gy < FIELD_H - 14; gy += 4) {
    for (let gx = 16; gx < FIELD_W - 16; gx += 4) {
      const hVal = field[gy * FIELD_W + gx]
      const cx = Math.round((gx / (FIELD_W - 1)) * canvasW)
      const cy = Math.round((gy / (FIELD_H - 1)) * canvasH)
      if (hVal >= 0.72) peaks.push({ x: cx, y: cy, h: hVal })
      else if (hVal >= 0.54 && hVal < 0.68) plains.push({ x: cx, y: cy, h: hVal })
    }
  }

  peaks.sort((a, b) => b.h - a.h)

  // Place mountains along ridge
  for (let i = 0; i < peaks.length && stamps.length < 7; i += 1) {
    const p = peaks[i]
    if (isFar(p.x, p.y, 68)) {
      stamps.push({
        id: `stp_gen_m_${i}`,
        kind: i === 0 ? 'peak' : i % 3 === 0 ? 'volcano' : 'mountain',
        label: i === 0 ? 'Monte Alto' : '',
        x: p.x,
        y: p.y,
        scale: Number((0.78 + rand() * 0.28).toFixed(2)),
      })
    }
  }

  // Place 1–2 downhill rivers starting from high points
  for (let r = 0; r < Math.min(2, peaks.length); r += 1) {
    const start = peaks[r * 3] ?? peaks[0]
    let gx = Math.round((start.x / canvasW) * (FIELD_W - 1))
    let gy = Math.round((start.y / canvasH) * (FIELD_H - 1))
    const pts: number[] = []
    for (let step = 0; step < 34; step += 1) {
      pts.push(Math.round((gx / (FIELD_W - 1)) * canvasW))
      pts.push(Math.round((gy / (FIELD_H - 1)) * canvasH))
      if (field[gy * FIELD_W + gx] < 0.49) break
      let bestX = gx
      let bestY = gy
      let bestH = field[gy * FIELD_W + gx]
      for (let oy = -2; oy <= 2; oy += 1) {
        for (let ox = -2; ox <= 2; ox += 1) {
          const nx = gx + ox
          const ny = gy + oy
          if (nx < 2 || nx >= FIELD_W - 2 || ny < 2 || ny >= FIELD_H - 2) continue
          const nh = field[ny * FIELD_W + nx] + (rand() - 0.5) * 0.03
          if (nh < bestH) {
            bestH = nh
            bestX = nx
            bestY = ny
          }
        }
      }
      if (bestX === gx && bestY === gy) break
      gx = bestX
      gy = bestY
    }
    if (pts.length >= 10) {
      paths.push({
        id: `pth_gen_r_${r}`,
        kind: 'river',
        points: pts,
        width: 3.5,
      })
    }
  }

  // Place forests in plains
  for (let i = 0; i < 45 && stamps.length < 15; i += 1) {
    if (plains.length === 0) break
    const p = plains[Math.floor(rand() * plains.length)]
    if (isFar(p.x, p.y, 72)) {
      stamps.push({
        id: `stp_gen_f_${i}`,
        kind: i % 2 === 0 ? 'pine-forest' : 'forest',
        label: '',
        x: p.x,
        y: p.y,
        scale: Number((0.72 + rand() * 0.28).toFixed(2)),
      })
    }
  }

  // Place 1 capital + 2 cities/villages
  const cityNames = ['Aurélia', 'Porto Cinza', 'Vila Alta']
  let cityCount = 0
  for (let i = 0; i < 60 && cityCount < 3; i += 1) {
    if (plains.length === 0) break
    const p = plains[Math.floor(rand() * plains.length)]
    if (isFar(p.x, p.y, 130)) {
      stamps.push({
        id: `stp_gen_c_${cityCount}`,
        kind: cityCount === 0 ? 'capital' : cityCount === 1 ? 'city' : 'village',
        label: cityNames[cityCount],
        x: p.x,
        y: p.y,
        scale: cityCount === 0 ? 1.0 : 0.85,
      })
      cityCount += 1
    }
  }

  // Starter sea + region label
  labels.push({
    id: `lbl_gen_sea`,
    text: 'MAR DE VIDRO',
    x: 96,
    y: canvasH - 125,
    rotation: -6,
    fontSize: 20,
    variant: 'sea',
    preset: 'sea',
    letterSpacing: 5,
  })
  if (plains.length > 0) {
    const mid = plains[Math.floor(plains.length / 2)]
    labels.push({
      id: `lbl_gen_reg`,
      text: 'TERRAS ANTIGAS',
      x: Math.max(120, Math.min(canvasW - 260, mid.x - 90)),
      y: Math.max(100, Math.min(canvasH - 180, mid.y - 40)),
      rotation: 0,
      fontSize: 24,
      variant: 'region',
      preset: 'kingdom',
      letterSpacing: 4,
    })
  }

  return { stamps, paths, labels }
}
