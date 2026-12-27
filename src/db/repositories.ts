import { db } from '@/db/database'
import { runWithoutMutationTracking } from '@/features/sync/localMutationTracker'
import type {
  ActivityType,
  AgendaTask,
  AgendaTaskBucket,
  AppSettings,
  AudioTrackGenre,
  Book,
  BookActivity,
  BookGenre,
  BookStatus,
  Chapter,
  ChapterFootnote,
  ChapterNoteBlockTemplate,
  ChapterSnapshot,
  ChapterStatus,
  CharacterVitalStatus,
  CoverConfig,
  CoverDesignRecord,
  CustomAudioTrack,
  EditorPreferences,
  FantasyMapRecord,
  LaunchGoalRecord,
  LaunchStageId,
  NovelEpisode,
  NovelEpisodeStatus,
  NovelProject,
  OutlineScene,
  OutlineTemplateRecord,
  PlotBoardRecord,
  PlotCardNode,
  PlotConnectionEdge,
  StudioBackupPayload,
  TypesettingConfig,
  UniverseAsset,
  UniverseCategory,
  UniverseCustomField,
  UniverseEntry,
} from '@/types/studio'

export const DEFAULT_EDITOR_PREFS: EditorPreferences = {
  fontSize: 18,
  lineHeight: 1.85,
  firstLineIndent: true,
  dropCap: true,
  repetitionHighlight: true,
  repetitionMinLength: 4,
  pageWidthPx: 780,
  indentPx: 40,
  textAlign: 'justify',
}

export function resolveEditorPrefs(settings?: AppSettings): EditorPreferences {
  const stored = settings?.editorPrefs
  return {
    fontSize: stored?.fontSize ?? DEFAULT_EDITOR_PREFS.fontSize,
    lineHeight: stored?.lineHeight ?? DEFAULT_EDITOR_PREFS.lineHeight,
    firstLineIndent: stored?.firstLineIndent ?? DEFAULT_EDITOR_PREFS.firstLineIndent,
    dropCap: stored?.dropCap ?? DEFAULT_EDITOR_PREFS.dropCap,
    repetitionHighlight:
      stored?.repetitionHighlight ?? DEFAULT_EDITOR_PREFS.repetitionHighlight,
    repetitionMinLength:
      stored?.repetitionMinLength ?? DEFAULT_EDITOR_PREFS.repetitionMinLength,
    pageWidthPx: stored?.pageWidthPx ?? DEFAULT_EDITOR_PREFS.pageWidthPx,
    indentPx: stored?.indentPx ?? DEFAULT_EDITOR_PREFS.indentPx,
    textAlign: stored?.textAlign ?? DEFAULT_EDITOR_PREFS.textAlign,
  }
}

const DEFAULT_SETTINGS: AppSettings = {
  key: 'main',
  activeSkin: 'abyssal-emerald',
  radioTrackId: 'midnight-library',
  radioVolume: 0.45,
  radioMuted: false,
  activeBookId: null,
  librarySort: 'updatedAt',
  libraryView: 'shelf',
  seeded: false,
  sidebarCollapsed: false,
  themeV2Applied: true,
}

