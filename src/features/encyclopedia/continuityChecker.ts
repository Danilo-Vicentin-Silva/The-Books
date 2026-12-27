import { extractParagraphsFromHtml } from '@/features/editor/editorialMetrics'
import type { CharacterVitalStatus, UniverseEntry } from '@/types/studio'

export interface ContinuityIssue {
  id: string
  entryId: string
  entryName: string
  category: 'olhos' | 'cabelos' | 'status'
  severity: 'alta' | 'media'
  title: string
  detail: string
  excerpt: string
}

type ColorFamily =
  | 'azul'
  | 'verde'
  | 'castanho'
  | 'negro'
  | 'cinza'
  | 'ambar'
  | 'violeta'
  | 'vermelho'
  | 'loiro'
  | 'ruivo'
  | 'branco'

const COLOR_FAMILIES: Array<{ family: ColorFamily; label: string; words: string[] }> = [
  { family: 'azul', label: 'azuis', words: ['azul', 'azuis', 'azulados', 'azuladas', 'celeste', 'celestes', 'safira'] },
  { family: 'verde', label: 'verdes', words: ['verde', 'verdes', 'esverdeados', 'esverdeadas', 'esmeralda'] },
  { family: 'castanho', label: 'castanhos', words: ['castanho', 'castanha', 'castanhos', 'castanhas', 'avelã', 'marrom', 'marrons'] },
  { family: 'negro', label: 'negros/pretos', words: ['negro', 'negra', 'negros', 'negras', 'preto', 'preta', 'pretos', 'pretas', 'ébano', 'obsidiana'] },
  { family: 'cinza', label: 'cinzentos', words: ['cinza', 'cinzas', 'cinzento', 'cinzenta', 'cinzentos', 'cinzentas', 'acinzentados', 'acinzentadas', 'prateados', 'prateadas'] },
  { family: 'ambar', label: 'âmbar/dourados', words: ['âmbar', 'ambar', 'mel', 'dourado', 'dourada', 'dourados', 'douradas'] },
  { family: 'violeta', label: 'violetas/roxos', words: ['violeta', 'violetas', 'roxo', 'roxa', 'roxos', 'roxas', 'púrpura', 'ametista'] },
  { family: 'vermelho', label: 'vermelhos', words: ['vermelho', 'vermelha', 'vermelhos', 'vermelhas', 'rubi', 'rubros', 'carmesim'] },
  { family: 'loiro', label: 'loiros', words: ['loiro', 'loira', 'loiros', 'loiras', 'louro', 'loura', 'louros', 'louras'] },
  { family: 'ruivo', label: 'ruivos', words: ['ruivo', 'ruiva', 'ruivos', 'ruivas', 'acobreados', 'acobreadas'] },
  { family: 'branco', label: 'brancos/grisalhos', words: ['branco', 'branca', 'brancos', 'brancas', 'grisalho', 'grisalha', 'grisalhos', 'grisalhas', 'alvos', 'alvas', 'nevados'] },
]

const LIVING_ACTION_REGEX =
  /\b(disse|falou|respondeu|sorriu|riu|caminhou|andou|entrou|saiu|olhou|perguntou|ergueu|segurou|correu|sussurrou|gritou|levantou|abriu|fechou|respirou|chorou|piscou|apontou|abraçou)\b/i

const FLASHBACK_OR_GHOST_REGEX =
  /\b(lembrava|lembrança|memória|memórias|recordava|recordação|sonho|sonhou|fantasma|espírito|espectro|assombração|antes de morrer|em vida|cadáver|corpo sem vida|retrato|estátua|pintura)\b/i

