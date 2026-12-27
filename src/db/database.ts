import Dexie, { type EntityTable } from 'dexie'
import { notifyLocalMutation } from '@/features/sync/localMutationTracker'
import type {
  AgendaTask,
  AppSettings,
  Book,
  BookActivity,
  Chapter,
  ChapterSnapshot,
  CoverDesignRecord,
  CustomAudioTrack,
  FantasyMapRecord,
  LaunchGoalRecord,
  NovelEpisode,
  NovelProject,
  OutlineScene,
  OutlineTemplateRecord,
  PlotBoardRecord,
  TypesettingConfig,
  UniverseAsset,
  UniverseEntry,
} from '@/types/studio'

export class TheBooksDatabase extends Dexie {
  books!: EntityTable<Book, 'id'>
  activities!: EntityTable<BookActivity, 'id'>
  customTracks!: EntityTable<CustomAudioTrack, 'id'>
  settings!: EntityTable<AppSettings, 'key'>
  chapters!: EntityTable<Chapter, 'id'>
  chapterSnapshots!: EntityTable<ChapterSnapshot, 'id'>
  universeEntries!: EntityTable<UniverseEntry, 'id'>
  universeAssets!: EntityTable<UniverseAsset, 'id'>
  plotBoards!: EntityTable<PlotBoardRecord, 'bookId'>
  fantasyMaps!: EntityTable<FantasyMapRecord, 'bookId'>
  typesettingConfigs!: EntityTable<TypesettingConfig, 'bookId'>
  coverDesigns!: EntityTable<CoverDesignRecord, 'bookId'>
  novelProjects!: EntityTable<NovelProject, 'id'>
  novelEpisodes!: EntityTable<NovelEpisode, 'id'>
  outlineScenes!: EntityTable<OutlineScene, 'id'>
  outlineTemplates!: EntityTable<OutlineTemplateRecord, 'id'>
  launchGoals!: EntityTable<LaunchGoalRecord, 'bookId'>
  agendaTasks!: EntityTable<AgendaTask, 'id'>