export interface BookDraftInput {
  title: string
  subtitle?: string
  author: string
  genre: BookGenre
  status: BookStatus
  synopsis: string
  currentWords: number
  targetWords: number
  cover: CoverConfig
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

function buildSeedBooks(now: number): { books: Book[]; activities: Omit<BookActivity, 'id'>[] } {
  const hour = 60 * 60 * 1000
  const day = 24 * hour

  const book1: Book = {
    id: 'seed_cinzas_coroa',
    title: 'As Cinzas da Coroa de Ferro',
    subtitle: 'Livro I da Crônica de Valdris',
    author: 'Helena Duarte',
    genre: 'Fantasia',
    status: 'em-andamento',
    synopsis:
      'Quando o último farol das Muralhas de Obsidiana se apaga, uma arquivista exilada descobre que os antigos dragões não dormem sob as montanhas — eles guardam a verdade sobre a linhagem real.',
    currentWords: 48200,
    targetWords: 85000,
    totalWritingMinutes: 1420,
    cover: {
      style: 'dark-grimoire',
      backgroundColor: '#231312',
      secondaryColor: '#4c1d1b',
      accentColor: '#d99a4e',
      textColor: '#f6ebd4',
      ornament: 'crest',
    },
    createdAt: now - 42 * day,
    updatedAt: now - 2 * hour,
    lastOpenedAt: now - 2 * hour,
  }

  const book2: Book = {
    id: 'seed_neon_santos',
    title: 'Chuva Sobre Nova Alcântara',
    subtitle: 'Protocolo Fantasma',
    author: 'Rafael Nogueira',
    genre: 'Ficção Científica',
    status: 'revisao',
    synopsis:
      'Nos níveis submersos de uma metrópole vertical, um restaurador de memórias analógicas encontra um cassete intacto que registra um crime ainda por acontecer.',
    currentWords: 63400,
    targetWords: 70000,
    totalWritingMinutes: 1890,
    cover: {
      style: 'cyber-grid',
      backgroundColor: '#0c1324',
      secondaryColor: '#1b2244',
      accentColor: '#2ee6ff',
      textColor: '#eef8ff',
      ornament: 'diamond',
    },
    createdAt: now - 68 * day,
    updatedAt: now - 1 * day,
    lastOpenedAt: now - 1 * day,
  }

  const book3: Book = {
    id: 'seed_cartas_cedro',
    title: 'Cartas do Vale dos Cedros',
    subtitle: 'Um romance em quatro outonos',
    author: 'Clara Vasconcelos',
    genre: 'Romance',
    status: 'em-andamento',
    synopsis:
      'Ao herdar uma pequena livraria cercada por cedros centenários, Sofia encontra anotações a lápis nas margens de um exemplar esquecido — e começa a responder sem saber a quem.',
    currentWords: 21500,
    targetWords: 60000,
    totalWritingMinutes: 640,
    cover: {
      style: 'ornate-classic',
      backgroundColor: '#2c1821',
      secondaryColor: '#5c2b3c',
      accentColor: '#e4b898',
      textColor: '#fbf1ea',
      ornament: 'star',
    },
    createdAt: now - 19 * day,
    updatedAt: now - 3 * day,
    lastOpenedAt: now - 3 * day,
  }

  const activities: Omit<BookActivity, 'id'>[] = [
    {
      bookId: book1.id,
      bookTitle: book1.title,
      type: 'criacao',
      message: 'Projeto criado na estante do estúdio.',
      timestamp: book1.createdAt,
    },
    {
      bookId: book1.id,
      bookTitle: book1.title,
      type: 'progresso',
      message: 'Sessão noturna concluída no Capítulo VII — O Juramento das Cinzas.',
      wordsDelta: 2450,
      minutesDelta: 95,
      timestamp: now - 2 * hour,
    },
    {
      bookId: book1.id,
      bookTitle: book1.title,
      type: 'capa',
      message: 'Capa atualizada no estilo Grimório Sombrio com brasão dourado.',
      timestamp: now - 5 * day,
    },
    {
      bookId: book2.id,
      bookTitle: book2.title,
      type: 'criacao',
      message: 'Projeto criado na estante do estúdio.',
      timestamp: book2.createdAt,
    },
    {
      bookId: book2.id,
      bookTitle: book2.title,
      type: 'progresso',
      message: 'Revisão estrutural do Ato III e corte de cenas redundantes.',
      wordsDelta: 1180,
      minutesDelta: 70,
      timestamp: now - 1 * day,
    },
    {
      bookId: book3.id,
      bookTitle: book3.title,
      type: 'criacao',
      message: 'Projeto criado na estante do estúdio.',
      timestamp: book3.createdAt,
    },
    {
      bookId: book3.id,
      bookTitle: book3.title,
      type: 'progresso',
      message: 'Esboço das cartas do segundo outono finalizado.',
      wordsDelta: 1620,
      minutesDelta: 55,
      timestamp: now - 3 * day,
    },
  ]

  return { books: [book1, book2, book3], activities }
}

let initPromise: Promise<void> | null = null

export function ensureInitialized(): Promise<void> {
  if (initPromise) return initPromise

  initPromise = runWithoutMutationTracking(() =>
    db.transaction(
      'rw',
      db.settings,
      db.books,
      db.activities,
      async () => {
      const existing = await db.settings.get('main')
      if (!existing) {
        const count = await db.books.count()
        if (count === 0) {
          const { books, activities } = buildSeedBooks(Date.now())
          await db.books.bulkAdd(books)
          await db.activities.bulkAdd(activities)
        }
        await db.settings.put({ ...DEFAULT_SETTINGS, seeded: true })
        return
      }

      if (!existing.seeded) {
        const count = await db.books.count()
        if (count === 0) {
          const { books, activities } = buildSeedBooks(Date.now())
          await db.books.bulkAdd(books)
          await db.activities.bulkAdd(activities)
        }
        await db.settings.update('main', { seeded: true })
      }

      if (!existing.themeV2Applied) {
        await db.settings.update('main', {
          activeSkin: 'abyssal-emerald',
          themeV2Applied: true,
        })
      }
    },
  ),
  ).catch((error) => {
    initPromise = null
    throw error
  })

  return initPromise
}

export async function updateSettings(
  patch: Partial<Omit<AppSettings, 'key'>>,
): Promise<void> {
  const existing = await db.settings.get('main')
  if (!existing) {
    await db.settings.put({ ...DEFAULT_SETTINGS, ...patch, key: 'main' })
    return
  }
  await db.settings.update('main', patch)
}

export async function createBook(input: BookDraftInput): Promise<Book> {
  const now = Date.now()
  const book: Book = {
    id: createId('book'),
    title: input.title.trim(),
    subtitle: input.subtitle?.trim() || undefined,
    author: input.author.trim() || 'Autor(a)',
    genre: input.genre,
    status: input.status,
    synopsis: input.synopsis.trim(),
    currentWords: Math.max(0, Math.round(input.currentWords)),
    targetWords: Math.max(100, Math.round(input.targetWords)),
    totalWritingMinutes: 0,
    cover: input.cover,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: null,
  }

  await db.transaction('rw', db.books, db.activities, async () => {
    await db.books.add(book)
    await db.activities.add({
      bookId: book.id,
      bookTitle: book.title,
      type: 'criacao',
      message: `Livro "${book.title}" adicionado à biblioteca.`,
      wordsDelta: book.currentWords > 0 ? book.currentWords : undefined,
      timestamp: now,
    })
  })

  return book
}

function coversDiffer(a: CoverConfig, b: CoverConfig): boolean {
  return (
    a.style !== b.style ||
    a.backgroundColor !== b.backgroundColor ||
    a.secondaryColor !== b.secondaryColor ||
    a.accentColor !== b.accentColor ||
    a.textColor !== b.textColor ||
    a.ornament !== b.ornament ||
    a.customImageDataUrl !== b.customImageDataUrl
  )
}

export async function updateBook(
  id: string,
  input: BookDraftInput,
): Promise<void> {
  const now = Date.now()
  await db.transaction('rw', db.books, db.activities, async () => {
    const existing = await db.books.get(id)
    if (!existing) {
      throw new Error('Livro não encontrado no banco local.')
    }

    const nextWords = Math.max(0, Math.round(input.currentWords))
    const nextTarget = Math.max(100, Math.round(input.targetWords))
    const nextTitle = input.title.trim()
    const wordsDelta = nextWords - existing.currentWords
    const coverChanged = coversDiffer(existing.cover, input.cover)

    await db.books.update(id, {
      title: nextTitle,
      subtitle: input.subtitle?.trim() || undefined,
      author: input.author.trim() || 'Autor(a)',
      genre: input.genre,
      status: input.status,
      synopsis: input.synopsis.trim(),
      currentWords: nextWords,
      targetWords: nextTarget,
      cover: input.cover,
      updatedAt: now,
    })

    const changes: string[] = []
    if (existing.title !== nextTitle) changes.push('título')
    if (existing.status !== input.status) changes.push(`status para ${input.status}`)
    if (existing.targetWords !== nextTarget) changes.push('meta de palavras')
    if (coverChanged) changes.push('arte da capa')

    const activityType: ActivityType =
      coverChanged && changes.length === 1
        ? 'capa'
        : wordsDelta !== 0 && changes.length === 0
          ? 'progresso'
          : 'edicao'

    const message =
      activityType === 'capa'
        ? 'Aparência da capa atualizada.'
        : activityType === 'progresso'
          ? `Contagem ajustada em ${wordsDelta > 0 ? '+' : ''}${wordsDelta.toLocaleString('pt-BR')} palavras.`
          : `Metadados atualizados${changes.length > 0 ? ` (${changes.join(', ')})` : ''}.`

    await db.activities.add({
      bookId: id,
      bookTitle: nextTitle,
      type: activityType,
      message,
      wordsDelta: wordsDelta !== 0 ? wordsDelta : undefined,
      timestamp: now,
    })
  })
}

export async function deleteBook(id: string): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.books,
      db.chapters,
      db.chapterSnapshots,
      db.universeEntries,
      db.universeAssets,
      db.plotBoards,
      db.fantasyMaps,
      db.typesettingConfigs,
      db.coverDesigns,
      db.novelProjects,
      db.novelEpisodes,
      db.outlineScenes,
      db.launchGoals,
      db.agendaTasks,
      db.activities,
      db.settings,
    ],
    async () => {
      await db.books.delete(id)
      await db.chapters.where('bookId').equals(id).delete()
      await db.chapterSnapshots.where('bookId').equals(id).delete()
      await db.universeEntries.where('bookId').equals(id).delete()
      await db.universeAssets.where('bookId').equals(id).delete()
      await db.plotBoards.delete(id)
      await db.fantasyMaps.delete(id)
      await db.typesettingConfigs.delete(id)
      await db.coverDesigns.delete(id)
      await db.novelProjects.where('bookId').equals(id).delete()
      await db.novelEpisodes.where('bookId').equals(id).delete()
      await db.outlineScenes.where('bookId').equals(id).delete()
      await db.launchGoals.delete(id)
      await db.agendaTasks.where('bookId').equals(id).delete()
      await db.activities.where('bookId').equals(id).delete()
      const settings = await db.settings.get('main')
      if (settings) {
        const nextActiveChapters = { ...(settings.activeChapterByBook ?? {}) }
        delete nextActiveChapters[id]
        await db.settings.update('main', {
          activeBookId: settings.activeBookId === id ? null : settings.activeBookId,
          featuredBookId: settings.featuredBookId === id ? null : settings.featuredBookId,
          activeChapterByBook: nextActiveChapters,
        })
      }
    },
  )
}

