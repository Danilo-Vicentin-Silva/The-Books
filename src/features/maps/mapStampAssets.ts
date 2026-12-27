import type { MapStampKind, MapStyleMode, MapTerrainBrush } from '@/types/studio'

export type MapStampCategory =
  | 'montanhas'
  | 'florestas'
  | 'assentamentos'
  | 'estruturas'
  | 'mar'
  | 'simbolos'

export const MAP_STAMP_CATEGORIES: ReadonlyArray<{
  id: MapStampCategory
  label: string
}> = [
  { id: 'montanhas', label: 'Montanhas' },
  { id: 'florestas', label: 'Florestas' },
  { id: 'assentamentos', label: 'Assentamentos' },
  { id: 'estruturas', label: 'Estruturas' },
  { id: 'mar', label: 'Mar & Criaturas' },
  { id: 'simbolos', label: 'Símbolos & Marcos' },
]

export const MAP_STAMP_META: Record<
  MapStampKind,
  { label: string; category: MapStampCategory }
> = {
  mountain: { label: 'Cordilheira', category: 'montanhas' },
  peak: { label: 'Pico Nevado', category: 'montanhas' },
  volcano: { label: 'Vulcão', category: 'montanhas' },
  hills: { label: 'Colinas', category: 'montanhas' },
  crater: { label: 'Cratera', category: 'montanhas' },
  forest: { label: 'Floresta', category: 'florestas' },
  'pine-forest': { label: 'Pinheiros', category: 'florestas' },
  'oak-tree': { label: 'Carvalho', category: 'florestas' },
  'dead-trees': { label: 'Bosque Seco', category: 'florestas' },
  reeds: { label: 'Pântano/Juncos', category: 'florestas' },
  capital: { label: 'Capital', category: 'assentamentos' },
  city: { label: 'Cidade', category: 'assentamentos' },
  village: { label: 'Vila', category: 'assentamentos' },
  castle: { label: 'Castelo', category: 'assentamentos' },
  camp: { label: 'Acampamento', category: 'assentamentos' },
  tower: { label: 'Torre', category: 'estruturas' },
  ruins: { label: 'Ruínas', category: 'estruturas' },
  port: { label: 'Porto', category: 'estruturas' },
  bridge: { label: 'Ponte', category: 'estruturas' },
  temple: { label: 'Templo', category: 'estruturas' },
  lighthouse: { label: 'Farol', category: 'estruturas' },
  wall: { label: 'Muralha', category: 'estruturas' },
  mine: { label: 'Mina', category: 'estruturas' },
  ship: { label: 'Caravela', category: 'mar' },
  'sea-monster': { label: 'Serpente', category: 'mar' },
  dragon: { label: 'Dragão', category: 'mar' },
  waterfall: { label: 'Cachoeira', category: 'mar' },
  'compass-mark': { label: 'Marco', category: 'simbolos' },
  obelisk: { label: 'Obelisco', category: 'simbolos' },
  skull: { label: 'Perigo', category: 'simbolos' },
}

export const MAP_TERRAIN_PALETTE: Record<
  MapStyleMode,
  Partial<Record<MapTerrainBrush, { label: string; color: string; opacity: number }>>
> = {
  ink: {
    land: { label: 'Continente', color: '#dfd0af', opacity: 0.92 },
    water: { label: 'Água', color: '#b7b9a8', opacity: 0.68 },
    forest: { label: 'Floresta', color: '#9c8f73', opacity: 0.55 },
    desert: { label: 'Deserto', color: '#d6bc88', opacity: 0.65 },
    road: { label: 'Estrada', color: '#5c4228', opacity: 0.85 },
  },
  color: {
    land: { label: 'Continente', color: '#96b36e', opacity: 0.94 },
    water: { label: 'Água', color: '#3b82a6', opacity: 0.82 },
    forest: { label: 'Floresta', color: '#3d7047', opacity: 0.78 },
    desert: { label: 'Deserto', color: '#dfc07a', opacity: 0.88 },
    road: { label: 'Estrada', color: '#9c6638', opacity: 0.9 },
  },
}

