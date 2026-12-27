import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { analyzeDocRepetitions } from '@/features/editor/repetitionDetector'

export interface RepetitionPluginMeta {
  enabled?: boolean
  minLength?: number
  activeWord?: string | null
  ignoredWords?: string[]
}

export interface RepetitionExtensionOptions {
  enabled: boolean
  minLength: number
  activeWord: string | null
  ignoredWords: string[]
}

export const repetitionPluginKey = new PluginKey<DecorationSet>(
  'thebooksRepetitionHighlight',
)

interface RepetitionStorage {
  enabled: boolean
  minLength: number
  activeWord: string | null
  ignoredWords: string[]
}

export const RepetitionHighlightExtension = Extension.create<
  RepetitionExtensionOptions,
  RepetitionStorage
>({
  name: 'repetitionHighlight',

  addOptions() {
    return {
      enabled: true,
      minLength: 4,
      activeWord: null,
      ignoredWords: [],
    }
  },

  addStorage() {
    return {
      enabled: this.options.enabled,
      minLength: this.options.minLength,
      activeWord: this.options.activeWord,
      ignoredWords: [...this.options.ignoredWords],
    }
  },

  addProseMirrorPlugins() {
    const { storage } = this

    const buildDecorations = (
      doc: Parameters<typeof analyzeDocRepetitions>[0],
    ): DecorationSet => {
      if (!storage.enabled) {
        return DecorationSet.empty
      }
      const report = analyzeDocRepetitions(doc, {
        minLength: storage.minLength,
        ignoredWords: new Set(storage.ignoredWords),
      })

      if (report.entries.length === 0) {
        return DecorationSet.empty
      }

      const decorations: Decoration[] = []
      for (const entry of report.entries) {
        const isActive =
          storage.activeWord !== null && entry.normalized === storage.activeWord
        for (const occ of entry.occurrences) {
          decorations.push(
            Decoration.inline(occ.from, occ.to, {
              class: isActive
                ? 'repetition-mark repetition-mark-active'
                : 'repetition-mark',
              'data-repetition-word': entry.normalized,
              title: `"${entry.word}" repetida ${entry.count}× neste capítulo`,
            }),
          )
        }
      }

      return DecorationSet.create(doc, decorations)
    }

    return [
      new Plugin<DecorationSet>({
        key: repetitionPluginKey,
        state: {
          init(_config, state) {
            return buildDecorations(state.doc)
          },
          apply(tr, oldSet) {
            const meta = tr.getMeta(repetitionPluginKey) as
              | RepetitionPluginMeta
              | undefined
            if (meta) {
              if (meta.enabled !== undefined) {
                storage.enabled = meta.enabled
              }
              if (meta.minLength !== undefined) {
                storage.minLength = meta.minLength
              }
              if (meta.activeWord !== undefined) {
                storage.activeWord = meta.activeWord
              }
              if (meta.ignoredWords !== undefined) {
                storage.ignoredWords = [...meta.ignoredWords]
              }
              return buildDecorations(tr.doc)
            }
            if (tr.docChanged) {
              return buildDecorations(tr.doc)
            }
            return oldSet
          },
        },
        props: {
          decorations(state) {
            return repetitionPluginKey.getState(state)
          },
        },
      }),
    ]
  },
})