export async function updateBookQuickMeta(
  bookId: string,
  patch: Partial<
    Pick<
      Book,
      | 'title'
      | 'tagline'
      | 'tags'
      | 'targetWords'
      | 'universeGroupId'
      | 'preferredFinish'
      | 'hardcover'
      | 'dailyWordGoal'
      | 'noteBlockTemplates'
      | 'pinned'
    >
  >,
): Promise<void> {
  await db.books.update(bookId, {
    ...patch,
    updatedAt: Date.now(),
  })
}

export async function toggleBookPin(bookId: string): Promise<void> {
  const existing = await db.books.get(bookId)
  if (!existing) return
  await db.books.update(bookId, {
    pinned: !existing.pinned,
    updatedAt: Date.now(),
  })
}

export async function updateChapterMeta(
  chapterId: string,
  patch: {
    status?: ChapterStatus
    partTitle?: string
    summary?: string
    notesBlocks?: Record<string, string>
    footnotes?: ChapterFootnote[]
  },
): Promise<void> {
  await db.chapters.update(chapterId, {
    ...patch,
    updatedAt: Date.now(),
  })
}

export function getTodayKey(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export async function recordDailyWords(delta: number): Promise<void> {
  if (delta <= 0) return
  const key = getTodayKey()
  await db.transaction('rw', db.settings, async () => {
    const existing = await db.settings.get('main')
    if (!existing) return
    const map = { ...(existing.dailyWritingWords ?? {}) }
    map[key] = (map[key] ?? 0) + Math.round(delta)
    await db.settings.update('main', { dailyWritingWords: map })
  })
}

export async function createChapterSnapshot(
  chapter: Chapter,
  label?: string,
): Promise<ChapterSnapshot> {
  const snapshot: ChapterSnapshot = {
    chapterId: chapter.id,
    bookId: chapter.bookId,
    title: chapter.title,
    contentHtml: chapter.contentHtml,
    wordCount: chapter.wordCount,
    label:
      label?.trim() ||
      `Versão de ${new Date().toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })}`,
    createdAt: Date.now(),
  }
  const id = await db.chapterSnapshots.add(snapshot)
  return { ...snapshot, id }
}

export async function restoreChapterSnapshot(snapshotId: number): Promise<ChapterSnapshot | null> {
  const snap = await db.chapterSnapshots.get(snapshotId)
  if (!snap) return null
  await saveChapterContent(snap.chapterId, snap.contentHtml, snap.wordCount)
  return snap
}

export async function deleteChapterSnapshot(snapshotId: number): Promise<void> {
  await db.chapterSnapshots.delete(snapshotId)
}

export const DEFAULT_NOTE_BLOCK_TEMPLATES: readonly ChapterNoteBlockTemplate[] = [
  { id: 'autor', title: 'Autor' },
  { id: 'leitor', title: 'Leitor' },
]

/* Fase 2 (Redesign): Novels Multi-Idioma */
function htmlToPlainText(html: string): string {
  if (!html) return ''
  return html
    .replace(/<\/(p|h1|h2|h3|blockquote|li)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<hr\s*\/?>/gi, '\n\n• • •\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export async function ensureDefaultNovel(
  bookId: string,
  title = 'Minha Novel',
): Promise<NovelProject> {
  const existing = await db.novelProjects.where('bookId').equals(bookId).toArray()
  if (existing.length > 0) return existing[0]
  const now = Date.now()
  const project: NovelProject = {
    id: createId('nvl'),
    bookId,
    title,
    languages: ['PT-BR'],
    activeLanguage: 'PT-BR',
    createdAt: now,
    updatedAt: now,
  }
  await db.novelProjects.put(project)
  return project
}

export async function createNovelProject(
  bookId: string,
  title: string,
): Promise<NovelProject> {
  const now = Date.now()
  const project: NovelProject = {
    id: createId('nvl'),
    bookId,
    title: title.trim() || 'Nova Novel',
    languages: ['PT-BR'],
    activeLanguage: 'PT-BR',
    createdAt: now,
    updatedAt: now,
  }
  await db.novelProjects.put(project)
  return project
}

export async function addNovelLanguage(
  novelId: string,
  lang: string,
): Promise<void> {
  const clean = lang.trim().toUpperCase()
  if (!clean) return
  const novel = await db.novelProjects.get(novelId)
  if (!novel) return
  const languages = novel.languages.includes(clean)
    ? novel.languages
    : [...novel.languages, clean]
  await db.novelProjects.update(novelId, {
    languages,
    activeLanguage: clean,
    updatedAt: Date.now(),
  })
}

export async function setNovelActiveLanguage(
  novelId: string,
  lang: string,
): Promise<void> {
  await db.novelProjects.update(novelId, {
    activeLanguage: lang,
    updatedAt: Date.now(),
  })
}

export interface SendExcerptInput {
  bookId: string
  novelId?: string
  sourceChapterId?: string
  volume: string
  arc: string
  chapterNumber: string
  title: string
  text: string
  lang?: string
}

export async function sendExcerptToNovel(
  input: SendExcerptInput,
): Promise<NovelEpisode> {
  const now = Date.now()
  const novel = input.novelId
    ? (await db.novelProjects.get(input.novelId)) ??
      (await ensureDefaultNovel(input.bookId))
    : await ensureDefaultNovel(input.bookId)

  const lang = (input.lang || novel.activeLanguage || 'PT-BR').toUpperCase()
  const existing = await db.novelEpisodes
    .where('novelId')
    .equals(novel.id)
    .toArray()
  const nextOrder = existing.reduce((m, e) => Math.max(m, e.order), -1) + 1

  const episode: NovelEpisode = {
    id: createId('nep'),
    novelId: novel.id,
    bookId: input.bookId,
    sourceChapterId: input.sourceChapterId,
    volume: input.volume.trim() || 'Sem Volume',
    arc: input.arc.trim() || 'Geral',
    chapterNumber: input.chapterNumber.trim() || String(nextOrder + 1),
    title: input.title.trim() || `Capítulo ${nextOrder + 1}`,
    contentByLang: { [lang]: input.text.trim() },
    statusByLang: { [lang]: 'rascunho' },
    publishedUrlByLang: {},
    order: nextOrder,
    createdAt: now,
    updatedAt: now,
  }
  await db.novelEpisodes.add(episode)
  await db.novelProjects.update(novel.id, { updatedAt: now })
  return episode
}

export async function importChapterToNovel(
  novelId: string,
  chapter: Chapter,
): Promise<NovelEpisode> {
  const novel = await db.novelProjects.get(novelId)
  if (!novel) throw new Error('Novel não encontrada.')
  return sendExcerptToNovel({
    bookId: chapter.bookId,
    novelId,
    sourceChapterId: chapter.id,
    volume: chapter.partTitle?.trim() || 'Volume 1',
    arc: 'Geral',
    chapterNumber: String(chapter.order + 1),
    title: chapter.title,
    text: htmlToPlainText(chapter.contentHtml),
    lang: novel.activeLanguage,
  })
}

export async function updateNovelEpisode(
  id: string,
  patch: Partial<
    Pick<
      NovelEpisode,
      | 'volume'
      | 'arc'
      | 'chapterNumber'
      | 'title'
      | 'contentByLang'
      | 'statusByLang'
      | 'publishedUrlByLang'
    >
  >,
): Promise<void> {
  await db.novelEpisodes.update(id, { ...patch, updatedAt: Date.now() })
}

export async function syncNovelEpisodeFromChapter(id: string): Promise<boolean> {
  const ep = await db.novelEpisodes.get(id)
  if (!ep || !ep.sourceChapterId) return false
  const ch = await db.chapters.get(ep.sourceChapterId)
  if (!ch) return false
  const novel = await db.novelProjects.get(ep.novelId)
  const lang = novel?.activeLanguage || 'PT-BR'
  const text = htmlToPlainText(ch.contentHtml)
  await db.novelEpisodes.update(id, {
    contentByLang: { ...ep.contentByLang, [lang]: text },
    updatedAt: Date.now(),
  })
  return true
}

export async function setNovelEpisodeStatus(
  id: string,
  lang: string,
  status: NovelEpisodeStatus,
): Promise<void> {
  const ep = await db.novelEpisodes.get(id)
  if (!ep) return
  await db.novelEpisodes.update(id, {
    statusByLang: { ...ep.statusByLang, [lang]: status },
    updatedAt: Date.now(),
  })
}

export async function reorderNovelEpisodes(
  novelId: string,
  orderedIds: string[],
): Promise<void> {
  const now = Date.now()
  await db.transaction('rw', db.novelEpisodes, db.novelProjects, async () => {
    for (let i = 0; i < orderedIds.length; i += 1) {
      await db.novelEpisodes.update(orderedIds[i], { order: i, updatedAt: now })
    }
    await db.novelProjects.update(novelId, { updatedAt: now })
  })
}

export async function deleteNovelEpisode(id: string): Promise<void> {
  await db.novelEpisodes.delete(id)
}

export async function addNoteBlockTemplate(
  bookId: string,
  title: string,
): Promise<ChapterNoteBlockTemplate> {
  const book = await db.books.get(bookId)
  const existing = book?.noteBlockTemplates ?? [...DEFAULT_NOTE_BLOCK_TEMPLATES]
  const created: ChapterNoteBlockTemplate = {
    id: createId('blk'),
    title: title.trim() || `Bloco ${existing.length + 1}`,
  }
  await db.books.update(bookId, {
    noteBlockTemplates: [...existing, created],
  })
  return created
}

export async function removeNoteBlockTemplate(
  bookId: string,
  blockId: string,
): Promise<void> {
  const book = await db.books.get(bookId)
  const existing = book?.noteBlockTemplates ?? [...DEFAULT_NOTE_BLOCK_TEMPLATES]
  await db.books.update(bookId, {
    noteBlockTemplates: existing.filter((b) => b.id !== blockId),
  })
}

/* Fase 3 + Pacote B: Universo (Wiki), Acervo, Lixeira e Unificação */
export interface UniverseEntryDraftInput {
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
  subdivision?: string
  catchphrase?: string
  physicalDescription?: string
  personality?: string
  characterArc?: string
  allies?: string
  enemies?: string
}

export async function createUniverseEntry(
  bookId: string,
  input: UniverseEntryDraftInput,
): Promise<UniverseEntry> {
  const now = Date.now()
  const entry: UniverseEntry = {
    id: createId('uni'),
    bookId,
    category: input.category,
    name: input.name.trim() || 'Nova ficha',
    aliases: input.aliases.map((a) => a.trim()).filter(Boolean),
    summary: input.summary.trim(),
    notes: input.notes.trim(),
    imageDataUrl: input.imageDataUrl,
    eyeColor: input.eyeColor?.trim() || undefined,
    hairColor: input.hairColor?.trim() || undefined,
    vitalStatus: input.vitalStatus,
    customFields: input.customFields
      .filter((f) => f.label.trim() || f.value.trim())
      .map((f) => ({
        id: f.id || createId('fld'),
        label: f.label.trim(),
        value: f.value.trim(),
      })),
    tags: input.tags.map((t) => t.trim()).filter(Boolean),
    subdivision: input.subdivision?.trim() || undefined,
    catchphrase: input.catchphrase?.trim() || undefined,
    physicalDescription: input.physicalDescription?.trim() || undefined,
    personality: input.personality?.trim() || undefined,
    characterArc: input.characterArc?.trim() || undefined,
    allies: input.allies?.trim() || undefined,
    enemies: input.enemies?.trim() || undefined,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  }
  await db.universeEntries.add(entry)
  return entry
}

export async function updateUniverseEntry(
  id: string,
  patch: Partial<UniverseEntryDraftInput>,
): Promise<void> {
  const existing = await db.universeEntries.get(id)
  if (!existing) return
  const next: Partial<UniverseEntry> = {
    updatedAt: Date.now(),
  }
  if (patch.category !== undefined) next.category = patch.category
  if (patch.name !== undefined) next.name = patch.name.trim() || existing.name
  if (patch.aliases !== undefined) {
    next.aliases = patch.aliases.map((a) => a.trim()).filter(Boolean)
  }
  if (patch.summary !== undefined) next.summary = patch.summary.trim()
  if (patch.notes !== undefined) next.notes = patch.notes.trim()
  if ('imageDataUrl' in patch) next.imageDataUrl = patch.imageDataUrl
  if ('eyeColor' in patch) next.eyeColor = patch.eyeColor?.trim() || undefined
  if ('hairColor' in patch) next.hairColor = patch.hairColor?.trim() || undefined
  if ('vitalStatus' in patch) next.vitalStatus = patch.vitalStatus
  if ('subdivision' in patch) next.subdivision = patch.subdivision?.trim() || undefined
  if ('catchphrase' in patch) next.catchphrase = patch.catchphrase?.trim() || undefined
  if ('physicalDescription' in patch) {
    next.physicalDescription = patch.physicalDescription?.trim() || undefined
  }
  if ('personality' in patch) next.personality = patch.personality?.trim() || undefined
  if ('characterArc' in patch) next.characterArc = patch.characterArc?.trim() || undefined
  if ('allies' in patch) next.allies = patch.allies?.trim() || undefined
  if ('enemies' in patch) next.enemies = patch.enemies?.trim() || undefined
  if (patch.customFields !== undefined) {
    next.customFields = patch.customFields
      .filter((f) => f.label.trim() || f.value.trim())
      .map((f) => ({
        id: f.id || createId('fld'),
        label: f.label.trim(),
        value: f.value.trim(),
      }))
  }
  if (patch.tags !== undefined) {
    next.tags = patch.tags.map((t) => t.trim()).filter(Boolean)
  }
  await db.universeEntries.update(id, next)
}

/* Fase 3 (Redesign): Roteiro (Lista / Corkboard + Templates) */
export async function createOutlineScene(
  bookId: string,
  input?: Partial<Pick<OutlineScene, 'title' | 'synopsis' | 'color' | 'imageDataUrl'>>,
): Promise<OutlineScene> {
  const now = Date.now()
  const existing = await db.outlineScenes.where('bookId').equals(bookId).toArray()
  const nextOrder = existing.reduce((m, s) => Math.max(m, s.order), -1) + 1
  const scene: OutlineScene = {
    id: createId('scn'),
    bookId,
    title: input?.title?.trim() || `Cena ${nextOrder + 1}`,
    synopsis: input?.synopsis?.trim() || '',
    color: input?.color || '#6b9fd6',
    imageDataUrl: input?.imageDataUrl,
    order: nextOrder,
    createdAt: now,
    updatedAt: now,
  }
  await db.outlineScenes.add(scene)
  return scene
}

export async function updateOutlineScene(
  id: string,
  patch: Partial<Pick<OutlineScene, 'title' | 'synopsis' | 'color' | 'imageDataUrl'>>,
): Promise<void> {
  await db.outlineScenes.update(id, { ...patch, updatedAt: Date.now() })
}

export async function deleteOutlineScene(id: string): Promise<void> {
  await db.outlineScenes.delete(id)
}

export async function reorderOutlineScenes(
  bookId: string,
  orderedIds: string[],
): Promise<void> {
  const now = Date.now()
  await db.transaction('rw', db.outlineScenes, async () => {
    for (let i = 0; i < orderedIds.length; i += 1) {
      await db.outlineScenes.update(orderedIds[i], { order: i, updatedAt: now })
    }
    void bookId
  })
}

export async function applyOutlineTemplate(
  bookId: string,
  beats: Array<{ title: string; synopsis: string; color: string }>,
  replaceExisting = false,
): Promise<void> {
  const now = Date.now()
  await db.transaction('rw', db.outlineScenes, async () => {
    let startOrder = 0
    if (replaceExisting) {
      await db.outlineScenes.where('bookId').equals(bookId).delete()
    } else {
      const existing = await db.outlineScenes.where('bookId').equals(bookId).toArray()
      startOrder = existing.reduce((m, s) => Math.max(m, s.order), -1) + 1
    }
    const items: OutlineScene[] = beats.map((beat, idx) => ({
      id: createId('scn'),
      bookId,
      title: beat.title,
      synopsis: beat.synopsis,
      color: beat.color,
      order: startOrder + idx,
      createdAt: now,
      updatedAt: now,
    }))
    if (items.length > 0) {
      await db.outlineScenes.bulkAdd(items)
    }
  })
}

export async function saveCustomOutlineTemplate(
  name: string,
  scenes: OutlineScene[],
): Promise<OutlineTemplateRecord> {
  const tpl: OutlineTemplateRecord = {
    id: createId('tpl'),
    name: name.trim() || 'Meu modelo',
    beats: scenes.map((s) => ({
      title: s.title,
      synopsis: s.synopsis,
      color: s.color,
    })),
    createdAt: Date.now(),
  }
  await db.outlineTemplates.put(tpl)
  return tpl
}

export async function deleteCustomOutlineTemplate(id: string): Promise<void> {
  await db.outlineTemplates.delete(id)
}

export async function softDeleteUniverseEntry(id: string): Promise<void> {
  await db.universeEntries.update(id, { deletedAt: Date.now(), updatedAt: Date.now() })
}

export async function restoreUniverseEntry(id: string): Promise<void> {
  await db.universeEntries.update(id, { deletedAt: null, updatedAt: Date.now() })
}

export async function addUniverseAsset(
  bookId: string,
  title: string,
  imageDataUrl: string,
  tag?: string,
): Promise<UniverseAsset> {
  const asset: UniverseAsset = {
    id: createId('ast'),
    bookId,
    title: title.trim() || 'Imagem',
    imageDataUrl,
    tag: tag?.trim() || undefined,
    createdAt: Date.now(),
  }
  await db.universeAssets.add(asset)
  return asset
}

export async function deleteUniverseAsset(id: string): Promise<void> {
  await db.universeAssets.delete(id)
}

export async function setBookUniverseGroup(
  bookId: string,
  groupId: string | undefined,
): Promise<void> {
  await db.books.update(bookId, { universeGroupId: groupId, updatedAt: Date.now() })
}

export async function deleteUniverseEntry(id: string): Promise<void> {
  const now = Date.now()
  await db.transaction(
    'rw',
    db.universeEntries,
    db.plotBoards,
    db.fantasyMaps,
    async () => {
      const entry = await db.universeEntries.get(id)
      if (!entry) return
      const { bookId } = entry
      await db.universeEntries.delete(id)

      const board = await db.plotBoards.get(bookId)
      if (board) {
        const cleanedNodes = board.nodes.map((node) => ({
          ...node,
          linkedEntryIds: node.linkedEntryIds.filter((eid) => eid !== id),
        }))
        await db.plotBoards.update(bookId, { nodes: cleanedNodes, updatedAt: now })
      }

      const mapRecord = await db.fantasyMaps.get(bookId)
      if (mapRecord) {
        const cleanedStamps = mapRecord.stamps.map((stamp) =>
          stamp.linkedEntryId === id
            ? { ...stamp, linkedEntryId: undefined }
            : stamp,
        )
        await db.fantasyMaps.update(bookId, { stamps: cleanedStamps, updatedAt: now })
      }
    },
  )
}

export async function savePlotBoard(
  bookId: string,
  nodes: PlotCardNode[],
  edges: PlotConnectionEdge[],
  extra?: Partial<Pick<PlotBoardRecord, 'boards' | 'activeBoardId' | 'legendItems'>>,
): Promise<void> {
  const existing = await db.plotBoards.get(bookId)
  await db.plotBoards.put({
    bookId,
    nodes,
    edges,
    boards: extra?.boards ?? existing?.boards,
    activeBoardId: extra?.activeBoardId ?? existing?.activeBoardId,
    legendItems: extra?.legendItems ?? existing?.legendItems,
    updatedAt: Date.now(),
  })
}

export async function saveFantasyMap(
  record: Omit<FantasyMapRecord, 'updatedAt'>,
): Promise<void> {
  await db.fantasyMaps.put({
    ...record,
    updatedAt: Date.now(),
  })
}

/* Fase 4 (Redesign): Agenda — Rumo ao Lançamento */
function defaultLaunchDateIso(): string {
  const d = new Date()
  d.setDate(d.getDate() + 120)
  return d.toISOString().slice(0, 10)
}

export async function saveLaunchGoal(
  bookId: string,
  patch: Partial<Pick<LaunchGoalRecord, 'targetDate' | 'completedStages'>>,
): Promise<LaunchGoalRecord> {
  const existing = await db.launchGoals.get(bookId)
  const record: LaunchGoalRecord = {
    bookId,
    targetDate: patch.targetDate ?? existing?.targetDate ?? defaultLaunchDateIso(),
    completedStages: patch.completedStages ?? existing?.completedStages ?? [],
    updatedAt: Date.now(),
  }
  await db.launchGoals.put(record)
  return record
}

export async function toggleLaunchStage(
  bookId: string,
  stage: LaunchStageId,
): Promise<void> {
  const existing = await db.launchGoals.get(bookId)
  const current = existing?.completedStages ?? []
  const next = current.includes(stage)
    ? current.filter((s) => s !== stage)
    : [...current, stage]
  await saveLaunchGoal(bookId, {
    targetDate: existing?.targetDate ?? defaultLaunchDateIso(),
    completedStages: next,
  })
}

export async function createAgendaTask(input: {
  bookId: string | null
  title: string
  bucket: AgendaTaskBucket
  dueDate?: string
}): Promise<AgendaTask> {
  const now = Date.now()
  const task: AgendaTask = {
    id: createId('tsk'),
    bookId: input.bookId,
    title: input.title.trim() || 'Nova tarefa',
    bucket: input.bucket,
    dueDate: input.dueDate || undefined,
    done: false,
    createdAt: now,
    updatedAt: now,
  }
  await db.agendaTasks.add(task)
  return task
}

export async function updateAgendaTask(
  id: string,
  patch: Partial<Pick<AgendaTask, 'title' | 'bucket' | 'dueDate' | 'done' | 'bookId'>>,
): Promise<void> {
  await db.agendaTasks.update(id, { ...patch, updatedAt: Date.now() })
}

export async function deleteAgendaTask(id: string): Promise<void> {
  await db.agendaTasks.delete(id)
}

/* Fase 4: Diagramação, Capa Canva e Exportação */
export async function saveTypesettingConfig(
  config: Omit<TypesettingConfig, 'updatedAt'>,
): Promise<void> {
  await db.typesettingConfigs.put({
    ...config,
    updatedAt: Date.now(),
  })
}

export async function saveCoverDesign(
  design: Omit<CoverDesignRecord, 'updatedAt'>,
): Promise<void> {
  await db.coverDesigns.put({
    ...design,
    updatedAt: Date.now(),
  })
}

export async function applyCoverImageToBook(
  bookId: string,
  dataUrl: string,
  patchCover?: Partial<CoverConfig>,
): Promise<void> {
  const now = Date.now()
  await db.transaction('rw', db.books, db.activities, async () => {
    const book = await db.books.get(bookId)
    if (!book) return
    await db.books.update(bookId, {
      cover: {
        ...book.cover,
        ...patchCover,
        customImageDataUrl: dataUrl,
      },
      updatedAt: now,
    })
    await db.activities.add({
      bookId,
      bookTitle: book.title,
      type: 'capa',
      message: 'Nova capa aplicada a partir do Estúdio de Capa (Canva).',
      timestamp: now,
    })
  })
}

export async function recordExportActivity(
  bookId: string,
  format: 'PDF' | 'EPUB',
  filename: string,
  details: string,
): Promise<void> {
  const now = Date.now()
  await db.transaction('rw', db.books, db.activities, async () => {
    const book = await db.books.get(bookId)
    if (!book) return
    await db.activities.add({
      bookId,
      bookTitle: book.title,
      type: 'exportacao',
      message: `Exportação ${format} concluída: ${filename} (${details}).`,
      timestamp: now,
    })
  })
}

export async function updateEditorPrefs(
  patch: Partial<EditorPreferences>,
): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const existing = await db.settings.get('main')
    const currentPrefs = resolveEditorPrefs(existing)
    const nextPrefs: EditorPreferences = { ...currentPrefs, ...patch }
    if (!existing) {
      await db.settings.put({ ...DEFAULT_SETTINGS, editorPrefs: nextPrefs, key: 'main' })
      return
    }
    await db.settings.update('main', { editorPrefs: nextPrefs })
  })
}

