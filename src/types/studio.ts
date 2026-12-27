export type SkinId =
  | 'abyssal-emerald'
  | 'ivory-paper'
  | 'dragon-lair'
  | 'cyberpunk'
  | 'vanta-gold'
  | 'cedar-forest'
  | 'romance'
  | 'paper'
  | 'astral-violet'
  | 'crimson-velvet'
  | 'arctic-slate'
  | 'sage-linen'

export type StudioSection =
  | 'library'
  | 'manuscript'
  | 'universe'
  | 'outline'
  | 'plotboard'
  | 'novels'
  | 'typesetting'
  | 'progress'
  | 'agenda'
  | 'maps'

export type BookStatus =
  | 'rascunho'
  | 'em-andamento'
  | 'revisao'
  | 'concluido'

export type BookGenre =
  | 'Fantasia'
  | 'Ficção Científica'
  | 'Romance'
  | 'Mistério'
  | 'Terror'
  | 'Drama'
  | 'Aventura'
  | 'Não-Ficção'

export type CoverStyle =
  | 'ornate-classic'
  | 'modern-editorial'
  | 'minimal-foil'
  | 'dark-grimoire'
  | 'cyber-grid'

export type Book3DFinish =
  | 'padrao'
  | 'brilho'
  | 'fosco'
  | 'linho'
  | 'couro'
  | 'artesanal'
  | 'plastificado'
  | 'holografico'

export type LibrarySort = 'updatedAt' | 'title' | 'progress' | 'createdAt'
export type LibraryViewMode = 'shelf' | 'grid'

export type ActivityType =
  | 'criacao'
  | 'edicao'
  | 'abertura'
  | 'progresso'
  | 'capa'
  | 'importacao'
  | 'exportacao'

export interface CoverConfig {
  style: CoverStyle
  backgroundColor: string
  secondaryColor: string
  accentColor: string
  textColor: string
  ornament: 'star' | 'crest' | 'diamond' | 'wave' | 'none'
  customImageDataUrl?: string
}

export interface ChapterNoteBlockTemplate {
  id: string
  title: string
}

export interface ChapterFootnote {
  id: string
  number: number
  text: string
}

export type ChapterStatus = 'rascunho' | 'revisao' | 'concluido'

export interface Book {
  id: string
  title: string
  subtitle?: string
  author: string
  genre: BookGenre
  status: BookStatus
  synopsis: string
  currentWords: number
  targetWords: number
  totalWritingMinutes: number
  cover: CoverConfig
  createdAt: number
  updatedAt: number
  lastOpenedAt: number | null
  tagline?: string
  tags?: string[]
  universeGroupId?: string
  preferredFinish?: Book3DFinish
  hardcover?: boolean
  dailyWordGoal?: number
  noteBlockTemplates?: ChapterNoteBlockTemplate[]
  pinned?: boolean
}

export interface Chapter {
  id: string
  bookId: string
  title: string
  order: number
  contentHtml: string
  wordCount: number
  createdAt: number
  updatedAt: number
  status?: ChapterStatus
  partTitle?: string
  summary?: string
  notesBlocks?: Record<string, string>
  footnotes?: ChapterFootnote[]
}

export interface ChapterSnapshot {
  id?: number
  chapterId: string
  bookId: string
  title: string
  contentHtml: string
  wordCount: number
  label: string
  createdAt: number
}

export interface EditorPreferences {
  fontSize: number
  lineHeight: number
  firstLineIndent: boolean
  dropCap: boolean
  repetitionHighlight: boolean
  repetitionMinLength: number
  pageWidthPx?: number
  indentPx?: number
  textAlign?: 'left' | 'justify' | 'center'
}

export type NovelEpisodeStatus = 'rascunho' | 'revisao' | 'publicado'

export interface NovelProject {
  id: string
  bookId: string
  title: string
  languages: string[]
  activeLanguage: string
  createdAt: number
  updatedAt: number
}

export interface NovelEpisode {
  id: string
  novelId: string
  bookId: string
  sourceChapterId?: string
  volume: string
  arc: string
  chapterNumber: string
  title: string
  contentByLang: Record<string, string>
  statusByLang: Record<string, NovelEpisodeStatus>
  publishedUrlByLang: Record<string, string>
  order: number
  createdAt: number
  updatedAt: number
}

/* Fase 3 + Pacote B: Universo (Wiki), Acervo, Enredo e Mapas */
export type UniverseCategory =
  | 'personagem'
  | 'local'
  | 'grupo'
  | 'objeto'
  | 'lore'
  | 'calendario'
  | 'idioma'
  | 'glossario'
  | 'segredo'

export type CharacterVitalStatus =
  | 'vivo'
  | 'morto'
  | 'desaparecido'
  | 'desconhecido'

