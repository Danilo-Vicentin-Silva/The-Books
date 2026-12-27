import { Extension } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { UniverseEntry } from '@/types/studio'

export interface UniverseMentionPluginMeta {
  entries: UniverseEntry[]
}

export const universeMentionPluginKey = new PluginKey<DecorationSet>(
  'thebooksUniverseMention',
)

interface MentionTerm {
  term: string
  entry: UniverseEntry
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildMentionDecorations(
  doc: ProseMirrorNode,
  entries: UniverseEntry[],
): DecorationSet {
  const active = entries.filter((e) => !e.deletedAt && e.name.trim().length >= 3)
  if (active.length === 0) return DecorationSet.empty

  const terms: MentionTerm[] = []
  for (const entry of active) {
    terms.push({ term: entry.name.trim(), entry })
    const firstWord = entry.name.trim().split(/\s+/)[0]
    if (firstWord && firstWord.length >= 4 && firstWord !== entry.name.trim()) {
      terms.push({ term: firstWord, entry })
    }
    for (const alias of entry.aliases) {
      if (alias.trim().length >= 3) {
        terms.push({ term: alias.trim(), entry })
      }
    }
  }

  // Prioriza termos mais longos para evitar sobreposição parcial.
  terms.sort((a, b) => b.term.length - a.term.length)

  const uniqueMap = new Map<string, MentionTerm>()
  for (const item of terms) {
    const key = item.term.toLocaleLowerCase('pt-BR')
    if (!uniqueMap.has(key)) uniqueMap.set(key, item)
  }
  const uniqueTerms = Array.from(uniqueMap.values())
  if (uniqueTerms.length === 0) return DecorationSet.empty

  const pattern = uniqueTerms.map((t) => escapeRegex(t.term)).join('|')
  const regex = new RegExp(`(?<!\\p{L})(${pattern})(?!\\p{L})`, 'giu')

  const decorations: Decoration[] = []

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return
    regex.lastIndex = 0
    let match: RegExpExecArray | null = regex.exec(node.text)
    while (match !== null) {
      const matchedText = match[1]
      const meta = uniqueMap.get(matchedText.toLocaleLowerCase('pt-BR'))
      if (meta) {
        const from = pos + match.index
        const to = from + matchedText.length
        decorations.push(
          Decoration.inline(from, to, {
            class: 'universe-mention-mark',
            'data-universe-entry-id': meta.entry.id,
            title: `${meta.entry.name} — clique para abrir ficha`,
          }),
        )
      }
      match = regex.exec(node.text)
    }
  })

  if (decorations.length === 0) return DecorationSet.empty
  return DecorationSet.create(doc, decorations)
}

interface UniverseMentionStorage {
  entries: UniverseEntry[]
}

export const UniverseMentionExtension = Extension.create<
  { entries: UniverseEntry[] },
  UniverseMentionStorage
>({
  name: 'universeMention',

  addOptions() {
    return {
      entries: [],
    }
  },

  addStorage() {
    return {
      entries: [...this.options.entries],
    }
  },

  addProseMirrorPlugins() {
    const { storage } = this
    return [
      new Plugin<DecorationSet>({
        key: universeMentionPluginKey,
        state: {
          init(_config, state) {
            return buildMentionDecorations(state.doc, storage.entries)
          },
          apply(tr, oldSet) {
            const meta = tr.getMeta(universeMentionPluginKey) as
              | UniverseMentionPluginMeta
              | undefined
            if (meta) {
              storage.entries = [...meta.entries]
              return buildMentionDecorations(tr.doc, storage.entries)
            }
            if (tr.docChanged) {
              return buildMentionDecorations(tr.doc, storage.entries)
            }
            return oldSet
          },
        },
        props: {
          decorations(state) {
            return universeMentionPluginKey.getState(state)
          },
        },
      }),
    ]
  },
})