export async function setActiveChapterForBook(
  bookId: string,
  chapterId: string | null,
): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const existing = await db.settings.get('main')
    const map: Record<string, string> = { ...(existing?.activeChapterByBook ?? {}) }
    if (chapterId) {
      map[bookId] = chapterId
    } else {
      delete map[bookId]
    }
    if (!existing) {
      await db.settings.put({
        ...DEFAULT_SETTINGS,
        activeChapterByBook: map,
        key: 'main',
      })
      return
    }
    await db.settings.update('main', { activeChapterByBook: map })
  })
}

async function syncBookWordsFromChapters(bookId: string, now: number): Promise<void> {
  const chapters = await db.chapters.where('bookId').equals(bookId).toArray()
  const totalWords = chapters.reduce((sum, ch) => sum + Math.max(0, ch.wordCount), 0)
  await db.books.update(bookId, {
    currentWords: totalWords,
    updatedAt: now,
  })
}

export async function ensureFirstChapter(bookId: string): Promise<Chapter | null> {
  const now = Date.now()
  let created: Chapter | null = null

  await db.transaction('rw', db.chapters, db.settings, async () => {
    const count = await db.chapters.where('bookId').equals(bookId).count()
    if (count > 0) return

    created = {
      id: createId('ch'),
      bookId,
      title: 'Capítulo 1',
      order: 0,
      contentHtml: '<p></p>',
      wordCount: 0,
      createdAt: now,
      updatedAt: now,
    }
    await db.chapters.add(created)

    const settings = await db.settings.get('main')
    if (settings) {
      const map: Record<string, string> = { ...(settings.activeChapterByBook ?? {}) }
      map[bookId] = created.id
      await db.settings.update('main', { activeChapterByBook: map })
    }
  })

  return created
}

