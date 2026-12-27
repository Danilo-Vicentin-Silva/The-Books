import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  ChevronDown,
  ChevronUp,
  FolderKanban,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import { updateChapterMeta } from '@/db/repositories'
import type { Chapter, ChapterStatus, EditorPreferences } from '@/types/studio'

const STATUS_DOT: Record<ChapterStatus, { label: string; colorVar: string }> = {
  rascunho: { label: 'Rascunho', colorVar: 'var(--ink-muted)' },
  revisao: { label: 'Em revisão', colorVar: 'var(--badge-warning)' },
  concluido: { label: 'Concluído', colorVar: 'var(--badge-success)' },
}

interface ChapterSidebarProps {
  chapters: Chapter[]
  activeChapterId: string | null
  editorPrefs: EditorPreferences
  importing: boolean
  inDrawer?: boolean
  onSelectChapter: (chapterId: string) => void
  onCreateChapter: () => void
  onRenameChapter: (chapterId: string, newTitle: string) => void
  onReorderChapters: (orderedIds: string[]) => void
  onDeleteChapter: (chapterId: string) => void
  onImportDocx: (file: File) => void
}

export function ChapterSidebar({
  chapters,
  activeChapterId,
  importing,
  inDrawer = false,
  onSelectChapter,
  onCreateChapter,
  onRenameChapter,
  onReorderChapters,
  onDeleteChapter,
  onImportDocx,
}: ChapterSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)
  const [confirmDeleteActive, setConfirmDeleteActive] = useState(false)
  const [structureMode, setStructureMode] = useState(false)
  const [editingPartId, setEditingPartId] = useState<string | null>(null)
  const [partDraft, setPartDraft] = useState('')

  const totalWords = useMemo(
    () => chapters.reduce((sum, ch) => sum + ch.wordCount, 0),
    [chapters],
  )

  const groupedChapters = useMemo(() => {
    const groups: Array<{
      partTitle: string
      items: Array<{ chapter: Chapter; index: number }>
    }> = []
    const byKey = new Map<string, Array<{ chapter: Chapter; index: number }>>()
    chapters.forEach((chapter, index) => {
      const key = chapter.partTitle?.trim() || 'Sem parte'
      if (!byKey.has(key)) {
        const arr: Array<{ chapter: Chapter; index: number }> = []
        byKey.set(key, arr)
        groups.push({ partTitle: key, items: arr })
      }
      byKey.get(key)!.push({ chapter, index })
    })
    return groups
  }, [chapters])

  const commitRename = () => {
    if (!editingId) return
    const trimmed = editingTitle.trim()
    if (trimmed) onRenameChapter(editingId, trimmed)
    setEditingId(null)
    setEditingTitle('')
  }

  const commitPart = (chapterId: string) => {
    void updateChapterMeta(chapterId, { partTitle: partDraft.trim() || undefined })
    setEditingPartId(null)
    setPartDraft('')
  }

  const moveByOffset = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= chapters.length) return
    const next = [...chapters]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    onReorderChapters(next.map((c) => c.id))
  }

  const handleDrop = (targetId: string, event: DragEvent) => {
    event.preventDefault()
    const sourceId = draggingId || event.dataTransfer.getData('text/plain')
    setDraggingId(null)
    setDragOverId(null)
    if (!sourceId || sourceId === targetId) return
    const fromIndex = chapters.findIndex((c) => c.id === sourceId)
    const toIndex = chapters.findIndex((c) => c.id === targetId)
    if (fromIndex < 0 || toIndex < 0) return
    const next = [...chapters]
    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    onReorderChapters(next.map((c) => c.id))
  }

  const handleDocxChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    onImportDocx(file)
  }

  const renderRow = (chapter: Chapter, index: number) => {
    const isActive = chapter.id === activeChapterId
    const isEditing = editingId === chapter.id
    const isDragOver = dragOverId === chapter.id && draggingId !== chapter.id
    const status = chapter.status ?? 'rascunho'
    const dotMeta = STATUS_DOT[status]

    return (
      <li
        key={chapter.id}
        draggable={!isEditing}
        onDragStart={(e) => {
          setDraggingId(chapter.id)
          e.dataTransfer.setData('text/plain', chapter.id)
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragOver={(e) => {
          e.preventDefault()
          if (dragOverId !== chapter.id) setDragOverId(chapter.id)
        }}
        onDragLeave={() => {
          if (dragOverId === chapter.id) setDragOverId(null)
        }}
        onDrop={(e) => handleDrop(chapter.id, e)}
        onDragEnd={() => {
          setDraggingId(null)
          setDragOverId(null)
        }}
        className="group relative rounded-lg transition-colors"
        style={{
          backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
          borderTop: isDragOver ? '2px solid var(--accent-primary)' : '2px solid transparent',
          opacity: draggingId === chapter.id ? 0.5 : 1,
        }}
      >
        {/* Barra vertical luminosa no capítulo ativo */}
        {isActive ? (
          <span
            aria-hidden="true"
            className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-full"
            style={{
              backgroundColor: 'var(--accent-primary)',
              boxShadow: '0 0 8px var(--accent-primary)',
            }}
          />
        ) : null}

        {isEditing ? (
          <div className="px-2 py-1.5">
            <input
              type="text"
              autoFocus
              aria-label="Renomear capítulo"
              value={editingTitle}
              onChange={(e) => setEditingTitle(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitRename()
                } else if (e.key === 'Escape') {
                  setEditingId(null)
                  setEditingTitle('')
                }
              }}
              className="w-full rounded border px-1.5 py-0.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--accent-primary)',
                color: 'var(--ink-primary)',
              }}
            />
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2.5 py-2">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              title={`Status: ${dotMeta.label}`}
              style={{ backgroundColor: dotMeta.colorVar }}
            />
            <button
              type="button"
              onClick={() => onSelectChapter(chapter.id)}
              onDoubleClick={() => {
                setEditingId(chapter.id)
                setEditingTitle(chapter.title)
              }}
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
            >
              <span
                className="font-mono-meta w-4 shrink-0 text-[9.5px]"
                style={{ color: isActive ? 'var(--accent-primary)' : 'var(--ink-muted)' }}
              >
                {index + 1}
              </span>
              <span
                className="truncate text-[10.5px] font-medium tracking-[0.04em] uppercase"
                style={{
                  color: isActive ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                }}
              >
                {chapter.title}
              </span>
            </button>

            <span
              className="font-mono-meta shrink-0 text-[9.5px] group-hover:hidden"
              style={{ color: 'var(--ink-muted)' }}
            >
              {chapter.wordCount}
            </span>

            <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => moveByOffset(index, -1)}
                aria-label="Mover para cima"
                className="rounded p-0.5 disabled:opacity-25"
                style={{ color: 'var(--ink-muted)' }}
              >
                <ChevronUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                disabled={index === chapters.length - 1}
                onClick={() => moveByOffset(index, 1)}
                aria-label="Mover para baixo"
                className="rounded p-0.5 disabled:opacity-25"
                style={{ color: 'var(--ink-muted)' }}
              >
                <ChevronDown className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingId(chapter.id)
                  setEditingTitle(chapter.title)
                }}
                aria-label="Renomear"
                className="rounded p-0.5"
                style={{ color: 'var(--ink-muted)' }}
              >
                <Pencil className="h-2.5 w-2.5" />
              </button>
            </div>
          </div>
        )}

        {structureMode ? (
          <div className="px-6 pb-1.5">
            {editingPartId === chapter.id ? (
              <input
                type="text"
                autoFocus
                value={partDraft}
                onChange={(e) => setPartDraft(e.target.value)}
                onBlur={() => commitPart(chapter.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitPart(chapter.id)
                  if (e.key === 'Escape') setEditingPartId(null)
                }}
                placeholder="Ex.: Parte I"
                className="w-full rounded border px-1.5 py-0.5 text-[9.5px] outline-none"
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
                  setEditingPartId(chapter.id)
                  setPartDraft(chapter.partTitle ?? '')
                }}
                className="text-[9.5px] hover:underline"
                style={{ color: 'var(--accent-primary)' }}
              >
                {chapter.partTitle ? chapter.partTitle : '+ Parte/Ato'}
              </button>
            )}
          </div>
        ) : null}
      </li>
    )
  }

  return (
    <aside
      aria-label="Lista de capítulos"
      className={`flex flex-col border-r ${inDrawer ? 'h-full' : 'h-[calc(100vh-2rem)]'}`}
      style={{
        backgroundColor: 'color-mix(in srgb, var(--surface-sidebar) 88%, transparent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Topo compacto */}
      <div
        className="flex items-center justify-between border-b px-3 py-2.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span
          className="text-[10px] font-semibold tracking-[0.2em] uppercase"
          style={{ color: 'var(--ink-secondary)' }}
        >
          Capítulos
        </span>

        <div className="flex items-center gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={handleDocxChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            title="Importar .docx"
            aria-label="Importar .docx"
            className="rounded p-1 transition-colors hover:opacity-100 disabled:opacity-40"
            style={{ color: 'var(--ink-muted)' }}
          >
            <Upload className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setStructureMode((p) => !p)}
            title="Agrupar por partes/atos"
            aria-label="Alternar estrutura"
            aria-pressed={structureMode}
            className="rounded p-1 transition-colors"
            style={{
              color: structureMode ? 'var(--accent-primary)' : 'var(--ink-muted)',
              backgroundColor: structureMode ? 'var(--accent-soft)' : 'transparent',
            }}
          >
            <FolderKanban className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onCreateChapter}
            title="Novo capítulo"
            aria-label="Novo capítulo"
            className="rounded p-1 transition-colors hover:opacity-100"
            style={{ color: 'var(--accent-primary)' }}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Lista */}
      <div className="flex-1 overflow-y-auto px-1.5 py-2">
        {structureMode ? (
          <div className="space-y-3">
            {groupedChapters.map((group) => (
              <div key={group.partTitle}>
                <div
                  className="mb-1 flex items-center justify-between px-2 text-[9px] font-semibold tracking-[0.14em] uppercase"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  <span className="truncate">{group.partTitle}</span>
                  <span className="font-mono-meta">{group.items.length}</span>
                </div>
                <ul className="space-y-0.5">
                  {group.items.map(({ chapter, index }) => renderRow(chapter, index))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <ul className="space-y-0.5">
            {chapters.map((chapter, index) => renderRow(chapter, index))}
          </ul>
        )}
      </div>

      {/* Rodapé discreto */}
      <div
        className="flex items-center justify-between gap-2 border-t px-3 py-2 text-[10px]"
        style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
      >
        <span className="font-mono-meta truncate">
          {chapters.length} cap. · {totalWords.toLocaleString('pt-BR')} pal.
        </span>
        {activeChapterId && chapters.length > 0 ? (
          confirmDeleteActive ? (
            <button
              type="button"
              onClick={() => {
                setConfirmDeleteActive(false)
                onDeleteChapter(activeChapterId)
              }}
              className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold text-white"
              style={{ backgroundColor: 'var(--badge-danger)' }}
            >
              Confirmar
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDeleteActive(true)}
              title="Apagar capítulo aberto"
              aria-label="Apagar capítulo aberto"
              className="shrink-0 rounded p-0.5 opacity-65 hover:opacity-100"
              style={{ color: 'var(--badge-danger)' }}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )
        ) : null}
      </div>
    </aside>
  )
}
