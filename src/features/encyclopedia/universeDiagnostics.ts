import { extractPlainTextFromHtml } from '@/features/editor/editorialMetrics'
import type { Chapter, UniverseEntry } from '@/types/studio'

export interface EntryCompleteness {
  filled: number
  total: number
}

export interface EntryAppearanceStats {
  entryId: string
  name: string
  totalMentions: number
  chapterCount: number
}

export interface UniverseDiagnostics {
  totalEntries: number
  characterCount: number
  missingInChapters: UniverseEntry[]
  charactersWithoutCatchphrase: UniverseEntry[]
  topCharacter: EntryAppearanceStats | null
  appearancesById: Map<string, EntryAppearanceStats>
  totalChapters: number
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function computeEntryCompleteness(entry: UniverseEntry): EntryCompleteness {
  const isChar = entry.category === 'personagem'
  const checks: boolean[] = [
    Boolean(entry.name.trim()),
    Boolean(entry.summary.trim()),
    Boolean(entry.notes.trim()),
    Boolean(entry.imageDataUrl),
    Boolean(entry.subdivision?.trim()),
    entry.tags.length > 0,
    entry.customFields.length > 0,
    entry.aliases.length > 0,
  ]
  if (isChar) {
    checks.push(Boolean(entry.eyeColor?.trim()))
    checks.push(Boolean(entry.hairColor?.trim()))
    checks.push(Boolean(entry.vitalStatus))
    checks.push(Boolean(entry.catchphrase?.trim()))
  }
  const filled = checks.filter(Boolean).length
  return { filled, total: checks.length }
}

export function analyzeUniverse(
  entries: UniverseEntry[],
  chapters: Chapter[],
): UniverseDiagnostics {
  const active = entries.filter((e) => !e.deletedAt)
  const chapterTexts = chapters.map((ch) => extractPlainTextFromHtml(ch.contentHtml))
  const appearancesById = new Map<string, EntryAppearanceStats>()

  const missingInChapters: UniverseEntry[] = []
  const charactersWithoutCatchphrase: UniverseEntry[] = []
  let topCharacter: EntryAppearanceStats | null = null

  for (const entry of active) {
    if (entry.category === 'personagem' && !entry.catchphrase?.trim()) {
      charactersWithoutCatchphrase.push(entry)
    }

    const terms = Array.from(
      new Set(
        [entry.name, ...entry.aliases, entry.name.trim().split(/\s+/)[0]]
          .map((t) => (t ?? '').trim())
          .filter((t) => t.length >= 3),
      ),
    )

    let totalMentions = 0
    let chapterCount = 0

    if (terms.length > 0) {
      const re = new RegExp(
        `(?<!\\p{L})(?:${terms.map(escapeRegex).join('|')})(?!\\p{L})`,
        'giu',
      )
      for (const text of chapterTexts) {
        const matches = text.match(re)
        if (matches && matches.length > 0) {
          totalMentions += matches.length
          chapterCount += 1
        }
      }
    }

    const stats: EntryAppearanceStats = {
      entryId: entry.id,
      name: entry.name,
      totalMentions,
      chapterCount,
    }
    appearancesById.set(entry.id, stats)

    if (totalMentions === 0 && chapters.length > 0) {
      missingInChapters.push(entry)
    }

    if (
      entry.category === 'personagem' &&
      totalMentions > 0 &&
      (!topCharacter || totalMentions > topCharacter.totalMentions)
    ) {
      topCharacter = stats
    }
  }

  return {
    totalEntries: active.length,
    characterCount: active.filter((e) => e.category === 'personagem').length,
    missingInChapters,
    charactersWithoutCatchphrase,
    topCharacter,
    appearancesById,
    totalChapters: chapters.length,
  }
}

const COMMON_SENTENCE_STARTERS = new Set([
  'quando',
  'então',
  'depois',
  'antes',
  'enquanto',
  'mas',
  'porém',
  'contudo',
  'nunca',
  'sempre',
  'agora',
  'aqui',
  'onde',
  'como',
  'porque',
  'embora',
  'talvez',
  'ninguém',
  'todos',
  'toda',
  'todo',
  'aquele',
  'aquela',
  'isso',
  'esse',
  'essa',
  'este',
  'esta',
  'eles',
  'elas',
  'você',
  'sobre',
  'entre',
  'dentro',
  'fora',
  'ainda',
  'nenhum',
  'nenhuma',
  'capítulo',
  'livro',
  'parte',
  'nada',
  'tudo',
])

export function findUncatalogedNames(
  chapters: Chapter[],
  entries: UniverseEntry[],
): Array<{ name: string; count: number }> {
  const known = new Set<string>()
  for (const e of entries) {
    if (e.deletedAt) continue
    known.add(e.name.toLocaleLowerCase('pt-BR'))
    const first = e.name.trim().split(/\s+/)[0]
    if (first) known.add(first.toLocaleLowerCase('pt-BR'))
    e.aliases.forEach((a) => known.add(a.toLocaleLowerCase('pt-BR')))
  }

  const counts = new Map<string, { display: string; count: number }>()
  const re = /(?<![.!?—\n]\s)(?<!^)(?<!\p{L})([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]{2,})(?!\p{L})/gu

  for (const ch of chapters) {
    const text = extractPlainTextFromHtml(ch.contentHtml)
    let m: RegExpExecArray | null = re.exec(text)
    while (m !== null) {
      const word = m[1]
      const lower = word.toLocaleLowerCase('pt-BR')
      if (!known.has(lower) && !COMMON_SENTENCE_STARTERS.has(lower)) {
        const existing = counts.get(lower)
        if (existing) existing.count += 1
        else counts.set(lower, { display: word, count: 1 })
      }
      m = re.exec(text)
    }
  }

  return Array.from(counts.values())
    .filter((item) => item.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 12)
    .map((item) => ({ name: item.display, count: item.count }))
}
