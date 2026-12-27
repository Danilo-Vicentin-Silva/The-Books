import type {
  Book,
  BookTrimFormat,
  ChapterOpeningStyle,
  PaperStockId,
  TypesettingConfig,
} from '@/types/studio'

export const TRIM_FORMATS: Record<
  BookTrimFormat,
  { label: string; widthMm: number; heightMm: number; note: string }
> = {
  '16x23': {
    label: '16 × 23 cm',
    widthMm: 160,
    heightMm: 230,
    note: 'Padrão literário brasileiro (fantasia / romance)',
  },
  '14x21': {
    label: '14 × 21 cm',
    widthMm: 140,
    heightMm: 210,
    note: 'Compacto clássico (novelas / crônicas)',
  },
  '15x23': {
    label: '6 × 9 pol. (15,2 × 22,9 cm)',
    widthMm: 152.4,
    heightMm: 228.6,
    note: 'Padrão Amazon KDP Impressão',
  },
  a5: {
    label: 'A5 (14,8 × 21 cm)',
    widthMm: 148,
    heightMm: 210,
    note: 'Ideal para impressão rápida em gráfica',
  },
}

export const PAPER_STOCKS: Record<
  PaperStockId,
  { label: string; gsm: number; caliperPerSheetMm: number; description: string }
> = {
  'polen-80': {
    label: 'Pólen Soft 80g/m²',
    gsm: 80,
    caliperPerSheetMm: 0.105,
    description: 'Amarelado confortável, padrão de livrarias',
  },
  'polen-90': {
    label: 'Pólen Bold 90g/m²',
    gsm: 90,
    caliperPerSheetMm: 0.118,
    description: 'Mais encorpado e opaco, ótimo volume',
  },
  'offset-75': {
    label: 'Offset Branco 75g/m²',
    gsm: 75,
    caliperPerSheetMm: 0.092,
    description: 'Branco econômico, livros mais finos',
  },
  'offset-90': {
    label: 'Offset Branco 90g/m²',
    gsm: 90,
    caliperPerSheetMm: 0.11,
    description: 'Branco encorpado, boa opacidade',
  },
  'couche-115': {
    label: 'Couchê Fosco 115g/m²',
    gsm: 115,
    caliperPerSheetMm: 0.095,
    description: 'Edições ilustradas e especiais',
  },
}

export const CHAPTER_OPENING_TEMPLATES: ReadonlyArray<{
  id: ChapterOpeningStyle
  label: string
  description: string
}> = [
  {
    id: 'classic-ornament',
    label: 'Clássico Editorial',
    description: 'Fios duplos finos com losango central',
  },
  {
    id: 'imperial-crest',
    label: 'Grimório & Brasão',
    description: 'Escudo ornamental ideal para fantasia e época',
  },
  {
    id: 'botanical-vine',
    label: 'Folhagem & Arabesco',
    description: 'Traços curvos delicados para romance e drama',
  },
  {
    id: 'modern-minimal',
    label: 'Minimalista Contemporâneo',
    description: 'Linha limpa assimétrica de alto contraste',
  },
]

export interface SpineSpec {
  pagesUsed: number
  sheets: number
  spineMm: number
  openCoverWidthMm: number
  openCoverHeightMm: number
  bleedMm: number
}

export function calculateSpineSpec(
  totalPages: number,
  paperStock: PaperStockId,
  trimFormat: BookTrimFormat,
): SpineSpec {
  const safePages = Math.max(24, Math.ceil(totalPages / 2) * 2)
  const stock = PAPER_STOCKS[paperStock]
  const trim = TRIM_FORMATS[trimFormat]
  const sheets = safePages / 2
  const bleedMm = 3
  // 0.6 mm de compensação para cola / vincos de capa brochura
  const spineMm = Math.max(3, Number((sheets * stock.caliperPerSheetMm + 0.6).toFixed(2)))
  const openCoverWidthMm = Number((trim.widthMm * 2 + spineMm + bleedMm * 2).toFixed(1))
  const openCoverHeightMm = Number((trim.heightMm + bleedMm * 2).toFixed(1))

  return {
    pagesUsed: safePages,
    sheets,
    spineMm,
    openCoverWidthMm,
    openCoverHeightMm,
    bleedMm,
  }
}

export function createDefaultTypesettingConfig(book: Book): TypesettingConfig {
  return {
    bookId: book.id,
    trimFormat: '16x23',
    chapterOpening: 'classic-ornament',
    useDropCap: true,
    fontSizePt: 11,
    lineHeight: 1.45,
    innerMarginMm: 22,
    outerMarginMm: 16,
    topMarginMm: 20,
    bottomMarginMm: 20,
    showRunningHeader: true,
    showPageNumbers: true,
    includeHalfTitle: true,
    includeTitlePage: true,
    publisherName: 'Edição do Autor',
    publicationYear: String(new Date().getFullYear()),
    city: 'São Paulo',
    includeCreditsPage: true,
    isbn: '',
    editionLabel: '1ª edição',
    copyrightHolder: book.author || 'Autor(a)',
    creditsText:
      'Todos os direitos reservados. Nenhuma parte desta obra pode ser reproduzida ou transmitida sem autorização prévia por escrito do autor.',
    dedication: '',
    paperStock: 'polen-80',
    manualPageOverride: null,
    language: 'pt-BR',
    updatedAt: Date.now(),
  }
}
