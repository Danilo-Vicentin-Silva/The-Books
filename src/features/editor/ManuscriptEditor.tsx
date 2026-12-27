import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import Placeholder from '@tiptap/extension-placeholder'
import Typography from '@tiptap/extension-typography'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  Bold,
  CheckCircle2,
  Heading2,
  Italic,
  List,
  Maximize2,
  Minus,
  PanelRight,
  Plus,
  Quote,
  Search,
  Send,
  Superscript,
  Trash2,
  X,
} from 'lucide-react'
import { db } from '@/db/database'
import {
  ensureDefaultNovel,
  getTodayKey,
  sendExcerptToNovel,
  updateBookQuickMeta,
  updateChapterMeta,
} from '@/db/repositories'
import {
  countWordsInHtml,
  estimatePages16x23,
  estimateReadingTime,
  extractParagraphsFromHtml,
  formatEstimatedPages,
} from '@/features/editor/editorialMetrics'
import { InlineUniversePillPopover } from '@/features/editor/InlineUniversePillPopover'
import {
  RepetitionHighlightExtension,
  repetitionPluginKey,
} from '@/features/editor/RepetitionHighlightExtension'
import {
  analyzeDocRepetitions,
  type RepetitionReport,
} from '@/features/editor/repetitionDetector'
import {
  UniverseMentionExtension,
  universeMentionPluginKey,
} from '@/features/editor/UniverseMentionExtension'
import type {
  Book,
  Chapter,
  ChapterFootnote,
  ChapterStatus,
  EditorPreferences,
  UniverseEntry,
} from '@/types/studio'

interface ManuscriptEditorProps {
  book: Book
  chapter: Chapter
  chapterIndex: number
  otherChaptersWords: number
  otherChaptersPages: number
  editorPrefs: EditorPreferences
  universeEntries: UniverseEntry[]
  dailyWritingWords?: Record<string, number>
  focusMode: boolean
  ignoredWords: string[]
  activeRepetitionWord: string | null
  onChangePrefs: (patch: Partial<EditorPreferences>) => void
  onSaveContent: (chapterId: string, html: string, words: number) => Promise<void>
  onRenameChapter: (chapterId: string, title: string) => void
  onToggleFocusMode: () => void
  onOpenUniverseEntry: (entryId: string) => void
  onRepetitionReport: (report: RepetitionReport) => void
  onRegisterJump?: (fn: (normalized: string) => void) => void
  onOpenChaptersDrawer?: () => void
  onOpenRightDrawer?: () => void
}