export async function createChapter(
  bookId: string,
  title?: string,
  contentHtml = '<p></p>',
  wordCount = 0,
): Promise<Chapter> {
  const now = Date.now()
  let created!: Chapter

  await db.transaction('rw', db.chapters, db.books, db.settings, async () => {
    const existing = await db.chapters.where('bookId').equals(bookId).toArray()
    const maxOrder = existing.reduce((max, ch) => Math.max(max, ch.order), -1)
    const order = maxOrder + 1

    created = {
      id: createId('ch'),
      bookId,
      title: title?.trim() || `Capítulo ${order + 1}`,
      order,
      contentHtml: contentHtml || '<p></p>',
      wordCount: Math.max(0, Math.round(wordCount)),
      createdAt: now,
      updatedAt: now,
    }

    await db.chapters.add(created)
    if (existing.length > 0 || wordCount > 0) {
      await syncBookWordsFromChapters(bookId, now)
    }

    const settings = await db.settings.get('main')
    const map: Record<string, string> = { ...(settings?.activeChapterByBook ?? {}) }
    map[bookId] = created.id
    if (settings) {
      await db.settings.update('main', { activeChapterByBook: map })
    }
  })

  return created
}

export async function renameChapter(
  chapterId: string,
  newTitle: string,
): Promise<void> {
  const trimmed = newTitle.trim()
  if (!trimmed) return
  const now = Date.now()
  await db.chapters.update(chapterId, { title: trimmed, updatedAt: now })
}

