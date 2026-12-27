import type { Node as ProseMirrorNode } from '@tiptap/pm/model'

export const PT_BR_STOPWORDS = new Set<string>([
  'para',
  'como',
  'mais',
  'pelo',
  'pela',
  'pelos',
  'pelas',
  'essa',
  'esse',
  'essas',
  'esses',
  'esta',
  'este',
  'estas',
  'estes',
  'isso',
  'isto',
  'aquilo',
  'aquele',
  'aquela',
  'aqueles',
  'aquelas',
  'aqui',
  'onde',
  'quando',
  'porque',
  'porquê',
  'entre',
  'sobre',
  'contra',
  'depois',
  'antes',
  'durante',
  'ainda',
  'muito',
  'muita',
  'muitos',
  'muitas',
  'pouco',
  'pouca',
  'todo',
  'toda',
  'todos',
  'todas',
  'tudo',
  'nada',
  'algo',
  'mesmo',
  'mesma',
  'também',
  'apenas',
  'então',
  'assim',
  'agora',
  'sempre',
  'nunca',
  'talvez',
  'estava',
  'estavam',
  'esteve',
  'foram',
  'fosse',
  'seria',
  'tinha',
  'tinham',
  'havia',
  'pode',
  'podia',
  'podem',
  'fazer',
  'disse',
  'seus',
  'suas',
  'nossa',
  'nosso',
  'nossas',
  'nossos',
  'você',
  'vocês',
  'eles',
  'elas',
  'comigo',
  'consigo',
  'entre',
  'desde',
  'através',
  'embora',
  'porém',
  'contudo',
  'enquanto',
  'menos',
  'cada',
  'outro',
  'outra',
  'outros',
  'outras',
  'quase',
  'fora',
  'dentro',
  'perto',
  'longe',
  'após',
  'qual',
  'quais',
  'quem',
  'cujo',
  'cuja',
  'seja',
  'sejam',
  'sido',
  'estou',
  'está',
  'estão',
  'vamos',
  'fiquei',
  'ficou',
  'sobre',
])

export interface RepetitionOccurrence {
  from: number
  to: number
  wordIndex: number
}

export interface RepetitionEntry {
  normalized: string
  word: string
  count: number
  minGapWords: number
  isNearby: boolean
  occurrences: RepetitionOccurrence[]
}

export interface RepetitionReport {
  entries: RepetitionEntry[]
  totalRepeatedWords: number
  totalOccurrences: number
}

const TOKEN_REGEX = /\p{L}+/gu

export function analyzeDocRepetitions(
  doc: ProseMirrorNode,
  options: {
    minLength: number
    ignoredWords?: ReadonlySet<string>
  },
): RepetitionReport {
  const minLength = Math.max(3, Math.round(options.minLength))
  const ignored = options.ignoredWords ?? new Set<string>()
  const groups = new Map<
    string,
    { displayWord: string; occurrences: RepetitionOccurrence[] }
  >()

  let wordIndex = 0

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return
    const text = node.text
    TOKEN_REGEX.lastIndex = 0
    let match: RegExpExecArray | null = TOKEN_REGEX.exec(text)
    while (match !== null) {
      const raw = match[0]
      const normalized = raw.toLocaleLowerCase('pt-BR')
      if (
        normalized.length >= minLength &&
        !PT_BR_STOPWORDS.has(normalized) &&
        !ignored.has(normalized)
      ) {
        const from = pos + match.index
        const to = from + raw.length
        const existing = groups.get(normalized)
        if (existing) {
          existing.occurrences.push({ from, to, wordIndex })
        } else {
          groups.set(normalized, {
            displayWord: normalized,
            occurrences: [{ from, to, wordIndex }],
          })
        }
      }
      wordIndex += 1
      match = TOKEN_REGEX.exec(text)
    }
  })

  const entries: RepetitionEntry[] = []
  let totalOccurrences = 0

  groups.forEach((group, normalized) => {
    if (group.occurrences.length < 2) return
    let minGap = Number.POSITIVE_INFINITY
    for (let i = 1; i < group.occurrences.length; i += 1) {
      const gap = group.occurrences[i].wordIndex - group.occurrences[i - 1].wordIndex
      if (gap < minGap) minGap = gap
    }
    totalOccurrences += group.occurrences.length
    entries.push({
      normalized,
      word: group.displayWord,
      count: group.occurrences.length,
      minGapWords: Number.isFinite(minGap) ? minGap : 9999,
      isNearby: minGap <= 45,
      occurrences: group.occurrences,
    })
  })

  entries.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count
    return a.minGapWords - b.minGapWords
  })

  return {
    entries,
    totalRepeatedWords: entries.length,
    totalOccurrences,
  }
}