export interface UniverseCustomField {
  id: string
  label: string
  value: string
}

export interface UniverseEntry {
  id: string
  bookId: string
  category: UniverseCategory
  name: string
  aliases: string[]
  summary: string
  notes: string
  imageDataUrl?: string
  eyeColor?: string
  hairColor?: string
  vitalStatus?: CharacterVitalStatus
  customFields: UniverseCustomField[]
  tags: string[]
  createdAt: number
  updatedAt: number
  subdivision?: string
  catchphrase?: string
  physicalDescription?: string
  personality?: string
  characterArc?: string
  allies?: string
  enemies?: string
  deletedAt?: number | null
}

export interface OutlineScene {
  id: string
  bookId: string
  title: string
  synopsis: string
  color: string
  imageDataUrl?: string
  order: number
  createdAt: number
  updatedAt: number
}

export interface OutlineTemplateRecord {
  id: string
  name: string
  beats: Array<{ title: string; synopsis: string; color: string }>
  createdAt: number
}

export interface UniverseAsset {
  id: string
  bookId: string
  title: string
  imageDataUrl: string
  tag?: string
  createdAt: number
}

export type PlotBoardTabMode = 'quadro' | 'timeline' | 'familia'

export type PlotCardKind =
  | 'cena'
  | 'virada'
  | 'pista'
  | 'conflito'
  | 'climax'
  | 'ficha'
  | 'imagem'
  | 'texto'
  | 'grupo'

export interface PlotLegendItem {
  id: string
  label: string
  color: string
}

export interface PlotCardNode {
  id: string
  title: string
  summary: string
  kind: PlotCardKind
  act: string
  position: { x: number; y: number }
  linkedEntryIds: string[]
  chapterId?: string
  whenLabel?: string
  imageDataUrl?: string
  entryId?: string
  accentColor?: string
  groupSize?: { w: number; h: number }
}

export interface PlotConnectionEdge {
  id: string
  source: string
  target: string
  label: string
  threadColor: string
}

export interface PlotBoardTab {
  id: string
  name: string
  mode: PlotBoardTabMode
  nodes: PlotCardNode[]
  edges: PlotConnectionEdge[]
}

export interface PlotBoardRecord {
  bookId: string
  nodes: PlotCardNode[]
  edges: PlotConnectionEdge[]
  updatedAt: number
  boards?: PlotBoardTab[]
  activeBoardId?: string
  legendItems?: PlotLegendItem[]
}

export type MapStyleMode = 'ink' | 'color'

export type MapTerrainBrush =
  | 'land'
  | 'water'
  | 'forest'
  | 'desert'
  | 'road'
  | 'pure-black'
  | 'ethereal-water'
  | 'deep-water'
  | 'shallow-water'
  | 'sand'
  | 'cobblestone'
  | 'meadow'
  | 'rock'
  | 'snow'
  | 'swamp'

export type MapStampKind =
  | 'capital'
  | 'city'
  | 'village'
  | 'mountain'
  | 'forest'
  | 'ruins'
  | 'peak'
  | 'volcano'
  | 'hills'
  | 'pine-forest'
  | 'dead-trees'
  | 'oak-tree'
  | 'castle'
  | 'tower'
  | 'port'
  | 'bridge'
  | 'ship'
  | 'sea-monster'
  | 'compass-mark'
  | 'skull'
  | 'dragon'
  | 'camp'
  | 'mine'
  | 'temple'
  | 'lighthouse'
  | 'wall'
  | 'waterfall'
  | 'reeds'
  | 'crater'
  | 'obelisk'

export type MapWorldPreset =
  | 'none'
  | 'continent'
  | 'archipelago'
  | 'twin-realms'
  | 'coast-bay'
  | 'pangaea'

export interface MapLandSculptStroke {
  id: string
  mode: 'raise' | 'lower'
  size: number
  points: number[]
}

export type MapPathKind = 'river' | 'road' | 'sea-route' | 'border'

export interface MapPathItem {
  id: string
  kind: MapPathKind
  points: number[]
  width: number
  color?: string
  label?: string
}

export type MapLabelPreset = 'kingdom' | 'sea' | 'region' | 'note'

export interface MapLayerVisibility {
  parchment: boolean
  landmass: boolean
  biomes: boolean
  paths: boolean
  grid: boolean
  stamps: boolean
  labels: boolean
  frame: boolean
}

export type MapGridKind = 'none' | 'square' | 'hex' | 'dots'

export type MapSheetPreset = 'continente' | 'reino' | 'cidade' | 'masmorra'

export type MapThemeBg =
  | 'pergaminho'
  | 'mar-profundo'
  | 'noite-estelar'
  | 'papel-limpo'

export interface MapTerrainStroke {
  id: string
  brush: MapTerrainBrush
  size: number
  points: number[]
  opacity?: number
  softness?: number
}