  constructor() {
    super('thebooks_studio_db')

    this.version(1).stores({
      books: 'id, title, genre, status, updatedAt, createdAt, lastOpenedAt',
      activities: '++id, bookId, timestamp, type',
      customTracks: 'id, genre, createdAt',
      settings: 'key',
    })

    this.version(2).stores({
      books: 'id, title, genre, status, updatedAt, createdAt, lastOpenedAt',
      activities: '++id, bookId, timestamp, type',
      customTracks: 'id, genre, createdAt',
      settings: 'key',
      chapters: 'id, bookId, order, [bookId+order], updatedAt',
    })

    this.version(3).stores({
      books: 'id, title, genre, status, updatedAt, createdAt, lastOpenedAt',
      activities: '++id, bookId, timestamp, type',
      customTracks: 'id, genre, createdAt',
      settings: 'key',
      chapters: 'id, bookId, order, [bookId+order], updatedAt',
      universeEntries: 'id, bookId, category, name, updatedAt',
      plotBoards: 'bookId, updatedAt',
      fantasyMaps: 'bookId, updatedAt',
    })

    this.version(4).stores({
      books: 'id, title, genre, status, updatedAt, createdAt, lastOpenedAt',
      activities: '++id, bookId, timestamp, type',
      customTracks: 'id, genre, createdAt',
      settings: 'key',
      chapters: 'id, bookId, order, [bookId+order], updatedAt',
      universeEntries: 'id, bookId, category, name, updatedAt',
      plotBoards: 'bookId, updatedAt',
      fantasyMaps: 'bookId, updatedAt',
      typesettingConfigs: 'bookId, updatedAt',
      coverDesigns: 'bookId, updatedAt',
    })

    this.version(5).stores({
      books: 'id, title, genre, status, updatedAt, createdAt, lastOpenedAt',
      activities: '++id, bookId, timestamp, type',
      customTracks: 'id, genre, createdAt',
      settings: 'key',
      chapters: 'id, bookId, order, [bookId+order], updatedAt',
      chapterSnapshots: '++id, chapterId, bookId, createdAt',
      universeEntries: 'id, bookId, category, name, updatedAt',
      universeAssets: 'id, bookId, createdAt',
      plotBoards: 'bookId, updatedAt',
      fantasyMaps: 'bookId, updatedAt',
      typesettingConfigs: 'bookId, updatedAt',
      coverDesigns: 'bookId, updatedAt',
    })

    this.version(6).stores({
      books: 'id, title, genre, status, updatedAt, createdAt, lastOpenedAt',
      activities: '++id, bookId, timestamp, type',
      customTracks: 'id, genre, createdAt',
      settings: 'key',
      chapters: 'id, bookId, order, [bookId+order], updatedAt',
      chapterSnapshots: '++id, chapterId, bookId, createdAt',
      universeEntries: 'id, bookId, category, name, updatedAt',
      universeAssets: 'id, bookId, createdAt',
      plotBoards: 'bookId, updatedAt',
      fantasyMaps: 'bookId, updatedAt',
      typesettingConfigs: 'bookId, updatedAt',
      coverDesigns: 'bookId, updatedAt',
      novelProjects: 'id, bookId, updatedAt',
      novelEpisodes: 'id, novelId, bookId, order, [novelId+order], updatedAt',
    })

    this.version(7).stores({
      books: 'id, title, genre, status, updatedAt, createdAt, lastOpenedAt',
      activities: '++id, bookId, timestamp, type',
      customTracks: 'id, genre, createdAt',
      settings: 'key',
      chapters: 'id, bookId, order, [bookId+order], updatedAt',
      chapterSnapshots: '++id, chapterId, bookId, createdAt',
      universeEntries: 'id, bookId, category, name, updatedAt',
      universeAssets: 'id, bookId, createdAt',
      plotBoards: 'bookId, updatedAt',
      fantasyMaps: 'bookId, updatedAt',
      typesettingConfigs: 'bookId, updatedAt',
      coverDesigns: 'bookId, updatedAt',
      novelProjects: 'id, bookId, updatedAt',
      novelEpisodes: 'id, novelId, bookId, order, [novelId+order], updatedAt',
      outlineScenes: 'id, bookId, order, [bookId+order], updatedAt',
      outlineTemplates: 'id, name, createdAt',
    })

    this.version(8).stores({
      books: 'id, title, genre, status, updatedAt, createdAt, lastOpenedAt',
      activities: '++id, bookId, timestamp, type',
      customTracks: 'id, genre, createdAt',
      settings: 'key',
      chapters: 'id, bookId, order, [bookId+order], updatedAt',
      chapterSnapshots: '++id, chapterId, bookId, createdAt',
      universeEntries: 'id, bookId, category, name, updatedAt',
      universeAssets: 'id, bookId, createdAt',
      plotBoards: 'bookId, updatedAt',
      fantasyMaps: 'bookId, updatedAt',
      typesettingConfigs: 'bookId, updatedAt',
      coverDesigns: 'bookId, updatedAt',
      novelProjects: 'id, bookId, updatedAt',
      novelEpisodes: 'id, novelId, bookId, order, [novelId+order], updatedAt',
      outlineScenes: 'id, bookId, order, [bookId+order], updatedAt',
      outlineTemplates: 'id, name, createdAt',
      launchGoals: 'bookId, updatedAt',
      agendaTasks: 'id, bookId, bucket, done, dueDate, updatedAt',
    })

    const contentTableNames = [
      'books',
      'chapters',
      'chapterSnapshots',
      'universeEntries',
      'universeAssets',
      'plotBoards',
      'fantasyMaps',
      'typesettingConfigs',
      'coverDesigns',
      'novelProjects',
      'novelEpisodes',
      'outlineScenes',
      'outlineTemplates',
      'launchGoals',
      'agendaTasks',
    ] as const

    for (const tableName of contentTableNames) {
      const table = this.table(tableName)
      table.hook('creating', () => {
        notifyLocalMutation()
      })
      table.hook('updating', (modifications: object) => {
        if (tableName === 'books') {
          const keys = Object.keys(modifications)
          if (keys.length > 0 && keys.every((k) => k === 'lastOpenedAt')) {
            return
          }
        }
        notifyLocalMutation()
      })
      table.hook('deleting', () => {
        notifyLocalMutation()
      })
    }
  }
}

export const db = new TheBooksDatabase()