export function ManuscriptEditor({
  book,
  chapter,
  chapterIndex,
  otherChaptersWords,
  otherChaptersPages,
  editorPrefs,
  universeEntries,
  dailyWritingWords,
  focusMode,
  ignoredWords,
  activeRepetitionWord,
  onChangePrefs,
  onSaveContent,
  onRenameChapter,
  onToggleFocusMode,
  onOpenUniverseEntry,
  onRepetitionReport,
  onRegisterJump,
  onOpenChaptersDrawer,
  onOpenRightDrawer,
}: ManuscriptEditorProps) {
  const novelProjects = useLiveQuery(
    () => db.novelProjects.where('bookId').equals(book.id).toArray(),
    [book.id],
    [],
  )

  const [titleOverride, setTitleOverride] = useState<string | null>(null)
  const [liveHtml, setLiveHtml] = useState(chapter.contentHtml)
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'dirty'>('saved')
  const [footnotesOpen, setFootnotesOpen] = useState(false)
  const [newFootnoteText, setNewFootnoteText] = useState('')
  const [editingGoal, setEditingGoal] = useState(false)
  const [goalDraft, setGoalDraft] = useState(String(book.dailyWordGoal ?? 1000))
  const [inlineSearchOpen, setInlineSearchOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [pillState, setPillState] = useState<{
    entryId: string
    x: number
    y: number
  } | null>(null)
  const [selectionBar, setSelectionBar] = useState<{
    text: string
    x: number
    y: number
  } | null>(null)
  const [novelModal, setNovelModal] = useState<{
    text: string
    novelId: string
    volume: string
    arc: string
    chapterNumber: string
    title: string
  } | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const titleRef = useRef<HTMLTextAreaElement | null>(null)
  const saveTimerRef = useRef<number | null>(null)
  const pendingSaveRef = useRef<{
    chapterId: string
    html: string
    words: number
  } | null>(null)
  const onSaveContentRef = useRef(onSaveContent)
  const onReportRef = useRef(onRepetitionReport)
  const chapterIdRef = useRef(chapter.id)
  const minLengthRef = useRef(editorPrefs.repetitionMinLength)
  const ignoredWordsRef = useRef(ignoredWords)
  const jumpCursorRef = useRef<{ word: string; index: number }>({
    word: '',
    index: 0,
  })
  const latestReportRef = useRef<RepetitionReport>({
    entries: [],
    totalRepeatedWords: 0,
    totalOccurrences: 0,
  })

  useEffect(() => {
    onSaveContentRef.current = onSaveContent
  }, [onSaveContent])

  useEffect(() => {
    onReportRef.current = onRepetitionReport
  }, [onRepetitionReport])

  useEffect(() => {
    chapterIdRef.current = chapter.id
  }, [chapter.id])

  useEffect(() => {
    minLengthRef.current = editorPrefs.repetitionMinLength
    ignoredWordsRef.current = ignoredWords
  }, [editorPrefs.repetitionMinLength, ignoredWords])

  const emitReportForDoc = useCallback(
    (doc: Parameters<typeof analyzeDocRepetitions>[0]) => {
      const report = analyzeDocRepetitions(doc, {
        minLength: minLengthRef.current,
        ignoredWords: new Set(ignoredWordsRef.current),
      })
      latestReportRef.current = report
      onReportRef.current(report)
    },
    [],
  )

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    const pending = pendingSaveRef.current
    if (!pending) return
    pendingSaveRef.current = null
    setSaveState('saving')
    void onSaveContentRef
      .current(pending.chapterId, pending.html, pending.words)
      .then(() => {
        if (!pendingSaveRef.current) setSaveState('saved')
      })
      .catch(() => {
        if (!pendingSaveRef.current) setSaveState('dirty')
      })
  }, [])

  const scheduleSave = useCallback(
    (chapterId: string, html: string) => {
      const words = countWordsInHtml(html)
      pendingSaveRef.current = { chapterId, html, words }
      setSaveState('dirty')
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
      }
      saveTimerRef.current = window.setTimeout(() => {
        flushPendingSave()
      }, 450)
    },
    [flushPendingSave],
  )

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Typography,
      Placeholder.configure({
        placeholder:
          'Comece a escrever seu capítulo… use dois hífens (--) para travessão de diálogo.',
      }),
      RepetitionHighlightExtension.configure({
        enabled: editorPrefs.repetitionHighlight,
        minLength: editorPrefs.repetitionMinLength,
        activeWord: activeRepetitionWord,
        ignoredWords,
      }),
      UniverseMentionExtension.configure({
        entries: universeEntries,
      }),
    ],
    content: chapter.contentHtml || '<p></p>',
    editorProps: {
      attributes: {
        class: 'outline-none min-h-[540px]',
        spellcheck: 'true',
      },
    },
    onUpdate({ editor: currentEditor }) {
      const html = currentEditor.getHTML()
      setLiveHtml(html)
      scheduleSave(chapterIdRef.current, html)
      emitReportForDoc(currentEditor.state.doc)
    },
    onSelectionUpdate({ editor: currentEditor }) {
      const { from, to, empty } = currentEditor.state.selection
      if (empty || to - from < 2) {
        setSelectionBar(null)
        return
      }
      const selectedText = currentEditor.state.doc.textBetween(from, to, '\n\n')
      if (!selectedText.trim()) {
        setSelectionBar(null)
        return
      }
      const coords = currentEditor.view.coordsAtPos(from)
      setSelectionBar({
        text: selectedText,
        x: Math.max(24, Math.min(coords.left, window.innerWidth - 320)),
        y: Math.max(82, coords.top - 48),
      })
    },
  })

  // Sincroniza configurações de detecção de repetições
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    const tr = editor.state.tr.setMeta(repetitionPluginKey, {
      enabled: editorPrefs.repetitionHighlight,
      minLength: editorPrefs.repetitionMinLength,
      activeWord: activeRepetitionWord,
      ignoredWords,
    })
    editor.view.dispatch(tr)
    emitReportForDoc(editor.state.doc)
  }, [
    editor,
    editorPrefs.repetitionHighlight,
    editorPrefs.repetitionMinLength,
    activeRepetitionWord,
    ignoredWords,
    emitReportForDoc,
  ])

  // Sincroniza fichas do Universo para auto-link
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    const tr = editor.state.tr.setMeta(universeMentionPluginKey, {
      entries: universeEntries,
    })
    editor.view.dispatch(tr)
  }, [editor, universeEntries])

  // Expõe salto para próxima ocorrência de palavra repetida
  useEffect(() => {
    if (!onRegisterJump) return
    onRegisterJump((normalized: string) => {
      if (!editor || editor.isDestroyed) return
      const entry = latestReportRef.current.entries.find(
        (item) => item.normalized === normalized,
      )
      if (!entry || entry.occurrences.length === 0) return
      const nextIndex =
        jumpCursorRef.current.word === normalized
          ? (jumpCursorRef.current.index + 1) % entry.occurrences.length
          : 0
      jumpCursorRef.current = { word: normalized, index: nextIndex }
      const occ = entry.occurrences[nextIndex]
      editor
        .chain()
        .focus()
        .setTextSelection({ from: occ.from, to: occ.to })
        .scrollIntoView()
        .run()
    })
  }, [editor, onRegisterJump])

  // Flush seguro ao ocultar/desmontar
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushPendingSave()
    }
    window.addEventListener('beforeunload', flushPendingSave)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('beforeunload', flushPendingSave)
      document.removeEventListener('visibilitychange', onVisibility)
      flushPendingSave()
    }
  }, [flushPendingSave])

  const liveMetrics = useMemo(() => {
    const paragraphs = extractParagraphsFromHtml(liveHtml)
    const chapterWords = countWordsInHtml(liveHtml)
    const chapterPages = estimatePages16x23(
      paragraphs,
      editorPrefs.fontSize,
      editorPrefs.lineHeight,
    )
    const totalWords = otherChaptersWords + chapterWords
    const totalPages = otherChaptersPages + chapterPages
    return {
      chapterWords,
      chapterPages,
      paragraphCount: paragraphs.length,
      readingTime: estimateReadingTime(chapterWords),
      totalWords,
      totalPages,
    }
  }, [
    liveHtml,
    otherChaptersWords,
    otherChaptersPages,
    editorPrefs.fontSize,
    editorPrefs.lineHeight,
  ])

  const pageWidthPx = editorPrefs.pageWidthPx ?? 780
  const indentPx = editorPrefs.indentPx ?? 40
  const textAlign = editorPrefs.textAlign ?? 'justify'

  const pageCssVars = {
    '--editor-font-size': `${editorPrefs.fontSize}px`,
    '--editor-line-height': String(editorPrefs.lineHeight),
    '--editor-indent': `${indentPx}px`,
    '--editor-text-align': textAlign,
  } as CSSProperties

  const displayedTitle = titleOverride ?? chapter.title

  useEffect(() => {
    const el = titleRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [displayedTitle])

  const commitTitle = () => {
    const trimmed = displayedTitle.trim()
    setTitleOverride(null)
    if (trimmed && trimmed !== chapter.title) {
      onRenameChapter(chapter.id, trimmed)
    }
  }

  const handleEditorClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null
    const mentionEl = target?.closest?.('[data-universe-entry-id]') as HTMLElement | null
    if (!mentionEl) return
    const entryId = mentionEl.getAttribute('data-universe-entry-id')
    if (!entryId) return
    const rect = mentionEl.getBoundingClientRect()
    setPillState({ entryId, x: rect.right, y: rect.top })
  }

  const activePillEntry = pillState
    ? universeEntries.find((e) => e.id === pillState.entryId) ?? null
    : null

  const chapterStatus: ChapterStatus = chapter.status ?? 'rascunho'
  const footnotes: ChapterFootnote[] = chapter.footnotes ?? []
  const todayWords = dailyWritingWords?.[getTodayKey()] ?? 0
  const dailyGoal = Math.max(100, book.dailyWordGoal ?? 1000)
  const dailyPct = Math.min(100, Math.round((todayWords / dailyGoal) * 100))

  const handleAddFootnote = () => {
    const text = newFootnoteText.trim()
    if (!text) return
    const nextNum = footnotes.length + 1
    const nextFootnotes: ChapterFootnote[] = [
      ...footnotes,
      { id: `fn_${Date.now()}`, number: nextNum, text },
    ]
    void updateChapterMeta(chapter.id, { footnotes: nextFootnotes })
    editor?.chain().focus().insertContent(`<sup>${nextNum}</sup>`).run()
    setNewFootnoteText('')
  }

  const handleRemoveFootnote = (id: string) => {
    const filtered = footnotes
      .filter((fn) => fn.id !== id)
      .map((fn, idx) => ({ ...fn, number: idx + 1 }))
    void updateChapterMeta(chapter.id, { footnotes: filtered })
  }

  const handleCommitDailyGoal = () => {
    const parsed = Number(goalDraft)
    if (Number.isFinite(parsed) && parsed >= 100) {
      void updateBookQuickMeta(book.id, { dailyWordGoal: Math.round(parsed) })
    }
    setEditingGoal(false)
  }

  const handleFindNext = () => {
    if (!editor || !searchTerm.trim()) return
    const query = searchTerm.trim().toLocaleLowerCase('pt-BR')
    const { from } = editor.state.selection
    let matchFrom = -1
    let matchTo = -1

    editor.state.doc.descendants((node, pos) => {
      if (matchFrom !== -1 || !node.isText || !node.text) return
      const textLower = node.text.toLocaleLowerCase('pt-BR')
      const startInNode = pos < from && pos + node.text.length > from ? from - pos : 0
      const idx = textLower.indexOf(query, pos >= from ? 0 : startInNode)
      if (idx !== -1 && pos + idx >= from) {
        matchFrom = pos + idx
        matchTo = matchFrom + query.length
      }
    })

    // Wrap around
    if (matchFrom === -1) {
      editor.state.doc.descendants((node, pos) => {
        if (matchFrom !== -1 || !node.isText || !node.text) return
        const idx = node.text.toLocaleLowerCase('pt-BR').indexOf(query)
        if (idx !== -1) {
          matchFrom = pos + idx
          matchTo = matchFrom + query.length
        }
      })
    }

    if (matchFrom !== -1) {
      editor
        .chain()
        .focus()
        .setTextSelection({ from: matchFrom, to: matchTo })
        .scrollIntoView()
        .run()
    }
  }

  const openSendToNovels = async (text: string) => {
    const novel =
      novelProjects[0] ?? (await ensureDefaultNovel(book.id, 'Minha Novel'))
    setSelectionBar(null)
    setNovelModal({
      text,
      novelId: novel.id,
      volume: chapter.partTitle?.trim() || 'Volume 1',
      arc: 'Geral',
      chapterNumber: String(chapterIndex + 1),
      title: chapter.title,
    })
  }

  const handleConfirmSendNovel = async () => {
    if (!novelModal) return
    await sendExcerptToNovel({
      bookId: book.id,
      novelId: novelModal.novelId,
      sourceChapterId: chapter.id,
      volume: novelModal.volume,
      arc: novelModal.arc,
      chapterNumber: novelModal.chapterNumber,
      title: novelModal.title,
      text: novelModal.text,
    })
    setToast(`Enviado para Novels · cap. ${novelModal.chapterNumber}`)
    window.setTimeout(() => setToast(null), 2800)
    setNovelModal(null)
  }

  const clampStep = (val: number, min: number, max: number, step: number) =>
    Math.max(min, Math.min(max, Number((val + step).toFixed(2))))

  return (
    <div className="flex h-[calc(100dvh-2rem)] min-w-0 flex-1 flex-col overflow-hidden">
      {/* Barra Técnica Única (40px) */}
      {!focusMode ? (
        <div
          role="toolbar"
          aria-label="Medidas e ferramentas do manuscrito"
          className="flex h-10 shrink-0 items-center justify-between gap-1.5 overflow-x-auto border-b px-2.5 text-[9.5px]"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--surface-sidebar) 85%, transparent)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-muted)',
          }}
        >
          <div className="flex shrink-0 items-center gap-1.5">
            {onOpenChaptersDrawer ? (
              <button
                type="button"
                onClick={onOpenChaptersDrawer}
                aria-label="Abrir lista de capítulos"
                className="flex shrink-0 items-center gap-1 rounded border px-2 py-1 text-[10px] font-semibold lg:hidden"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-primary)',
                }}
              >
                <List className="h-3 w-3" />
                Capítulos
              </button>
            ) : null}

            <div className="flex shrink-0 items-center gap-0.5 md:hidden">
              <button
                type="button"
                aria-label="Negrito"
                onClick={() => editor?.chain().focus().toggleBold().run()}
                className="rounded border p-1"
                style={{
                  borderColor: editor?.isActive('bold')
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                  backgroundColor: editor?.isActive('bold')
                    ? 'var(--accent-soft)'
                    : 'transparent',
                  color: editor?.isActive('bold')
                    ? 'var(--accent-primary)'
                    : 'var(--ink-secondary)',
                }}
              >
                <Bold className="h-3 w-3" />
              </button>
              <button
                type="button"
                aria-label="Itálico"
                onClick={() => editor?.chain().focus().toggleItalic().run()}
                className="rounded border p-1"
                style={{
                  borderColor: editor?.isActive('italic')
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                  backgroundColor: editor?.isActive('italic')
                    ? 'var(--accent-soft)'
                    : 'transparent',
                  color: editor?.isActive('italic')
                    ? 'var(--accent-primary)'
                    : 'var(--ink-secondary)',
                }}
              >
                <Italic className="h-3 w-3" />
              </button>
            </div>

            <span className="hidden font-semibold tracking-[0.14em] uppercase 2xl:inline">
              Medidas
            </span>

            {/* Fonte */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                aria-label="Diminuir fonte"
                onClick={() =>
                  onChangePrefs({ fontSize: clampStep(editorPrefs.fontSize, 14, 26, -1) })
                }
                className="rounded p-0.5 hover:opacity-100"
              >
                <Minus className="h-2.5 w-2.5" />
              </button>
              <span className="font-mono-meta whitespace-nowrap" style={{ color: 'var(--ink-primary)' }}>
                {editorPrefs.fontSize}px
              </span>
              <button
                type="button"
                aria-label="Aumentar fonte"
                onClick={() =>
                  onChangePrefs({ fontSize: clampStep(editorPrefs.fontSize, 14, 26, 1) })
                }
                className="rounded p-0.5 hover:opacity-100"
              >
                <Plus className="h-2.5 w-2.5" />
              </button>
            </div>

            {/* Linha */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                aria-label="Diminuir entrelinha"
                onClick={() =>
                  onChangePrefs({
                    lineHeight: clampStep(editorPrefs.lineHeight, 1.35, 2.3, -0.05),
                  })
                }
                className="rounded p-0.5 hover:opacity-100"
              >
                <Minus className="h-2.5 w-2.5" />
              </button>
              <span className="font-mono-meta whitespace-nowrap" style={{ color: 'var(--ink-primary)' }}>
                {editorPrefs.lineHeight.toFixed(2)}
              </span>
              <button
                type="button"
                aria-label="Aumentar entrelinha"
                onClick={() =>
                  onChangePrefs({
                    lineHeight: clampStep(editorPrefs.lineHeight, 1.35, 2.3, 0.05),
                  })
                }
                className="rounded p-0.5 hover:opacity-100"
              >
                <Plus className="h-2.5 w-2.5" />
              </button>
            </div>

            {/* Largura da página */}
            <div className="hidden items-center gap-0.5 2xl:flex">
              <button
                type="button"
                aria-label="Estreitar página"
                onClick={() =>
                  onChangePrefs({
                    pageWidthPx: clampStep(pageWidthPx, 580, 960, -20),
                  })
                }
                className="rounded p-0.5 hover:opacity-100"
              >
                <Minus className="h-2.5 w-2.5" />
              </button>
              <span className="font-mono-meta whitespace-nowrap" style={{ color: 'var(--ink-primary)' }}>
                PÁG {pageWidthPx}
              </span>
              <button
                type="button"
                aria-label="Alargar página"
                onClick={() =>
                  onChangePrefs({
                    pageWidthPx: clampStep(pageWidthPx, 580, 960, 20),
                  })
                }
                className="rounded p-0.5 hover:opacity-100"
              >
                <Plus className="h-2.5 w-2.5" />
              </button>
            </div>

            <span className="h-3.5 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

            {/* Parágrafo / Recuo livro */}
            <button
              type="button"
              onClick={() =>
                onChangePrefs({
                  firstLineIndent: !editorPrefs.firstLineIndent,
                  dropCap: editorPrefs.dropCap,
                })
              }
              aria-pressed={editorPrefs.firstLineIndent}
              className="rounded border px-1.5 py-0.5 text-[9.5px] font-medium whitespace-nowrap"
              style={{
                borderColor: editorPrefs.firstLineIndent
                  ? 'var(--accent-primary)'
                  : 'var(--border-subtle)',
                backgroundColor: editorPrefs.firstLineIndent
                  ? 'var(--accent-soft)'
                  : 'transparent',
                color: editorPrefs.firstLineIndent
                  ? 'var(--accent-primary)'
                  : 'var(--ink-muted)',
              }}
            >
              Recuo
            </button>

            {/* Recuo px */}
            <div className="hidden items-center gap-1 2xl:flex">
              <button
                type="button"
                aria-label="Diminuir recuo"
                onClick={() =>
                  onChangePrefs({ indentPx: clampStep(indentPx, 12, 80, -4) })
                }
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="font-mono-meta" style={{ color: 'var(--ink-primary)' }}>
                RECUO {indentPx}
              </span>
              <button
                type="button"
                aria-label="Aumentar recuo"
                onClick={() =>
                  onChangePrefs({ indentPx: clampStep(indentPx, 12, 80, 4) })
                }
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>

            {/* Alinhamento */}
            <div className="flex items-center gap-0.5 rounded border p-0.5" style={{ borderColor: 'var(--border-subtle)' }}>
              {(
                [
                  { id: 'left', icon: AlignLeft, label: 'Alinhar à esquerda' },
                  { id: 'center', icon: AlignCenter, label: 'Centralizar' },
                  { id: 'justify', icon: AlignJustify, label: 'Justificar' },
                ] as const
              ).map((a) => {
                const Icon = a.icon
                const active = textAlign === a.id
                return (
                  <button
                    key={a.id}
                    type="button"
                    aria-label={a.label}
                    aria-pressed={active}
                    onClick={() => onChangePrefs({ textAlign: a.id })}
                    className="rounded p-0.5"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      color: active ? 'var(--accent-primary)' : 'var(--ink-muted)',
                    }}
                  >
                    <Icon className="h-3 w-3" />
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setInlineSearchOpen((p) => !p)}
              aria-pressed={inlineSearchOpen}
              className="flex items-center gap-1 rounded px-1.5 py-1 text-[10px] hover:opacity-100"
              style={{
                color: inlineSearchOpen
                  ? 'var(--accent-primary)'
                  : 'var(--ink-secondary)',
              }}
            >
              <Search className="h-3 w-3" />
              Buscar
            </button>

            <select
              aria-label="Status do capítulo"
              value={chapterStatus}
              onChange={(e) =>
                void updateChapterMeta(chapter.id, {
                  status: e.target.value as ChapterStatus,
                })
              }
              className="rounded border px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase outline-none"
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <option value="rascunho">Rascunho</option>
              <option value="revisao">Revisão</option>
              <option value="concluido">Concluído</option>
            </select>

            {onOpenRightDrawer ? (
              <button
                type="button"
                onClick={onOpenRightDrawer}
                aria-label="Abrir notas e revisão"
                className="flex shrink-0 items-center gap-1 rounded border px-2 py-1 text-[10px] font-semibold xl:hidden"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <PanelRight className="h-3 w-3" />
                Notas
              </button>
            ) : null}

            <button
              type="button"
              onClick={onToggleFocusMode}
              title="Modo Foco"
              aria-label="Modo Foco"
              className="rounded border p-1 transition-colors"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Busca inline no texto */}
      {inlineSearchOpen && !focusMode ? (
        <div
          className="flex shrink-0 items-center gap-2 border-b px-4 py-1.5 text-xs"
          style={{
            backgroundColor: 'var(--surface-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <Search className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
          <input
            type="search"
            autoFocus
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleFindNext()
              if (e.key === 'Escape') setInlineSearchOpen(false)
            }}
            placeholder="Localizar neste capítulo..."
            className="flex-1 bg-transparent text-xs outline-none"
            style={{ color: 'var(--ink-primary)' }}
          />
          <button
            type="button"
            onClick={handleFindNext}
            className="rounded px-2.5 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--ink-on-accent)',
            }}
          >
            Próximo
          </button>
          <button
            type="button"
            onClick={() => setInlineSearchOpen(false)}
            aria-label="Fechar busca"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* Área de Rolagem com a Página Contínua de Livro */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 sm:px-8 sm:py-6">
        <article
          className={`book-page-sheet relative mx-auto w-full rounded-[6px] border px-5 py-7 sm:px-14 sm:py-16 ${
            editorPrefs.firstLineIndent ? 'book-page-indent' : ''
          } ${editorPrefs.dropCap ? 'book-page-dropcap' : ''}`}
          style={{
            maxWidth: `${pageWidthPx}px`,
            backgroundColor: 'var(--surface-paper)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-card)',
            ...pageCssVars,
          }}
        >
          {/* Título do capítulo */}
          <header className="mb-7 text-center sm:mb-9">
            <textarea
              ref={titleRef}
              rows={1}
              aria-label="Título do capítulo"
              value={displayedTitle}
              onChange={(e) => {
                setTitleOverride(e.target.value)
                e.currentTarget.style.height = 'auto'
                e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`
              }}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitTitle()
                  editor?.commands.focus('start')
                }
              }}
              className="font-display w-full resize-none overflow-hidden bg-transparent text-center text-2xl font-semibold tracking-[0.06em] uppercase leading-tight outline-none sm:text-4xl lg:text-5xl"
              style={{ color: 'var(--ink-primary)' }}
            />
            <div
              className="mx-auto mt-5 h-px w-28"
              style={{ backgroundColor: 'var(--border-strong)' }}
              aria-hidden="true"
            />
          </header>

          {/* Conteúdo TipTap */}
          <div className="book-page-editor" onClick={handleEditorClick}>
            <EditorContent editor={editor} />
          </div>
        </article>
      </div>

      {/* Barra Discreta de Métricas na Base */}
      <footer
        className="relative flex h-9 shrink-0 items-center justify-between gap-2 overflow-hidden border-t px-3 text-[9.5px] whitespace-nowrap"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface-sidebar) 88%, transparent)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--ink-muted)',
        }}
      >
        <div className="font-mono-meta flex items-center gap-x-2 tracking-wider uppercase sm:gap-x-3">
          <span>
            <strong style={{ color: 'var(--ink-primary)' }}>
              {liveMetrics.chapterWords.toLocaleString('pt-BR')}
            </strong>{' '}
            pal.
          </span>
          <span className="hidden sm:inline">
            <strong style={{ color: 'var(--ink-primary)' }}>
              {liveMetrics.paragraphCount}
            </strong>{' '}
            ¶
          </span>
          <span>
            <strong style={{ color: 'var(--accent-primary)' }}>
              {formatEstimatedPages(liveMetrics.chapterPages)}
            </strong>{' '}
            <span className="hidden sm:inline">
              / {formatEstimatedPages(liveMetrics.totalPages)}
            </span>
          </span>
          <span className="hidden md:inline">{liveMetrics.readingTime.label}</span>

          {!focusMode ? (
            editingGoal ? (
              <input
                type="number"
                min={100}
                step={100}
                autoFocus
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                onBlur={handleCommitDailyGoal}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCommitDailyGoal()
                  if (e.key === 'Escape') setEditingGoal(false)
                }}
                className="w-20 rounded border px-1.5 py-0.5 text-[10px] outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--accent-primary)',
                  color: 'var(--ink-primary)',
                }}
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setGoalDraft(String(dailyGoal))
                  setEditingGoal(true)
                }}
                title="Clique para ajustar a meta diária"
                className="flex items-center gap-1.5"
              >
                <span
                  className="hidden h-1 w-16 overflow-hidden rounded-full md:inline-block"
                  style={{ backgroundColor: 'var(--border-subtle)' }}
                >
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${dailyPct}%`,
                      backgroundColor: 'var(--accent-primary)',
                    }}
                  />
                </span>
                <span>
                  {todayWords}/{dailyGoal}
                </span>
              </button>
            )
          ) : null}
        </div>

        <div className="flex items-center gap-3">
          {!focusMode ? (
            <button
              type="button"
              onClick={() => setFootnotesOpen((p) => !p)}
              className="flex items-center gap-1 text-[10px] font-semibold"
              style={{
                color: footnotesOpen ? 'var(--accent-primary)' : 'var(--ink-secondary)',
              }}
            >
              <Superscript className="h-3 w-3" />
              Notas ({footnotes.length})
            </button>
          ) : null}

          <span
            className="font-mono-meta flex items-center gap-1 text-[9.5px]"
            style={{
              color:
                saveState === 'saved' ? 'var(--badge-success)' : 'var(--ink-muted)',
            }}
          >
            <CheckCircle2 className="h-3 w-3" />
            {saveState === 'saving'
              ? 'Salvando...'
              : saveState === 'dirty'
                ? 'Pendente'
                : 'Salvo'}
          </span>
        </div>

        {/* Popover ¹ Notas de rodapé */}
        {footnotesOpen ? (
          <div
            role="dialog"
            aria-label="Notas de rodapé"
            className="glass-card absolute right-4 bottom-full z-40 mb-2 w-[320px] space-y-2.5 rounded-2xl border p-3.5 shadow-2xl"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                ¹ Notas de rodapé
              </span>
              <button
                type="button"
                onClick={() => setFootnotesOpen(false)}
                aria-label="Fechar notas"
                style={{ color: 'var(--ink-muted)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {footnotes.length === 0 ? (
              <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                Nenhuma nota de rodapé neste capítulo.
              </p>
            ) : (
              <ul className="max-h-40 space-y-1.5 overflow-y-auto">
                {footnotes.map((fn) => (
                  <li
                    key={fn.id}
                    className="flex items-start gap-2 rounded-lg border p-2 text-[11px]"
                    style={{
                      backgroundColor: 'var(--surface-input)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <span className="font-mono-meta font-semibold" style={{ color: 'var(--accent-primary)' }}>
                      {fn.number}
                    </span>
                    <span className="flex-1" style={{ color: 'var(--ink-secondary)' }}>
                      {fn.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFootnote(fn.id)}
                      aria-label={`Remover nota ${fn.number}`}
                      style={{ color: 'var(--badge-danger)' }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newFootnoteText}
                onChange={(e) => setNewFootnoteText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddFootnote()
                  }
                }}
                placeholder="Texto da nota..."
                className="min-w-0 flex-1 rounded-lg border px-2 py-1 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
              <button
                type="button"
                onClick={handleAddFootnote}
                disabled={!newFootnoteText.trim()}
                className="rounded-lg px-2.5 py-1 text-[11px] font-semibold disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--ink-on-accent)',
                }}
              >
                Inserir
              </button>
            </div>
          </div>
        ) : null}
      </footer>

      {/* Barra Flutuante ao Selecionar Texto (inclui → Novels) */}
      {selectionBar && !focusMode ? (
        <div
          className="glass-card fixed z-50 flex items-center gap-0.5 rounded-xl border px-1.5 py-1 shadow-2xl"
          style={{
            left: selectionBar.x,
            top: selectionBar.y,
            borderColor: 'var(--border-strong)',
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleBold().run()}
            aria-label="Negrito"
            className="rounded p-1.5 hover:opacity-100"
            style={{
              color: editor?.isActive('bold')
                ? 'var(--accent-primary)'
                : 'var(--ink-secondary)',
            }}
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            aria-label="Itálico"
            className="rounded p-1.5 hover:opacity-100"
            style={{
              color: editor?.isActive('italic')
                ? 'var(--accent-primary)'
                : 'var(--ink-secondary)',
            }}
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
            aria-label="Subtítulo"
            className="rounded p-1.5"
            style={{ color: 'var(--ink-secondary)' }}
          >
            <Heading2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            aria-label="Citação"
            className="rounded p-1.5"
            style={{ color: 'var(--ink-secondary)' }}
          >
            <Quote className="h-3.5 w-3.5" />
          </button>
          <span className="mx-1 h-4 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />
          <button
            type="button"
            onClick={() => void openSendToNovels(selectionBar.text)}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-semibold"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            <Send className="h-3 w-3" />
            Novels
          </button>
        </div>
      ) : null}

      {/* Pílula Flutuante Inline ao clicar em nome do Universo no texto */}
      {activePillEntry && pillState ? (
        <InlineUniversePillPopover
          key={activePillEntry.id}
          entry={activePillEntry}
          anchor={{ x: pillState.x, y: pillState.y }}
          onClose={() => setPillState(null)}
          onOpenInUniverse={onOpenUniverseEntry}
        />
      ) : null}

      {/* Modal ENVIAR TRECHO PARA NOVELS */}
      {novelModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          style={{ backgroundColor: 'rgba(0,0,0,0.62)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Enviar trecho para Novels"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNovelModal(null)
          }}
        >
          <div
            className="glass-card w-full max-w-md space-y-3 rounded-2xl border p-5 shadow-2xl"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            <h3
              className="text-xs font-semibold tracking-[0.18em] uppercase"
              style={{ color: 'var(--accent-primary)' }}
            >
              Enviar trecho para Novels
            </h3>
            <p
              className="font-editorial line-clamp-3 rounded-lg border p-2.5 text-xs italic"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--surface-input)',
                color: 'var(--ink-secondary)',
              }}
            >
              &ldquo;{novelModal.text.slice(0, 220)}&rdquo;
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <label style={{ color: 'var(--ink-muted)' }}>
                Volume
                <input
                  type="text"
                  value={novelModal.volume}
                  onChange={(e) =>
                    setNovelModal((p) => (p ? { ...p, volume: e.target.value } : null))
                  }
                  className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
              </label>
              <label style={{ color: 'var(--ink-muted)' }}>
                Arco
                <input
                  type="text"
                  value={novelModal.arc}
                  onChange={(e) =>
                    setNovelModal((p) => (p ? { ...p, arc: e.target.value } : null))
                  }
                  className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
              </label>
            </div>
            <div className="grid grid-cols-[90px_1fr] gap-2 text-[11px]">
              <label style={{ color: 'var(--ink-muted)' }}>
                Nº cap.
                <input
                  type="text"
                  value={novelModal.chapterNumber}
                  onChange={(e) =>
                    setNovelModal((p) =>
                      p ? { ...p, chapterNumber: e.target.value } : null,
                    )
                  }
                  className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
              </label>
              <label style={{ color: 'var(--ink-muted)' }}>
                Título do capítulo
                <input
                  type="text"
                  value={novelModal.title}
                  onChange={(e) =>
                    setNovelModal((p) => (p ? { ...p, title: e.target.value } : null))
                  }
                  className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setNovelModal(null)}
                className="rounded-lg border px-3 py-1.5 text-xs"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmSendNovel()}
                className="rounded-lg px-4 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--ink-on-accent)',
                }}
              >
                Enviar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Toast discreto */}
      {toast ? (
        <div
          role="status"
          className="glass-card fixed right-5 bottom-12 z-50 rounded-xl border px-3.5 py-2 text-xs shadow-xl"
          style={{
            borderColor: 'var(--badge-success)',
            color: 'var(--badge-success)',
          }}
        >
          ✓ {toast}
        </div>
      ) : null}
    </div>
  )
}