export async function reorderChapters(
  bookId: string,
  orderedIds: string[],
): Promise<void> {
  const now = Date.now()
  await db.transaction('rw', db.chapters, db.books, async () => {
    for (let index = 0; index < orderedIds.length; index += 1) {
      await db.chapters.update(orderedIds[index], { order: index, updatedAt: now })
    }
    await db.books.update(bookId, { updatedAt: now })
  })
}

export async function saveChapterContent(
  chapterId: string,
  contentHtml: string,
  wordCount: number,
): Promise<void> {
  const now = Date.now()
  await db.transaction('rw', db.chapters, db.books, db.settings, async () => {
    const chapter = await db.chapters.get(chapterId)
    if (!chapter) return
    const wordDelta = Math.max(0, Math.round(wordCount)) - chapter.wordCount
    await db.chapters.update(chapterId, {
      contentHtml,
      wordCount: Math.max(0, Math.round(wordCount)),
      updatedAt: now,
    })
    await syncBookWordsFromChapters(chapter.bookId, now)
    if (wordDelta > 0) {
      await recordDailyWords(wordDelta)
    }
  })
}

export async function deleteChapter(chapterId: string): Promise<void> {
  const now = Date.now()
  await db.transaction('rw', db.chapters, db.books, db.settings, async () => {
    const chapter = await db.chapters.get(chapterId)
    if (!chapter) return
    const { bookId } = chapter
    await db.chapters.delete(chapterId)

    const remaining = (await db.chapters.where('bookId').equals(bookId).toArray()).sort(
      (a, b) => a.order - b.order,
    )
    for (let i = 0; i < remaining.length; i += 1) {
      if (remaining[i].order !== i) {
        await db.chapters.update(remaining[i].id, { order: i })
      }
    }

    if (remaining.length > 0) {
      await syncBookWordsFromChapters(bookId, now)
    } else {
      await db.books.update(bookId, { updatedAt: now })
    }

    const settings = await db.settings.get('main')
    if (settings?.activeChapterByBook?.[bookId] === chapterId) {
      const map: Record<string, string> = { ...(settings.activeChapterByBook ?? {}) }
      if (remaining.length > 0) {
        map[bookId] = remaining[0].id
      } else {
        delete map[bookId]
      }
      await db.settings.update('main', { activeChapterByBook: map })
    }
  })
}