export interface MapStampItem {
  id: string
  kind: MapStampKind
  label: string
  x: number
  y: number
  scale: number
  rotation?: number
  flipX?: boolean
  locked?: boolean
  linkedEntryId?: string
}

export interface MapRegionLabel {
  id: string
  text: string
  x: number
  y: number
  rotation: number
  fontSize: number
  variant: 'sea' | 'region'
  preset?: MapLabelPreset
  color?: string
  letterSpacing?: number
}

export interface MapSheetTab {
  id: string
  name: string
  styleMode: MapStyleMode
  sheetPreset: MapSheetPreset
  themeBg: MapThemeBg
  gridKind: MapGridKind
  gridOpacity: number
  strokes: MapTerrainStroke[]
  stamps: MapStampItem[]
  regionLabels: MapRegionLabel[]
  worldPreset?: MapWorldPreset
  worldSeed?: number
  landSculpts?: MapLandSculptStroke[]
  paths?: MapPathItem[]
  layers?: MapLayerVisibility
  clipBiomesToLand?: boolean
  showCartouche?: boolean
  cartoucheSubtitle?: string
  scaleKmPer100Px?: number
  underlayDataUrl?: string
  underlayOpacity?: number
}

export interface FantasyMapRecord {
  bookId: string
  title: string
  styleMode: MapStyleMode
  strokes: MapTerrainStroke[]
  stamps: MapStampItem[]
  updatedAt: number
  showLegend?: boolean
  perspective3d?: boolean
  regionLabels?: MapRegionLabel[]
  maps?: MapSheetTab[]
  activeMapId?: string
  gridKind?: MapGridKind
  gridOpacity?: number
  sheetPreset?: MapSheetPreset
  themeBg?: MapThemeBg
}

/* Fase 4 (Redesign): Agenda — Rumo ao Lançamento */
export type LaunchStageId =
  | 'escrever'
  | 'revisar'
  | 'diagramar'
  | 'capa'
  | 'criativos'
  | 'lancar'

export type AgendaTaskBucket = 'hoje' | 'amanha' | 'horizonte'

export interface LaunchGoalRecord {
  bookId: string
  targetDate: string
  completedStages: LaunchStageId[]
  updatedAt: number
}

export interface AgendaTask {
  id: string
  bookId: string | null
  title: string
  bucket: AgendaTaskBucket
  dueDate?: string
  done: boolean
  createdAt: number
  updatedAt: number
}

export interface TypesettingSpreadImage {
  dataUrl: string
  opacity: number
  featherTop: number
  featherBottom: number
  featherLeft: number
  featherRight: number
  blurMm: number
  fullSpread: boolean
  positionMode: 'behind' | 'infront'
  altText?: string
}

/* Fase 4 + Pacote A: Diagramação, Capa Canva Profissional e Exportação */
export type BookTrimFormat = '16x23' | '14x21' | '15x23' | 'a5'

export type ChapterOpeningStyle =
  | 'classic-ornament'
  | 'modern-minimal'
  | 'imperial-crest'
  | 'botanical-vine'

export type PaperStockId =
  | 'polen-80'
  | 'polen-90'
  | 'offset-75'
  | 'offset-90'
  | 'couche-115'

export interface TypesettingConfig {
  bookId: string
  trimFormat: BookTrimFormat
  chapterOpening: ChapterOpeningStyle
  useDropCap: boolean
  fontSizePt: number
  lineHeight: number
  innerMarginMm: number
  outerMarginMm: number
  topMarginMm: number
  bottomMarginMm: number
  showRunningHeader: boolean
  showPageNumbers: boolean
  includeHalfTitle: boolean
  includeTitlePage: boolean
  publisherName: string
  publicationYear: string
  city: string
  includeCreditsPage: boolean
  isbn: string
  editionLabel: string
  copyrightHolder: string
  creditsText: string
  dedication: string
  paperStock: PaperStockId
  manualPageOverride?: number | null
  language: string
  selectedOrnamentId?: string
  bodyFontFamily?: 'lora' | 'cormorant' | 'jakarta'
  textAlign?: 'justify' | 'left'
  firstLineIndentEm?: number
  paragraphSpacingEm?: number
  firstParaNoIndent?: boolean
  hyphenate?: boolean
  chapterStartSide?: 'right' | 'left' | 'next'
  spreadImages?: Record<string, TypesettingSpreadImage>
  updatedAt: number
}