const DEATH_STATEMENT_REGEX =
  /\b(estava mort[oa]|morreu|faleceu|jazia sem vida|seu cadáver|sua morte|foi sepultad[oa]|enterrad[oa]|assassinad[oa]|sem pulso|sem vida)\b/i

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function detectColorFamilies(text: string): Array<{ family: ColorFamily; matched: string; label: string }> {
  const lower = text.toLocaleLowerCase('pt-BR')
  const found: Array<{ family: ColorFamily; matched: string; label: string }> = []
  const seen = new Set<ColorFamily>()

  for (const group of COLOR_FAMILIES) {
    for (const word of group.words) {
      const re = new RegExp(`(?<!\\p{L})${escapeRegex(word)}(?!\\p{L})`, 'iu')
      const match = re.exec(lower)
      if (match && !seen.has(group.family)) {
        seen.add(group.family)
        found.push({ family: group.family, matched: match[0], label: group.label })
        break
      }
    }
  }

  return found
}

function splitIntoSentences(html: string): string[] {
  const paragraphs = extractParagraphsFromHtml(html)
  const sentences: string[] = []
  for (const para of paragraphs) {
    const parts = para.split(/(?<=[.!?…])\s+/)
    for (const part of parts) {
      const trimmed = part.trim()
      if (trimmed) sentences.push(trimmed)
    }
  }
  return sentences
}

function buildNameTerms(entry: UniverseEntry): string[] {
  const raw = [entry.name, ...entry.aliases]
  const firstWord = entry.name.trim().split(/\s+/)[0]
  if (firstWord && firstWord.length >= 3) {
    raw.push(firstWord)
  }
  return Array.from(
    new Set(raw.map((t) => t.trim()).filter((t) => t.length >= 3)),
  )
}

function resolveAttribute(
  entry: UniverseEntry,
  direct: string | undefined,
  labelKeywords: string[],
): string | undefined {
  if (direct && direct.trim()) return direct.trim()
  const field = entry.customFields.find((f) => {
    const lower = f.label.toLocaleLowerCase('pt-BR')
    return labelKeywords.some((kw) => lower.includes(kw))
  })
  return field?.value.trim() || undefined
}

function resolveVitalStatus(entry: UniverseEntry): CharacterVitalStatus | undefined {
  if (entry.vitalStatus) return entry.vitalStatus
  const custom = resolveAttribute(entry, undefined, ['status', 'vivo', 'morto', 'estado'])
  if (!custom) return undefined
  const lower = custom.toLocaleLowerCase('pt-BR')
  if (lower.includes('mort') || lower.includes('falecid')) return 'morto'
  if (lower.includes('viv')) return 'vivo'
  if (lower.includes('desaparecid')) return 'desaparecido'
  return undefined
}

function extractColorNearKeyword(
  sentence: string,
  keywordPattern: RegExp,
): Array<{ family: ColorFamily; matched: string; label: string }> {
  const matches: Array<{ family: ColorFamily; matched: string; label: string }> = []
  const re = new RegExp(keywordPattern.source, 'giu')
  let m: RegExpExecArray | null = re.exec(sentence)
  while (m !== null) {
    const start = Math.max(0, m.index - 22)
    const end = Math.min(sentence.length, m.index + m[0].length + 34)
    const slice = sentence.slice(start, end)
    for (const color of detectColorFamilies(slice)) {
      if (!matches.some((existing) => existing.family === color.family)) {
        matches.push(color)
      }
    }
    m = re.exec(sentence)
  }
  return matches
}