export async function importChaptersIntoBook(
  bookId: string,
  imported: Array<{ title: string; contentHtml: string; wordCount: number }>,
  sourceFileName: string,
): Promise<Chapter[]> {
  if (imported.length === 0) return []
  const now = Date.now()
  const createdList: Chapter[] = []

  await db.transaction(
    'rw',
    db.chapters,
    db.books,
    db.activities,
    db.settings,
    async () => {
      const book = await db.books.get(bookId)
      if (!book) {
        throw new Error('Livro não encontrado para importação.')
      }

      const existing = await db.chapters.where('bookId').equals(bookId).toArray()
      let nextOrder = existing.reduce((max, ch) => Math.max(max, ch.order), -1) + 1
      let totalImportedWords = 0

      for (const entry of imported) {
        const chapter: Chapter = {
          id: createId('ch'),
          bookId,
          title: entry.title.trim() || `Capítulo ${nextOrder + 1}`,
          order: nextOrder,
          contentHtml: entry.contentHtml || '<p></p>',
          wordCount: Math.max(0, Math.round(entry.wordCount)),
          createdAt: now,
          updatedAt: now,
        }
        nextOrder += 1
        totalImportedWords += chapter.wordCount
        await db.chapters.add(chapter)
        createdList.push(chapter)
      }

      await syncBookWordsFromChapters(bookId, now)

      const settings = await db.settings.get('main')
      const map: Record<string, string> = { ...(settings?.activeChapterByBook ?? {}) }
      map[bookId] = createdList[0].id
      if (settings) {
        await db.settings.update('main', { activeChapterByBook: map })
      }

      await db.activities.add({
        bookId,
        bookTitle: book.title,
        type: 'importacao',
        message: `${createdList.length} capítulo(s) importado(s) de "${sourceFileName}".`,
        wordsDelta: totalImportedWords,
        timestamp: now,
      })
    },
  )

  return createdList
}

export async function openBook(id: string): Promise<void> {
  const now = Date.now()
  await db.transaction('rw', db.books, db.activities, db.settings, async () => {
    const book = await db.books.get(id)
    if (!book) return

    await db.books.update(id, { lastOpenedAt: now })
    await db.settings.update('main', { activeBookId: id })
    await db.activities.add({
      bookId: id,
      bookTitle: book.title,
      type: 'abertura',
      message: 'Livro aberto no estúdio.',
      timestamp: now,
    })
  })
}

export async function closeActiveBook(): Promise<void> {
  await updateSettings({ activeBookId: null })
}

export async function recordBookProgress(
  bookId: string,
  wordsDelta: number,
  minutesDelta: number,
  note?: string,
): Promise<void> {
  const now = Date.now()
  const safeWords = Math.round(wordsDelta)
  const safeMinutes = Math.max(0, Math.round(minutesDelta))

  await db.transaction('rw', db.books, db.activities, async () => {
    const book = await db.books.get(bookId)
    if (!book) return

    const nextWords = Math.max(0, book.currentWords + safeWords)
    const nextMinutes = book.totalWritingMinutes + safeMinutes

    await db.books.update(bookId, {
      currentWords: nextWords,
      totalWritingMinutes: nextMinutes,
      updatedAt: now,
    })

    const detail = note?.trim()
      ? note.trim()
      : `Sessão registrada: ${safeWords >= 0 ? '+' : ''}${safeWords.toLocaleString('pt-BR')} palavras${safeMinutes > 0 ? ` em ${safeMinutes} min` : ''}.`

    await db.activities.add({
      bookId,
      bookTitle: book.title,
      type: 'progresso',
      message: detail,
      wordsDelta: safeWords,
      minutesDelta: safeMinutes > 0 ? safeMinutes : undefined,
      timestamp: now,
    })
  })
}

export async function addCustomFileTrack(
  file: File,
  title: string,
  genre: AudioTrackGenre,
): Promise<CustomAudioTrack> {
  const track: CustomAudioTrack = {
    id: createId('track'),
    title: title.trim() || file.name.replace(/\.[^.]+$/, ''),
    subtitle: 'Áudio local (IndexedDB)',
    genre,
    source: 'file',
    blob: file,
    mimeType: file.type || 'audio/mpeg',
    createdAt: Date.now(),
  }
  await db.customTracks.add(track)
  return track
}

export async function addCustomUrlTrack(
  url: string,
  title: string,
  genre: AudioTrackGenre,
): Promise<CustomAudioTrack> {
  const cleanUrl = url.trim()
  const parsed = new URL(cleanUrl)
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Informe uma URL válida começando com https:// ou http://.')
  }

  const track: CustomAudioTrack = {
    id: createId('track'),
    title: title.trim() || parsed.hostname,
    subtitle: 'Stream configurado',
    genre,
    source: 'url',
    url: cleanUrl,
    createdAt: Date.now(),
  }
  await db.customTracks.add(track)
  return track
}

export async function deleteCustomTrack(id: string): Promise<void> {
  await db.transaction('rw', db.customTracks, db.settings, async () => {
    await db.customTracks.delete(id)
    const settings = await db.settings.get('main')
    if (settings?.radioTrackId === id) {
      await db.settings.update('main', { radioTrackId: 'dragon-hearth' })
    }
  })
}

