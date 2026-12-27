import type {
  AmbientLayerId,
  BuiltInAudioTrack,
  ProceduralTrackPreset,
} from '@/types/studio'

export const BUILT_IN_TRACKS: readonly BuiltInAudioTrack[] = [
  {
    id: 'hogwarts-hall',
    title: 'Salão de Magia',
    subtitle: 'Celesta em Ré menor e lareira acolhedora',
    genre: 'Fantasia',
    source: 'procedural',
  },
  {
    id: 'cyber-rain',
    title: 'Chuva Neon & Synth',
    subtitle: 'Pad analógico sombrio e garoa urbana',
    genre: 'Cyberpunk',
    source: 'procedural',
  },
  {
    id: 'frieren-journey',
    title: 'Trilha de Frieren',
    subtitle: 'Harpa celta e sopros leves na brisa',
    genre: 'Fantasia',
    source: 'procedural',
  },
  {
    id: 'velvet-rain',
    title: 'Piano & Chuva de Veludo',
    subtitle: 'Acordes melancólicos em feltro suave',
    genre: 'Clássico',
    source: 'procedural',
  },
  {
    id: 'zelda-meadow',
    title: 'Clareira de Hyrule',
    subtitle: 'Ocarina pentatônica e cordas abertas',
    genre: 'Natureza',
    source: 'procedural',
  },
  {
    id: 'ancient-china',
    title: 'China Antiga',
    subtitle: 'Guzheng pentatônico e vento de bambu',
    genre: 'Clássico',
    source: 'procedural',
  },
  {
    id: 'dragon-hearth',
    title: 'Valetius & Lareira',
    subtitle: 'Drone medieval, alaúde e crepitar quente',
    genre: 'Fantasia',
    source: 'procedural',
  },
  {
    id: 'beginning-end',
    title: 'O Começo e o Fim',
    subtitle: 'Órgão interestelar e harmônicos cósmicos',
    genre: 'Épico',
    source: 'procedural',
  },
  {
    id: 'skyrim-tundra',
    title: 'Tundra de Skyrim',
    subtitle: 'Coro nórdico, sinos glaciais e vento alto',
    genre: 'Épico',
    source: 'procedural',
  },
  {
    id: 'battle-pulse',
    title: 'Batalha Épica',
    subtitle: 'Tambores taiko e ostinato em quintas',
    genre: 'Épico',
    source: 'procedural',
  },
  {
    id: 'middle-earth',
    title: 'Terra Média',
    subtitle: 'Arpejos folk em Ré maior e campo sereno',
    genre: 'Romance',
    source: 'procedural',
  },
  {
    id: 'witcher-tavern',
    title: 'Taverna do Bruxo',
    subtitle: 'Alaúde eslavo em dórico e violoncelo grave',
    genre: 'Mistério',
    source: 'procedural',
  },
  {
    id: 'lofi-night',
    title: 'Lo-Fi Noturno',
    subtitle: 'Acordes de Rhodes, batida macia e vinil',
    genre: 'Lo-Fi',
    source: 'procedural',
  },
  {
    id: 'edo-japan',
    title: 'Japão Edo',
    subtitle: 'Koto em escala Hirajoshi e sino de templo',
    genre: 'Natureza',
    source: 'procedural',
  },
  {
    id: 'midnight-library',
    title: 'Biblioteca à Meia-Noite',
    subtitle: 'Silêncio profundo, relógio sutil e piano baixo',
    genre: 'Mistério',
    source: 'procedural',
  },
  {
    id: 'brown-editorial',
    title: 'Ruído Marrom Editorial',
    subtitle: 'Foco contínuo para longas sessões de escrita',
    genre: 'Foco Puro',
    source: 'procedural',
  },
] as const

export interface ConstellationStarDef {
  trackId: ProceduralTrackPreset
  label: string
  x: number
  y: number
  size: number
}

export const CONSTELLATION_STARS: readonly ConstellationStarDef[] = [
  { trackId: 'hogwarts-hall', label: 'HOGWARTS', x: 14, y: 17, size: 7 },
  { trackId: 'cyber-rain', label: 'CYBERPUNK', x: 9, y: 38, size: 8 },
  { trackId: 'frieren-journey', label: 'FRIEREN', x: 30, y: 24, size: 7 },
  { trackId: 'velvet-rain', label: 'CLÁSSICO', x: 26, y: 49, size: 7 },
  { trackId: 'zelda-meadow', label: 'ZELDA', x: 12, y: 65, size: 7 },
  { trackId: 'ancient-china', label: 'CHINA ANTIGA', x: 48, y: 16, size: 7 },
  { trackId: 'dragon-hearth', label: 'VALETIUS', x: 49, y: 48, size: 9 },
  { trackId: 'beginning-end', label: 'COMEÇO & FIM', x: 37, y: 78, size: 7 },
  { trackId: 'skyrim-tundra', label: 'SKYRIM', x: 67, y: 22, size: 7 },
  { trackId: 'battle-pulse', label: 'BATALHA ÉPICA', x: 74, y: 46, size: 8 },
  { trackId: 'middle-earth', label: 'TERRA MÉDIA', x: 90, y: 31, size: 8 },
  { trackId: 'witcher-tavern', label: 'WITCHER', x: 69, y: 68, size: 8 },
  { trackId: 'lofi-night', label: 'LO-FI NOTURNO', x: 56, y: 84, size: 8 },
  { trackId: 'edo-japan', label: 'JAPÃO EDO', x: 87, y: 76, size: 7 },
  { trackId: 'midnight-library', label: 'BIBLIOTECA', x: 24, y: 82, size: 7 },
  { trackId: 'brown-editorial', label: 'FOCO PURO', x: 88, y: 55, size: 7 },
] as const

export const CONSTELLATION_EDGES: ReadonlyArray<[number, number]> = [
  [0, 2],
  [2, 3],
  [3, 4],
  [1, 3],
  [2, 5],
  [5, 8],
  [8, 9],
  [9, 10],
  [9, 15],
  [9, 11],
  [11, 12],
  [12, 7],
  [7, 14],
  [14, 4],
  [7, 6],
  [6, 3],
  [11, 13],
]

export const AMBIENT_LAYER_META: ReadonlyArray<{
  id: AmbientLayerId
  label: string
}> = [
  { id: 'rain', label: 'Chuva' },
  { id: 'fireplace', label: 'Lareira' },
  { id: 'wind', label: 'Vento' },
  { id: 'thunder', label: 'Trovoada' },
  { id: 'vinyl', label: 'Vinil' },
]