export interface CoverDesignRecord {
  bookId: string
  backgroundColor: string
  secondaryColor: string
  spineColor: string
  accentColor: string
  textColor: string
  titleText: string
  subtitleText: string
  authorText: string
  backSynopsis: string
  spineText: string
  titleFontSize: number
  authorFontSize: number
  titleY: number
  authorY: number
  imageDataUrl?: string
  imageOpacity: number
  showSpineGuides: boolean
  viewMode: 'full-wrap' | 'front-only'
  ornament: 'crest' | 'star' | 'diamond' | 'wave' | 'none'
  updatedAt: number
  flapWidthMm?: number
  includeFlaps?: boolean
  leftFlapBio?: string
  leftFlapPhotoUrl?: string
  rightFlapQuotes?: string
  coverMode?: 'impressa' | 'capa-dura' | 'ebook' | 'marcador'
  colorSpace?: 'cmyk' | 'rgb'
  unit?: 'mm' | 'cm' | 'in'
  showStudioSeal?: boolean
  showIsbnBox?: boolean
  bookmarkQuote?: string
  finish3d?: Book3DFinish
}

export interface BookActivity {
  id?: number
  bookId: string
  bookTitle: string
  type: ActivityType
  message: string
  wordsDelta?: number
  minutesDelta?: number
  timestamp: number
}

export type AudioTrackGenre =
  | 'Fantasia'
  | 'Épico'
  | 'Lo-Fi'
  | 'Cyberpunk'
  | 'Clássico'
  | 'Mistério'
  | 'Natureza'
  | 'Romance'
  | 'Foco Puro'
  | 'Personalizado'

export type ProceduralTrackPreset =
  | 'hogwarts-hall'
  | 'cyber-rain'
  | 'frieren-journey'
  | 'velvet-rain'
  | 'zelda-meadow'
  | 'ancient-china'
  | 'dragon-hearth'
  | 'beginning-end'
  | 'skyrim-tundra'
  | 'battle-pulse'
  | 'middle-earth'
  | 'witcher-tavern'
  | 'lofi-night'
  | 'edo-japan'
  | 'midnight-library'
  | 'brown-editorial'

export type AmbientLayerId = 'rain' | 'fireplace' | 'wind' | 'thunder' | 'vinyl'

export type AmbientLayerLevels = Record<AmbientLayerId, number>

export interface BuiltInAudioTrack {
  id: ProceduralTrackPreset
  title: string
  subtitle: string
  genre: AudioTrackGenre
  source: 'procedural'
}

export interface CustomAudioTrack {
  id: string
  title: string
  subtitle: string
  genre: AudioTrackGenre
  source: 'file' | 'url'
  blob?: Blob
  mimeType?: string
  url?: string
  createdAt: number
}

export type RadioTrack = BuiltInAudioTrack | CustomAudioTrack

export interface HomeWidgetsConfig {
  showChallenge: boolean
  showShelf: boolean
  showProgress: boolean
}

export interface ArcaAutoConfig {
  enabled: boolean
  intervalMinutes: number
  maxKeep: number
  lastAutoBackupAt?: number | null
}

export interface ArcaDriveConfig {
  clientId: string
  folderName: string
  autoSyncOnConnect: boolean
  lastSyncAt?: number | null
  lastRemoteModifiedAt?: string | null
  lastSyncDirection?: 'push' | 'pull' | null
  lastAccountEmail?: string | null
}

export interface AppSettings {
  key: 'main'
  activeSkin: SkinId
  radioTrackId: string
  radioVolume: number
  radioMuted: boolean
  activeBookId: string | null
  librarySort: LibrarySort
  libraryView: LibraryViewMode
  seeded: boolean
  editorPrefs?: EditorPreferences
  activeChapterByBook?: Record<string, string>
  homeWidgets?: HomeWidgetsConfig
  dailyWritingWords?: Record<string, number>
  challengeIndex?: number
  pinnedChallengeIndex?: number | null
  shelfBookendStyle?: 'gold-fan' | 'obsidian-pillar' | 'none'
  featuredBookId?: string | null
  sidebarCollapsed?: boolean
  themeV2Applied?: boolean
  arcaAuto?: ArcaAutoConfig
  arcaDrive?: ArcaDriveConfig
}

export interface StudioBackupPayload {
  version: 1
  exportedAt: string
  books: Book[]
  chapters?: Chapter[]
  chapterSnapshots?: ChapterSnapshot[]
  universeEntries?: UniverseEntry[]
  universeAssets?: UniverseAsset[]
  plotBoards?: PlotBoardRecord[]
  fantasyMaps?: FantasyMapRecord[]
  typesettingConfigs?: TypesettingConfig[]
  coverDesigns?: CoverDesignRecord[]
  novelProjects?: NovelProject[]
  novelEpisodes?: NovelEpisode[]
  outlineScenes?: OutlineScene[]
  outlineTemplates?: OutlineTemplateRecord[]
  launchGoals?: LaunchGoalRecord[]
  agendaTasks?: AgendaTask[]
  activities: BookActivity[]
  settings: Partial<Omit<AppSettings, 'key' | 'seeded'>>
}