export async function exportStudioBackup(): Promise<StudioBackupPayload> {
  const [
    books,
    chapters,
    chapterSnapshots,
    universeEntries,
    universeAssets,
    plotBoards,
    fantasyMaps,
    typesettingConfigs,
    coverDesigns,
    novelProjects,
    novelEpisodes,
    outlineScenes,
    outlineTemplates,
    launchGoals,
    agendaTasks,
    activities,
    settings,
  ] = await Promise.all([
    db.books.toArray(),
    db.chapters.toArray(),
    db.chapterSnapshots.toArray(),
    db.universeEntries.toArray(),
    db.universeAssets.toArray(),
    db.plotBoards.toArray(),
    db.fantasyMaps.toArray(),
    db.typesettingConfigs.toArray(),
    db.coverDesigns.toArray(),
    db.novelProjects.toArray(),
    db.novelEpisodes.toArray(),
    db.outlineScenes.toArray(),
    db.outlineTemplates.toArray(),
    db.launchGoals.toArray(),
    db.agendaTasks.toArray(),
    db.activities.orderBy('timestamp').toArray(),
    db.settings.get('main'),
  ])

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    books,
    chapters,
    chapterSnapshots,
    universeEntries,
    universeAssets,
    plotBoards,
    fantasyMaps,
    typesettingConfigs,
    coverDesigns,
    novelProjects,
    novelEpisodes,
    outlineScenes,
    outlineTemplates,
    launchGoals,
    agendaTasks,
    activities,
    settings: settings
      ? {
          activeSkin: settings.activeSkin,
          radioTrackId: settings.radioTrackId,
          radioVolume: settings.radioVolume,
          radioMuted: settings.radioMuted,
          librarySort: settings.librarySort,
          libraryView: settings.libraryView,
          editorPrefs: settings.editorPrefs,
          activeChapterByBook: settings.activeChapterByBook,
          homeWidgets: settings.homeWidgets,
          dailyWritingWords: settings.dailyWritingWords,
          challengeIndex: settings.challengeIndex,
          pinnedChallengeIndex: settings.pinnedChallengeIndex,
          shelfBookendStyle: settings.shelfBookendStyle,
          featuredBookId: settings.featuredBookId,
        }
      : {},
  }
}

export async function importStudioBackup(
  payload: StudioBackupPayload,
): Promise<number> {
  if (payload.version !== 1 || !Array.isArray(payload.books)) {
    throw new Error('Arquivo de backup inválido ou incompatível.')
  }

  const now = Date.now()
  let importedCount = 0

  await runWithoutMutationTracking(() =>
    db.transaction(
      'rw',
      [
      db.books,
      db.chapters,
      db.chapterSnapshots,
      db.universeEntries,
      db.universeAssets,
      db.plotBoards,
      db.fantasyMaps,
      db.typesettingConfigs,
      db.coverDesigns,
      db.novelProjects,
      db.novelEpisodes,
      db.outlineScenes,
      db.outlineTemplates,
      db.launchGoals,
      db.agendaTasks,
      db.activities,
      db.settings,
    ],
    async () => {
      for (const book of payload.books) {
        if (!book.id || !book.title) continue
        await db.books.put(book)
        importedCount += 1
      }

      if (Array.isArray(payload.chapters)) {
        for (const ch of payload.chapters) {
          if (!ch.id || !ch.bookId) continue
          await db.chapters.put(ch)
        }
      }

      if (Array.isArray(payload.chapterSnapshots)) {
        for (const snap of payload.chapterSnapshots) {
          if (!snap.chapterId || !snap.bookId) continue
          await db.chapterSnapshots.add({
            chapterId: snap.chapterId,
            bookId: snap.bookId,
            title: snap.title || 'Capítulo',
            contentHtml: snap.contentHtml || '<p></p>',
            wordCount: Math.max(0, Math.round(snap.wordCount || 0)),
            label: snap.label || 'Versão importada',
            createdAt: snap.createdAt || now,
          })
        }
      }

      if (Array.isArray(payload.universeEntries)) {
        for (const entry of payload.universeEntries) {
          if (!entry.id || !entry.bookId) continue
          await db.universeEntries.put(entry)
        }
      }

      if (Array.isArray(payload.universeAssets)) {
        for (const asset of payload.universeAssets) {
          if (!asset.id || !asset.bookId || !asset.imageDataUrl) continue
          await db.universeAssets.put(asset)
        }
      }

      if (Array.isArray(payload.plotBoards)) {
        for (const board of payload.plotBoards) {
          if (!board.bookId) continue
          await db.plotBoards.put(board)
        }
      }

      if (Array.isArray(payload.fantasyMaps)) {
        for (const mapRec of payload.fantasyMaps) {
          if (!mapRec.bookId) continue
          await db.fantasyMaps.put(mapRec)
        }
      }

      if (Array.isArray(payload.typesettingConfigs)) {
        for (const cfg of payload.typesettingConfigs) {
          if (!cfg.bookId) continue
          await db.typesettingConfigs.put(cfg)
        }
      }

      if (Array.isArray(payload.coverDesigns)) {
        for (const design of payload.coverDesigns) {
          if (!design.bookId) continue
          await db.coverDesigns.put(design)
        }
      }

      if (Array.isArray(payload.novelProjects)) {
        for (const np of payload.novelProjects) {
          if (!np.id || !np.bookId) continue
          await db.novelProjects.put(np)
        }
      }

      if (Array.isArray(payload.novelEpisodes)) {
        for (const ep of payload.novelEpisodes) {
          if (!ep.id || !ep.novelId || !ep.bookId) continue
          await db.novelEpisodes.put(ep)
        }
      }

      if (Array.isArray(payload.outlineScenes)) {
        for (const scn of payload.outlineScenes) {
          if (!scn.id || !scn.bookId) continue
          await db.outlineScenes.put(scn)
        }
      }

      if (Array.isArray(payload.outlineTemplates)) {
        for (const tpl of payload.outlineTemplates) {
          if (!tpl.id || !tpl.name) continue
          await db.outlineTemplates.put(tpl)
        }
      }

      if (Array.isArray(payload.launchGoals)) {
        for (const goal of payload.launchGoals) {
          if (!goal.bookId) continue
          await db.launchGoals.put(goal)
        }
      }

      if (Array.isArray(payload.agendaTasks)) {
        for (const task of payload.agendaTasks) {
          if (!task.id || !task.title) continue
          await db.agendaTasks.put(task)
        }
      }

      if (Array.isArray(payload.activities)) {
        const sanitized = payload.activities
          .filter((a) => Boolean(a.bookId && a.message))
          .map((a) => ({
            bookId: a.bookId,
            bookTitle: a.bookTitle || 'Livro',
            type: a.type || 'importacao',
            message: a.message,
            wordsDelta: a.wordsDelta,
            minutesDelta: a.minutesDelta,
            timestamp: a.timestamp || now,
          }))
        if (sanitized.length > 0) {
          await db.activities.bulkAdd(sanitized)
        }
      }

      if (payload.settings) {
        const existing = await db.settings.get('main')
        await db.settings.put({
          ...DEFAULT_SETTINGS,
          ...existing,
          ...payload.settings,
          key: 'main',
          seeded: true,
        })
      }
    },
  ),
  )

  return importedCount
}