function buildStampSvg(kind: MapStampKind, mode: MapStyleMode): string {
  const ink = mode === 'ink'
  const stroke = ink ? '#2d2116' : '#2c2219'
  const fillLight = ink ? '#efe3c6' : '#f2ead9'

  switch (kind) {
    case 'dragon':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M18 48 Q24 22 44 26 Q38 14 26 12 Q42 8 52 22 Q64 16 74 10 Q66 26 58 32 Q72 34 80 44 Q64 42 54 48 Q44 60 28 56 Q38 50 38 42 Q26 46 18 48 Z" fill="${ink ? '#4a3726' : '#8f2d2d'}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M52 26 Q58 32 62 40" fill="none" stroke="${ink ? '#efe3c6' : '#f4a261'}" stroke-width="1.4" opacity=".65"/>
        <circle cx="67" cy="20" r="1.5" fill="${ink ? '#efe3c6' : '#fef08a'}"/>
      </svg>`
    case 'camp':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M16 58 L38 22 L60 58 Z" fill="${fillLight}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M38 22 L38 58 M31 58 L38 42 L45 58" fill="${stroke}" stroke="${stroke}" stroke-width="1.6"/>
        <path d="M62 56 Q68 42 74 56 Z" fill="${ink ? '#8c4a2f' : '#ea580c'}" stroke="${stroke}" stroke-width="1.6"/>
        <path d="M58 58 H78" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`
    case 'mine':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M12 60 L38 18 L66 24 L84 60 Z" fill="${ink ? '#dfd0af' : '#6f7378'}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M34 60 V36 H62 V60 Z" fill="#1e1b18" stroke="${ink ? '#6e4e2d' : '#7f4f24'}" stroke-width="4"/>
        <path d="M40 60 H56" stroke="${ink ? '#9c8f73' : '#b08968'}" stroke-width="3"/>
      </svg>`
    case 'temple':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M14 28 L48 10 L82 28 Z" fill="${fillLight}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="20" y="28" width="56" height="5" fill="${fillLight}" stroke="${stroke}" stroke-width="1.8"/>
        <g fill="${fillLight}" stroke="${stroke}" stroke-width="1.8">
          <rect x="24" y="33" width="7" height="22"/>
          <rect x="38" y="33" width="7" height="22"/>
          <rect x="52" y="33" width="7" height="22"/>
          <rect x="66" y="33" width="7" height="22"/>
        </g>
        <rect x="16" y="55" width="64" height="6" fill="${ink ? '#d6c49e' : '#cbd5e1'}" stroke="${stroke}" stroke-width="2"/>
      </svg>`
    case 'lighthouse':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M38 60 L42 24 H54 L58 60 Z" fill="${fillLight}" stroke="${stroke}" stroke-width="2"/>
        <path d="M40 44 H56 L55 34 H41 Z" fill="${ink ? '#5c4b3b' : '#b91c1c'}"/>
        <rect x="40" y="14" width="16" height="10" fill="${ink ? '#efe3c6' : '#fef08a'}" stroke="${stroke}" stroke-width="2"/>
        <path d="M36 14 L48 4 L60 14 Z" fill="${ink ? '#2d2116' : '#7f1d1d'}" stroke="${stroke}" stroke-width="1.8"/>
        <path d="M58 18 L86 8 M58 20 L86 28" stroke="${ink ? '#8c4a2f' : '#facc15'}" stroke-width="2" opacity=".65"/>
      </svg>`
    case 'wall':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M8 58 V30 H18 V36 H28 V30 H38 V36 H48 V30 H58 V36 H68 V30 H78 V36 H88 V58 Z" fill="${ink ? '#dfd0af' : '#a8a29e'}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
        <path d="M8 46 H88 M24 36 V46 M48 36 V46 M72 36 V46 M36 46 V58 M60 46 V58" stroke="${stroke}" stroke-width="1.3" opacity=".5"/>
      </svg>`
    case 'waterfall':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M10 56 L22 18 H74 L86 56 Z" fill="${ink ? '#cbbba0' : '#64748b'}" stroke="${stroke}" stroke-width="2"/>
        <rect x="34" y="18" width="28" height="38" fill="${ink ? '#e8f0ec' : '#38bdf8'}" stroke="${stroke}" stroke-width="1.5"/>
        <path d="M40 22 V52 M48 20 V54 M56 22 V52" stroke="#ffffff" stroke-width="2" opacity=".75"/>
        <ellipse cx="48" cy="58" rx="28" ry="5" fill="${ink ? '#d8e0dc' : '#bae6fd'}" opacity=".85"/>
      </svg>`
    case 'reeds':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <ellipse cx="48" cy="56" rx="34" ry="8" fill="${ink ? '#b9b6a3' : '#4a7c64'}" opacity=".45"/>
        <g stroke="${ink ? '#2d2116' : '#3f6212'}" stroke-width="2.4" stroke-linecap="round">
          <path d="M30 56 Q28 36 22 22 M40 56 Q42 32 38 14 M54 56 Q52 34 58 16 M66 56 Q68 38 74 24"/>
        </g>
        <g fill="${ink ? '#5c4228' : '#713f12'}">
          <rect x="35" y="18" width="5" height="12" rx="2.5"/>
          <rect x="54" y="20" width="5" height="12" rx="2.5"/>
        </g>
      </svg>`
    case 'crater':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <ellipse cx="48" cy="38" rx="34" ry="18" fill="${ink ? '#dfd0af' : '#9c8f7e'}" stroke="${stroke}" stroke-width="2.4"/>
        <ellipse cx="48" cy="40" rx="24" ry="11" fill="${ink ? '#b5a486' : '#57534e'}" stroke="${stroke}" stroke-width="1.6"/>
        <path d="M24 38 Q48 26 72 38" fill="none" stroke="${ink ? '#2d2116' : '#292524'}" stroke-width="2" opacity=".45"/>
      </svg>`
    case 'obelisk':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M40 60 L43 18 L48 8 L53 18 L56 60 Z" fill="${ink ? '#d8c8a8' : '#475569'}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
        <line x1="48" y1="8" x2="48" y2="60" stroke="${ink ? '#2d2116' : '#38bdf8'}" stroke-width="1.4" opacity=".65"/>
        <rect x="32" y="58" width="32" height="5" fill="${ink ? '#baa682' : '#334155'}" stroke="${stroke}" stroke-width="1.8"/>
      </svg>`
    case 'peak':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M18 62 L48 8 L78 62 Z" fill="${ink ? '#efe3c6' : '#6f8091'}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M48 8 L60 30 L49 26 L41 32 L36 28 Z" fill="${ink ? '#fffdf8' : '#ffffff'}"/>
        <path d="M48 8 L78 62 L52 62 Z" fill="${ink ? '#2d2116' : '#334155'}" opacity=".26"/>
      </svg>`
    case 'volcano':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M12 62 L38 22 H58 L84 62 Z" fill="${ink ? '#dfd0af' : '#574c45'}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M38 22 L43 34 L48 26 L53 36 L58 22 Z" fill="${ink ? '#8c4a2f' : '#ea580c'}"/>
        <path d="M44 16 Q40 8 49 5 Q58 2 62 10" fill="none" stroke="${ink ? '#5c4b3b' : '#94a3b8'}" stroke-width="3" stroke-linecap="round" opacity=".7"/>
      </svg>`
    case 'hills':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M10 56 Q28 28 50 56" fill="${ink ? '#e8dab8' : '#8da865'}" stroke="${stroke}" stroke-width="2.2"/>
        <path d="M38 58 Q60 22 86 58" fill="${ink ? '#dfd0af' : '#73944c'}" stroke="${stroke}" stroke-width="2.2"/>
        <path d="M22 52 H74" stroke="${stroke}" stroke-width="1.4" opacity=".45"/>
      </svg>`
    case 'pine-forest':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <g stroke="${stroke}" stroke-width="1.9" stroke-linejoin="round">
          <path d="M24 58 V48 M12 48 L24 26 L36 48 Z M16 34 L24 16 L32 34 Z" fill="${ink ? '#e8dab8' : '#2d6a4f'}"/>
          <path d="M72 58 V48 M60 48 L72 26 L84 48 Z M64 34 L72 16 L80 34 Z" fill="${ink ? '#e8dab8' : '#2d6a4f'}"/>
          <path d="M48 62 V50 M34 50 L48 22 L62 50 Z M38 35 L48 12 L58 35 Z" fill="${ink ? '#d8c7a2' : '#1b4332'}"/>
        </g>
      </svg>`
    case 'oak-tree':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M44 62 V40 H52 V62 Z" fill="${ink ? '#b8a27c' : '#6c492c'}" stroke="${stroke}" stroke-width="2"/>
        <circle cx="36" cy="34" r="14" fill="${ink ? '#e8dab8' : '#588157'}" stroke="${stroke}" stroke-width="2"/>
        <circle cx="60" cy="34" r="14" fill="${ink ? '#e8dab8' : '#588157'}" stroke="${stroke}" stroke-width="2"/>
        <circle cx="48" cy="22" r="16" fill="${ink ? '#efe3c6' : '#3a5a40'}" stroke="${stroke}" stroke-width="2"/>
      </svg>`
    case 'dead-trees':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <g stroke="${ink ? '#2d2116' : '#4a3d33'}" stroke-width="2.6" stroke-linecap="round" fill="none">
          <path d="M32 60 V26 M32 38 L22 28 M32 32 L40 22 M32 26 L28 16"/>
          <path d="M62 60 V20 M62 36 L52 24 M62 30 L74 20 M62 20 L66 10"/>
        </g>
        <path d="M16 61 H80" stroke="${stroke}" stroke-width="1.8"/>
      </svg>`
    case 'castle':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <g fill="${fillLight}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round">
          <rect x="22" y="34" width="52" height="28"/>
          <rect x="14" y="20" width="16" height="42"/>
          <rect x="66" y="20" width="16" height="42"/>
          <path d="M14 20 H18 V15 H22 V20 H26 V15 H30 V20"/>
          <path d="M66 20 H70 V15 H74 V20 H78 V15 H82 V20"/>
          <rect x="38" y="16" width="20" height="46"/>
          <path d="M36 16 L48 4 L60 16 Z" fill="${ink ? '#dfd0af' : '#9c2f2f'}"/>
        </g>
        <path d="M43 62 V48 Q48 41 53 48 V62 Z" fill="${stroke}"/>
      </svg>`
    case 'tower':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M38 62 L41 24 H55 L58 62 Z" fill="${fillLight}" stroke="${stroke}" stroke-width="2.2"/>
        <path d="M34 24 L48 6 L62 24 Z" fill="${ink ? '#d6c49e' : '#3b5170'}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="45" y="34" width="6" height="9" rx="3" fill="${stroke}"/>
        <path d="M24 62 H72" stroke="${stroke}" stroke-width="2"/>
      </svg>`
    case 'port':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <g stroke="${ink ? '#2d2116' : '#1d3557'}" stroke-width="3.2" fill="none" stroke-linecap="round">
          <circle cx="48" cy="18" r="6"/>
          <path d="M48 24 V56 M34 32 H62 M26 42 Q28 58 48 58 Q68 58 70 42"/>
        </g>
      </svg>`
    case 'bridge':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M10 46 H86 V54 H72 V44 Q48 26 24 44 V54 H10 Z" fill="${ink ? '#e5d5b5' : '#a99985'}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M10 34 Q48 22 86 34" fill="none" stroke="${stroke}" stroke-width="2.4"/>
        <path d="M22 31 V44 M48 27 V36 M74 31 V44" stroke="${stroke}" stroke-width="1.8"/>
      </svg>`
    case 'ship':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M18 46 H78 L70 58 H28 Z" fill="${ink ? '#d8c5a0' : '#7f4f24'}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
        <path d="M48 12 V46" stroke="${stroke}" stroke-width="2.5"/>
        <path d="M48 16 Q68 24 66 40 H48 Z" fill="${ink ? '#faf4e6' : '#f8f9fa'}" stroke="${stroke}" stroke-width="1.8"/>
        <path d="M46 20 Q32 26 32 39 H46 Z" fill="${ink ? '#efe3c6' : '#e9ecef'}" stroke="${stroke}" stroke-width="1.8"/>
        <path d="M14 60 Q28 55 42 60 T70 60 T84 60" fill="none" stroke="${ink ? '#3b3226' : '#1d4ed8'}" stroke-width="2" opacity=".7"/>
      </svg>`
    case 'sea-monster':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M16 52 Q26 28 36 52 Q48 18 60 52 Q70 30 82 42" fill="none" stroke="${ink ? '#2d2116' : '#1e6091'}" stroke-width="7" stroke-linecap="round"/>
        <path d="M16 52 Q26 28 36 52 Q48 18 60 52 Q70 30 82 42" fill="none" stroke="${ink ? '#efe3c6' : '#52b69a'}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="78" cy="36" r="2.2" fill="${stroke}"/>
      </svg>`
    case 'compass-mark':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <circle cx="48" cy="36" r="22" fill="none" stroke="${stroke}" stroke-width="2"/>
        <polygon points="48,10 53,31 74,36 53,41 48,62 43,41 22,36 43,31" fill="${ink ? '#2d2116' : '#d4af37'}" stroke="${stroke}" stroke-width="1.5"/>
      </svg>`
    case 'skull':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M30 34 A18 18 0 1 1 66 34 C66 44 60 48 58 54 H38 C36 48 30 44 30 34 Z" fill="${fillLight}" stroke="${stroke}" stroke-width="2.2"/>
        <circle cx="41" cy="34" r="4.5" fill="${stroke}"/>
        <circle cx="55" cy="34" r="4.5" fill="${stroke}"/>
        <path d="M44 46 V52 M52 46 V52" stroke="${stroke}" stroke-width="2"/>
      </svg>`
    case 'capital':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <g stroke="${stroke}" stroke-width="2" stroke-linejoin="round">
          <path d="M12 60 L12 36 L22 36 L22 24 L34 24 L34 16 L48 6 L62 16 L62 24 L74 24 L74 36 L84 36 L84 60 Z" fill="${fillLight}"/>
          ${!ink ? '<path d="M32 16 L48 4 L64 16 Z" fill="#9c2f2f"/>' : ''}
          <path d="M38 60 V43 Q48 34 58 43 V60 Z" fill="${ink ? '#2d2116' : '#4f3524'}"/>
        </g>
        <polygon points="48,1 51,9 59,9 52,14 55,22 48,17 41,22 44,14 37,9 45,9" fill="${ink ? '#8c4a2f' : '#d4af37'}" stroke="${stroke}" stroke-width="1.2"/>
      </svg>`
    case 'village':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <g stroke="${stroke}" stroke-width="2" stroke-linejoin="round">
          <rect x="20" y="42" width="22" height="18" fill="${fillLight}"/>
          <path d="M16 42 L31 28 L46 42 Z" fill="${ink ? '#dfd0af' : '#a87038'}"/>
          <rect x="52" y="38" width="24" height="22" fill="${fillLight}"/>
          <path d="M48 38 L64 22 L80 38 Z" fill="${ink ? '#dfd0af' : '#8f5c2d'}"/>
        </g>
        <rect x="28" y="50" width="6" height="10" fill="${stroke}"/>
        <rect x="61" y="48" width="6" height="12" fill="${stroke}"/>
      </svg>`
    case 'mountain':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M12 60 L38 18 L58 60 Z" fill="${ink ? '#efe3c6' : '#6f8091'}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        ${!ink ? '<path d="M38 18 L46 31 L36 29 L30 33 Z" fill="#f4f8fc"/>' : ''}
        <path d="M38 60 L62 12 L86 60 Z" fill="${ink ? '#efe3c6' : '#7c8ea0'}" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round"/>
        ${!ink ? '<path d="M62 12 L72 30 L64 26 L56 32 L52 28 Z" fill="#ffffff"/>' : ''}
        <path d="M62 12 L86 60 L68 60 Z" fill="${ink ? '#2d2116' : '#415161'}" opacity=".3"/>
      </svg>`
    case 'forest':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <path d="M26 57 V46 M70 57 V46 M48 61 V48" stroke="${ink ? '#2d2116' : '#5c3e26'}" stroke-width="4" stroke-linecap="round"/>
        <path d="M14 48 L26 24 L38 48 Z M17 36 L26 16 L35 36 Z" fill="${ink ? '#e8dab8' : '#2f6e3e'}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M58 48 L70 24 L82 48 Z M61 36 L70 16 L79 36 Z" fill="${ink ? '#e8dab8' : '#3a7d44'}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M33 50 L48 20 L63 50 Z M36 36 L48 12 L60 36 Z" fill="${ink ? '#dfd0ae' : '#245c34'}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
      </svg>`
    case 'city':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <g stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round">
          <rect x="20" y="34" width="56" height="26" fill="${fillLight}"/>
          <rect x="16" y="24" width="16" height="36" fill="${fillLight}"/>
          <rect x="64" y="24" width="16" height="36" fill="${fillLight}"/>
          <rect x="38" y="18" width="20" height="42" fill="${fillLight}"/>
          <path d="M14 24 L24 12 L34 24 Z M62 24 L72 12 L82 24 Z M35 18 L48 4 L61 18 Z" fill="${ink ? '#dfd0af' : '#b34d36'}"/>
        </g>
        <path d="M44 60 V48 Q48 42 52 48 V60 Z" fill="${stroke}"/>
      </svg>`
    case 'ruins':
    default:
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">
        <g fill="${ink ? '#efe3c6' : '#9b9e96'}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round">
          <path d="M18 60 V26 L26 22 L30 28 V60 Z"/>
          <path d="M42 60 V34 L50 28 L54 36 V60 Z"/>
          <path d="M66 60 V20 L74 16 L80 26 V60 Z"/>
          <path d="M26 28 Q48 14 70 26" fill="none" stroke-dasharray="6 4"/>
          <rect x="14" y="54" width="68" height="6"/>
        </g>
      </svg>`
  }
}

const imageCache = new Map<string, HTMLImageElement>()
const previewCache = new Map<string, string>()

export function getStampPreviewDataUrl(
  kind: MapStampKind,
  mode: MapStyleMode,
): string {
  const key = `${kind}:${mode}`
  const existing = previewCache.get(key)
  if (existing) return existing
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildStampSvg(kind, mode))}`
  previewCache.set(key, url)
  return url
}

export function getStampImage(
  kind: MapStampKind,
  mode: MapStyleMode,
  onLoad?: () => void,
): HTMLImageElement {
  const key = `${kind}:${mode}`
  const existing = imageCache.get(key)
  if (existing) return existing

  const img = new window.Image()
  img.onload = () => {
    onLoad?.()
  }
  img.src = getStampPreviewDataUrl(kind, mode)
  imageCache.set(key, img)
  return img
}