export function checkChapterContinuity(
  chapterHtml: string,
  entries: UniverseEntry[],
): ContinuityIssue[] {
  const sentences = splitIntoSentences(chapterHtml)
  if (sentences.length === 0 || entries.length === 0) return []

  const issues: ContinuityIssue[] = []
  const seenKeys = new Set<string>()

  const pushIssue = (issue: ContinuityIssue) => {
    const dedupeKey = `${issue.entryId}:${issue.category}:${issue.excerpt}`
    if (seenKeys.has(dedupeKey)) return
    seenKeys.add(dedupeKey)
    issues.push(issue)
  }

  for (const entry of entries) {
    if (entry.category !== 'personagem' && !entry.eyeColor && !entry.hairColor && !entry.vitalStatus) {
      continue
    }

    const terms = buildNameTerms(entry)
    if (terms.length === 0) continue

    const nameRegex = new RegExp(
      `(?<!\\p{L})(?:${terms.map(escapeRegex).join('|')})(?!\\p{L})`,
      'iu',
    )

    const eyeSpec = resolveAttribute(entry, entry.eyeColor, ['olho', 'íris', 'iris'])
    const expectedEyeFamilies = eyeSpec ? detectColorFamilies(eyeSpec) : []

    const hairSpec = resolveAttribute(entry, entry.hairColor, ['cabelo', 'madeixa'])
    const expectedHairFamilies = hairSpec ? detectColorFamilies(hairSpec) : []

    const vitalStatus = resolveVitalStatus(entry)

    sentences.forEach((sentence, idx) => {
      if (!nameRegex.test(sentence)) return

      const windowText = [sentences[idx - 1], sentence, sentences[idx + 1]]
        .filter(Boolean)
        .join(' ')

      // 1. Checagem de cor dos olhos
      if (expectedEyeFamilies.length > 0) {
        const expectedSet = new Set(expectedEyeFamilies.map((f) => f.family))
        const eyeColorsInText = extractColorNearKeyword(
          sentence,
          /\b(olhos?|olhar|íris|iris)\b/iu,
        )
        const conflicts = eyeColorsInText.filter((c) => !expectedSet.has(c.family))
        if (conflicts.length > 0) {
          pushIssue({
            id: `eye_${entry.id}_${idx}`,
            entryId: entry.id,
            entryName: entry.name,
            category: 'olhos',
            severity: 'alta',
            title: `Cor dos olhos divergente (${entry.name})`,
            detail: `Ficha define "${eyeSpec}", mas o texto cita olhos "${conflicts[0].matched}".`,
            excerpt: sentence,
          })
        }
      }

      // 2. Checagem de cor dos cabelos
      if (expectedHairFamilies.length > 0) {
        const expectedSet = new Set(expectedHairFamilies.map((f) => f.family))
        const hairColorsInText = extractColorNearKeyword(
          sentence,
          /\b(cabelos?|madeixas?|fios?)\b/iu,
        )
        const conflicts = hairColorsInText.filter((c) => !expectedSet.has(c.family))
        if (conflicts.length > 0) {
          pushIssue({
            id: `hair_${entry.id}_${idx}`,
            entryId: entry.id,
            entryName: entry.name,
            category: 'cabelos',
            severity: 'media',
            title: `Cor dos cabelos divergente (${entry.name})`,
            detail: `Ficha define "${hairSpec}", mas o texto cita "${conflicts[0].matched}".`,
            excerpt: sentence,
          })
        }
      }

      // 3. Checagem de status vital (vivo vs morto)
      if (vitalStatus === 'morto') {
        const actionMatch = LIVING_ACTION_REGEX.exec(sentence)
        if (actionMatch && !FLASHBACK_OR_GHOST_REGEX.test(windowText)) {
          pushIssue({
            id: `dead_${entry.id}_${idx}`,
            entryId: entry.id,
            entryName: entry.name,
            category: 'status',
            severity: 'alta',
            title: `Personagem marcado como morto(a) (${entry.name})`,
            detail: `A ficha registra status "morto(a)", mas o texto apresenta ação ativa ("${actionMatch[0]}") sem indicação de lembrança ou flashback.`,
            excerpt: sentence,
          })
        }
      } else if (vitalStatus === 'vivo') {
        const deathMatch = DEATH_STATEMENT_REGEX.exec(sentence)
        if (deathMatch) {
          pushIssue({
            id: `alive_${entry.id}_${idx}`,
            entryId: entry.id,
            entryName: entry.name,
            category: 'status',
            severity: 'alta',
            title: `Conflito de status vital (${entry.name})`,
            detail: `A ficha registra status "vivo(a)", mas o texto menciona "${deathMatch[0]}".`,
            excerpt: sentence,
          })
        }
      }
    })
  }

  return issues
}
