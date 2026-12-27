import type { SkinId } from '@/types/studio'

export interface SkinDefinition {
  id: SkinId
  name: string
  tagline: string
  mode: 'dark' | 'light'
  swatches: [string, string, string]
  orbGradient: string
}

export const SKIN_CATALOG: readonly SkinDefinition[] = [
  {
    id: 'abyssal-emerald',
    name: 'Esmeralda Abissal',
    tagline: 'Verde-petróleo noturno e menta luminoso',
    mode: 'dark',
    swatches: ['#091315', '#6ee7b7', '#265c59'],
    orbGradient: 'radial-gradient(circle at 30% 25%, #6ee7b7, #164442 52%, #071112 100%)',
  },
  {
    id: 'ivory-paper',
    name: 'Marfim Editorial',
    tagline: 'Claro limpo de ateliê e algodão',
    mode: 'light',
    swatches: ['#f5f4f0', '#2c6b5c', '#c9c4b7'],
    orbGradient: 'radial-gradient(circle at 30% 25%, #ffffff, #e6e3da 58%, #9fb3ac 100%)',
  },
  {
    id: 'dragon-lair',
    name: 'Covil do Dragão',
    tagline: 'Brasa, obsidiana e couro antigo',
    mode: 'dark',
    swatches: ['#120e0d', '#df8242', '#a83232'],
    orbGradient: 'radial-gradient(circle at 30% 25%, #f5a65b, #8f2d1e 55%, #180d0b 100%)',
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    tagline: 'Neon ciano, magenta e aço',
    mode: 'dark',
    swatches: ['#080a15', '#00e5ff', '#ff2e97'],
    orbGradient: 'radial-gradient(circle at 30% 25%, #00e5ff, #6b21a8 55%, #ff2e97 100%)',
  },
  {
    id: 'vanta-gold',
    name: 'Vanta Gold',
    tagline: 'Preto profundo e folha de ouro',
    mode: 'dark',
    swatches: ['#070708', '#d4af37', '#f1d57a'],
    orbGradient: 'radial-gradient(circle at 30% 25%, #f5df8c, #9a7b1c 50%, #09090b 100%)',
  },
  {
    id: 'cedar-forest',
    name: 'Floresta de Cedros',
    tagline: 'Musgo noturno e madeira quente',
    mode: 'dark',
    swatches: ['#0e1612', '#d19052', '#7da88b'],
    orbGradient: 'radial-gradient(circle at 30% 25%, #8ec59e, #355843 52%, #131f19 100%)',
  },
  {
    id: 'astral-violet',
    name: 'Violeta Astral',
    tagline: 'Nebulosa índigo e lavanda',
    mode: 'dark',
    swatches: ['#0d0b18', '#a78bfa', '#f0abfc'],
    orbGradient: 'radial-gradient(circle at 30% 25%, #d8b4fe, #5b21b6 55%, #0f0a21 100%)',
  },
  {
    id: 'crimson-velvet',
    name: 'Veludo Carmesim',
    tagline: 'Vinho noturno, rubi e bronze',
    mode: 'dark',
    swatches: ['#14090d', '#e86b86', '#d9a15b'],
    orbGradient: 'radial-gradient(circle at 30% 25%, #f47292, #7a1732 55%, #17080d 100%)',
  },
  {
    id: 'arctic-slate',
    name: 'Ardósia Ártica',
    tagline: 'Azul glacial e vidro fosco',
    mode: 'dark',
    swatches: ['#0b1118', '#7dd3fc', '#334155'],
    orbGradient: 'radial-gradient(circle at 30% 25%, #bae6fd, #1e4b6e 55%, #09121a 100%)',
  },
  {
    id: 'romance',
    name: 'Romance',
    tagline: 'Marfim rosado e vinho editorial',
    mode: 'light',
    swatches: ['#f8eff1', '#9e3457', '#b97d60'],
    orbGradient: 'radial-gradient(circle at 30% 25%, #fff0f4, #e5a3b5 58%, #8e294b 100%)',
  },
  {
    id: 'paper',
    name: 'Papel',
    tagline: 'Folha pólen, nanquim e sépia',
    mode: 'light',
    swatches: ['#f2ece0', '#8c4a2f', '#5a6d56'],
    orbGradient: 'radial-gradient(circle at 30% 25%, #fff9ed, #dfd0b4 60%, #8c4a2f 100%)',
  },
  {
    id: 'sage-linen',
    name: 'Linho & Sálvia',
    tagline: 'Botânico claro, oliva e pedra',
    mode: 'light',
    swatches: ['#eef1ea', '#4a6b4f', '#9c7447'],
    orbGradient: 'radial-gradient(circle at 30% 25%, #f7faf3, #b9c9b4 60%, #4a6b4f 100%)',
  },
] as const

export const VALID_SKIN_IDS = new Set<SkinId>(SKIN_CATALOG.map((s) => s.id))

export function getSkinDefinition(id: SkinId): SkinDefinition {
  return SKIN_CATALOG.find((skin) => skin.id === id) ?? SKIN_CATALOG[0]
}
