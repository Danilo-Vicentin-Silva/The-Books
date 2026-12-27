import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Copy,
  Download,
  FileCode2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { db } from '@/db/database'
import {
  addNovelLanguage,
  createNovelProject,
  deleteNovelEpisode,
  ensureDefaultNovel,
  importChapterToNovel,
  reorderNovelEpisodes,
  setNovelActiveLanguage,
  setNovelEpisodeStatus,
  syncNovelEpisodeFromChapter,
  updateNovelEpisode,
} from '@/db/repositories'
import type { Book, Chapter, NovelEpisode, NovelEpisodeStatus } from '@/types/studio'

interface NovelsExportViewProps {
  book: Book
  chapters: Chapter[]
  onOpenChapterInManuscript: (chapterId: string) => void
}

const STATUS_DOT: Record<NovelEpisodeStatus, { label: string; colorVar: string }> = {
  rascunho: { label: 'Rascunho', colorVar: 'var(--ink-muted)' },
  revisao: { label: 'Em revisão', colorVar: 'var(--badge-warning)' },
  publicado: { label: 'Publicado', colorVar: 'var(--badge-success)' },
}

function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

function countParagraphs(text: string): number {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean).length
}

export function NovelsExportView({
  book,
  chapters,
  onOpenChapterInManuscript,
}: NovelsExportViewProps) {
  const novels = useLiveQuery(
    () => db.novelProjects.where('bookId').equals(book.id).toArray(),
    [book.id],
    [],
  )

  const [activeNovelId, setActiveNovelId] = useState<string>('')
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<string>('')
  const [creatingNovel, setCreatingNovel] = useState(false)
  const [newNovelTitle, setNewNovelTitle] = useState('')
  const [addingLang, setAddingLang] = useState(false)
  const [newLangCode, setNewLangCode] = useState('')
  const [importPickerOpen, setImportPickerOpen] = useState(false)
  const [copiedMode, setCopiedMode] = useState<'plain' | 'md' | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    void ensureDefaultNovel(book.id, 'Minha Novel')
  }, [book.id])

  const activeNovel = useMemo(
    () => novels.find((n) => n.id === activeNovelId) ?? novels[0] ?? null,
    [novels, activeNovelId],
  )

  const episodes = useLiveQuery(
    async () => {
      if (!activeNovel) return []
      const list = await db.novelEpisodes
        .where('novelId')
        .equals(activeNovel.id)
        .toArray()
      return list.sort((a, b) => a.order - b.order)
    },
    [activeNovel?.id],
    [],
  )

  const activeLang = activeNovel?.activeLanguage || 'PT-BR'
  const selectedIndex = useMemo(() => {
    const idx = episodes.findIndex((e) => e.id === selectedEpisodeId)
    return idx >= 0 ? idx : 0
  }, [episodes, selectedEpisodeId])

  const selectedEpisode: NovelEpisode | null = episodes[selectedIndex] ?? null

  const groupedEpisodes = useMemo(() => {
    const map = new Map<string, NovelEpisode[]>()
    for (const ep of episodes) {
      const key = ep.volume?.trim() || 'Sem Volume'
      const list = map.get(key) ?? []
      list.push(ep)
      map.set(key, list)
    }
    return Array.from(map.entries())
  }, [episodes])

  const currentText = selectedEpisode?.contentByLang[activeLang] ?? ''
  const currentStatus: NovelEpisodeStatus =
    selectedEpisode?.statusByLang[activeLang] ?? 'rascunho'
  const currentUrl = selectedEpisode?.publishedUrlByLang[activeLang] ?? ''

  const sourceChapter = selectedEpisode?.sourceChapterId
    ? chapters.find((c) => c.id === selectedEpisode.sourceChapterId) ?? null
    : null

  const flash = (msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice(null), 2200)
  }

  const copyToClipboard = async (text: string, mode: 'plain' | 'md') => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopiedMode(mode)
    window.setTimeout(() => setCopiedMode(null), 1800)
  }

  const handleCopyPlain = () => {
    if (!selectedEpisode) return
    const out = `${selectedEpisode.title}\n\n${currentText}`.trim()
    void copyToClipboard(out, 'plain')
  }

  const handleCopyMarkdown = () => {
    if (!selectedEpisode) return
    const out = `# ${selectedEpisode.title}\n\n${currentText}`.trim()
    void copyToClipboard(out, 'md')
  }

  const handleDownloadTxt = () => {
    if (!activeNovel) return
    const text = episodes
      .map(
        (ep) =>
          `${ep.title}\n\n${ep.contentByLang[activeLang] ?? ''}`.trim(),
      )
      .join('\n\n• • •\n\n')
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${activeNovel.title.toLowerCase().replace(/\s+/g, '-')}-${activeLang.toLowerCase()}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleCreateNovel = async () => {
    if (!newNovelTitle.trim()) return
    const created = await createNovelProject(book.id, newNovelTitle)
    setActiveNovelId(created.id)
    setNewNovelTitle('')
    setCreatingNovel(false)
  }

  const handleAddLang = async () => {
    if (!activeNovel || !newLangCode.trim()) return
    await addNovelLanguage(activeNovel.id, newLangCode)
    setNewLangCode('')
    setAddingLang(false)
  }

  const handleMove = async (delta: -1 | 1) => {
    if (!activeNovel || !selectedEpisode) return
    const target = selectedIndex + delta
    if (target < 0 || target >= episodes.length) return
    const next = [...episodes]
    const [moved] = next.splice(selectedIndex, 1)
    next.splice(target, 0, moved)
    await reorderNovelEpisodes(
      activeNovel.id,
      next.map((e) => e.id),
    )
  }

  const handleSync = async () => {
    if (!selectedEpisode) return
    const ok = await syncNovelEpisodeFromChapter(selectedEpisode.id)
    flash(ok ? 'Sincronizado com o Manuscrito.' : 'Sem capítulo de origem vinculado.')
  }

  return (
    <div className="flex h-[calc(100vh-2rem)] min-w-0 overflow-hidden">
      {/* Sidebar esquerda: Seletor de Novel + Episódios */}
      <aside
        className="flex w-[240px] shrink-0 flex-col border-r"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface-sidebar) 88%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="space-y-2 border-b p-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span
            className="block text-[9.5px] font-semibold tracking-[0.2em] uppercase"
            style={{ color: 'var(--ink-muted)' }}
          >
            Novels
          </span>
          <div className="flex gap-1.5">
            <select
              aria-label="Selecionar Novel"
              value={activeNovel?.id ?? ''}
              onChange={(e) => {
                setActiveNovelId(e.target.value)
                setSelectedEpisodeId('')
              }}
              className="min-w-0 flex-1 rounded-lg border px-2 py-1.5 text-xs font-medium outline-none"
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              {novels.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setCreatingNovel((p) => !p)}
              aria-label="Nova Novel"
              className="rounded-lg border px-2 py-1.5"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent-primary)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {creatingNovel ? (
            <div className="flex gap-1">
              <input
                type="text"
                autoFocus
                value={newNovelTitle}
                onChange={(e) => setNewNovelTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleCreateNovel()
                  if (e.key === 'Escape') setCreatingNovel(false)
                }}
                placeholder="Nome da Novel..."
                className="min-w-0 flex-1 rounded border px-2 py-1 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--accent-primary)',
                  color: 'var(--ink-primary)',
                }}
              />
              <button
                type="button"
                onClick={() => void handleCreateNovel()}
                className="rounded px-2 py-1 text-[10px] font-semibold"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--ink-on-accent)',
                }}
              >
                Ok
              </button>
            </div>
          ) : null}
        </div>

        {/* Lista agrupada por Volume */}
        <div className="flex-1 space-y-3 overflow-y-auto px-2 py-3">
          {groupedEpisodes.length === 0 ? (
            <p
              className="px-2 py-8 text-center text-[11px] leading-relaxed"
              style={{ color: 'var(--ink-muted)' }}
            >
              Nenhum episódio ainda. Traga capítulos do Manuscrito abaixo ou
              selecione um trecho no editor.
            </p>
          ) : (
            groupedEpisodes.map(([vol, list]) => (
              <div key={vol} className="space-y-1">
                <span
                  className="block px-2 text-[9px] font-semibold tracking-[0.16em] uppercase"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {vol}
                </span>
                {list.map((ep) => {
                  const active = ep.id === selectedEpisode?.id
                  const epText = ep.contentByLang[activeLang] ?? ''
                  const st = ep.statusByLang[activeLang] ?? 'rascunho'
                  return (
                    <button
                      key={ep.id}
                      type="button"
                      onClick={() => setSelectedEpisodeId(ep.id)}
                      className="w-full rounded-lg border px-2.5 py-2 text-left transition-colors"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent-soft)'
                          : 'transparent',
                        borderColor: active
                          ? 'var(--border-strong)'
                          : 'transparent',
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: STATUS_DOT[st].colorVar }}
                        />
                        <span
                          className="font-mono-meta text-[9.5px]"
                          style={{ color: 'var(--accent-primary)' }}
                        >
                          {ep.chapterNumber}
                        </span>
                        <span
                          className="truncate text-xs font-medium"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {ep.title}
                        </span>
                      </div>
                      <span
                        className="font-mono-meta mt-0.5 block pl-3 text-[9px]"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {countWords(epText).toLocaleString('pt-BR')} palavras
                      </span>
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>

        {/* Rodapé: Trazer capítulo do Manuscrito */}
        <div
          className="relative space-y-1.5 border-t p-2.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {importPickerOpen ? (
            <div
              className="glass-card absolute right-2 bottom-full left-2 z-20 mb-2 max-h-56 overflow-y-auto rounded-xl border p-2 shadow-2xl"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <span
                className="mb-1.5 block px-1.5 text-[9.5px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--accent-primary)' }}
              >
                Importar do Manuscrito
              </span>
              {chapters.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    if (!activeNovel) return
                    void importChapterToNovel(activeNovel.id, ch).then((created) => {
                      setSelectedEpisodeId(created.id)
                      setImportPickerOpen(false)
                      flash(`"${ch.title}" importado para ${activeNovel.title}.`)
                    })
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs hover:opacity-90"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <span className="truncate">{ch.title}</span>
                  <span className="font-mono-meta text-[9px]" style={{ color: 'var(--ink-muted)' }}>
                    {ch.wordCount}p
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          <button
            type="button"
            disabled={chapters.length === 0 || !activeNovel}
            onClick={() => setImportPickerOpen((p) => !p)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[10.5px] font-semibold disabled:opacity-45"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Trazer do Manuscrito
          </button>

          <button
            type="button"
            disabled={episodes.length === 0}
            onClick={handleDownloadTxt}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[10.5px] disabled:opacity-45"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            <Download className="h-3 w-3" />
            Baixar .txt ({activeLang})
          </button>
        </div>
      </aside>

      {/* Área Principal */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Abas de Idioma */}
        <header
          className="flex h-10 shrink-0 items-center justify-between gap-2 border-b px-4"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'color-mix(in srgb, var(--surface-sidebar) 75%, transparent)',
          }}
        >
          <div className="flex items-center gap-1.5">
            {(activeNovel?.languages ?? ['PT-BR']).map((lang, idx) => {
              const active = lang === activeLang
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() =>
                    activeNovel && void setNovelActiveLanguage(activeNovel.id, lang)
                  }
                  className="rounded-lg border px-2.5 py-1 text-[10.5px] font-semibold tracking-wider uppercase"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                  }}
                >
                  {lang} {idx === 0 ? '★' : ''}
                </button>
              )
            })}

            {addingLang ? (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  autoFocus
                  maxLength={8}
                  value={newLangCode}
                  onChange={(e) => setNewLangCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleAddLang()
                    if (e.key === 'Escape') setAddingLang(false)
                  }}
                  placeholder="EN, ES..."
                  className="w-20 rounded border px-2 py-0.5 text-[10px] uppercase outline-none"
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor: 'var(--accent-primary)',
                    color: 'var(--ink-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => void handleAddLang()}
                  className="rounded px-2 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--ink-on-accent)',
                  }}
                >
                  Ok
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAddingLang(true)}
                className="rounded-lg border border-dashed px-2.5 py-1 text-[10px]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-muted)',
                }}
              >
                + idioma
              </button>
            )}
          </div>

          {notice ? (
            <span className="text-[11px]" style={{ color: 'var(--badge-success)' }}>
              ✓ {notice}
            </span>
          ) : null}
        </header>

        {!selectedEpisode ? (
          <div className="flex flex-1 items-center justify-center p-6 text-center">
            <div className="glass-card max-w-md space-y-2 rounded-2xl border p-8">
              <FileCode2
                className="mx-auto h-9 w-9"
                style={{ color: 'var(--accent-primary)' }}
              />
              <h2 className="font-display text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Publique em formato Web Novel
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                Traga um capítulo do Manuscrito pelo botão à esquerda ou selecione
                um trecho enquanto escreve e clique em <strong>Novels</strong>.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Linha de metadados (Volume / Arco / Capítulo / Status) */}
            <div
              className="grid shrink-0 gap-2.5 border-b px-5 py-3 text-[10px] sm:grid-cols-[120px_1fr_90px_150px]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <label style={{ color: 'var(--ink-muted)' }}>
                VOLUME
                <input
                  type="text"
                  value={selectedEpisode.volume}
                  onChange={(e) =>
                    void updateNovelEpisode(selectedEpisode.id, { volume: e.target.value })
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
                ARCO
                <input
                  type="text"
                  value={selectedEpisode.arc}
                  onChange={(e) =>
                    void updateNovelEpisode(selectedEpisode.id, { arc: e.target.value })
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
                CAPÍTULO
                <input
                  type="text"
                  value={selectedEpisode.chapterNumber}
                  onChange={(e) =>
                    void updateNovelEpisode(selectedEpisode.id, {
                      chapterNumber: e.target.value,
                    })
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
                STATUS ({activeLang})
                <select
                  value={currentStatus}
                  onChange={(e) =>
                    void setNovelEpisodeStatus(
                      selectedEpisode.id,
                      activeLang,
                      e.target.value as NovelEpisodeStatus,
                    )
                  }
                  className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <option value="rascunho">Rascunho</option>
                  <option value="revisao">Em revisão</option>
                  <option value="publicado">Publicado</option>
                </select>
              </label>
            </div>

            {/* Editor central limpo */}
            <div className="flex-1 overflow-y-auto px-5 py-5">
              <div className="mx-auto max-w-[760px] space-y-3">
                <div>
                  <input
                    type="text"
                    value={selectedEpisode.title}
                    onChange={(e) =>
                      void updateNovelEpisode(selectedEpisode.id, { title: e.target.value })
                    }
                    className="font-display w-full bg-transparent text-3xl font-semibold outline-none"
                    style={{ color: 'var(--ink-primary)' }}
                  />
                  <span
                    className="font-mono-meta text-[10px] uppercase tracking-wider"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {sourceChapter ? sourceChapter.title : 'Episódio independente'} ·{' '}
                    {countParagraphs(currentText)} parágrafos
                  </span>
                </div>

                <textarea
                  rows={18}
                  value={currentText}
                  onChange={(e) =>
                    void updateNovelEpisode(selectedEpisode.id, {
                      contentByLang: {
                        ...selectedEpisode.contentByLang,
                        [activeLang]: e.target.value,
                      },
                    })
                  }
                  placeholder={`Escreva ou traduza a versão em ${activeLang}...`}
                  className="font-editorial w-full resize-y rounded-2xl border p-6 text-sm leading-[1.9] outline-none"
                  style={{
                    backgroundColor: 'var(--surface-paper)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
              </div>
            </div>

            {/* Barra de ações + link publicado */}
            <footer
              className="shrink-0 space-y-2 border-t px-5 py-3"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'color-mix(in srgb, var(--surface-sidebar) 88%, transparent)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="font-mono-meta text-[11px]"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {countWords(currentText).toLocaleString('pt-BR')} palavras · {activeLang}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyPlain}
                    className="flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--ink-on-accent)',
                    }}
                  >
                    {copiedMode === 'plain' ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedMode === 'plain' ? 'Copiado!' : 'Copiar'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyMarkdown}
                    className="rounded-lg border px-3 py-1.5 text-xs font-medium"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    {copiedMode === 'md' ? 'MD copiado!' : 'Markdown'}
                  </button>
                  <button
                    type="button"
                    disabled={!selectedEpisode.sourceChapterId}
                    onClick={() => void handleSync()}
                    className="flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <RefreshCw className="h-3 w-3" />
                    Sincronizar
                  </button>
                  <button
                    type="button"
                    disabled={!selectedEpisode.sourceChapterId}
                    onClick={() =>
                      selectedEpisode.sourceChapterId &&
                      onOpenChapterInManuscript(selectedEpisode.sourceChapterId)
                    }
                    className="flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <BookOpen className="h-3 w-3" />
                    Origem
                  </button>
                  <button
                    type="button"
                    disabled={selectedIndex === 0}
                    onClick={() => void handleMove(-1)}
                    aria-label="Mover para cima"
                    className="rounded-lg border p-1.5 disabled:opacity-35"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={selectedIndex >= episodes.length - 1}
                    onClick={() => void handleMove(1)}
                    aria-label="Mover para baixo"
                    className="rounded-lg border p-1.5 disabled:opacity-35"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void deleteNovelEpisode(selectedEpisode.id)
                      setSelectedEpisodeId('')
                    }}
                    aria-label="Excluir episódio"
                    className="rounded-lg border px-2.5 py-1.5 text-xs"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--badge-danger)',
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[10px]">
                <span
                  className="shrink-0 font-semibold tracking-wider uppercase"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Postado em ({activeLang})
                </span>
                <input
                  type="url"
                  value={currentUrl}
                  onChange={(e) =>
                    void updateNovelEpisode(selectedEpisode.id, {
                      publishedUrlByLang: {
                        ...selectedEpisode.publishedUrlByLang,
                        [activeLang]: e.target.value,
                      },
                    })
                  }
                  placeholder="https://... (link da publicação no Wattpad / Spirit)"
                  className="min-w-0 flex-1 rounded-lg border px-2.5 py-1 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
              </div>
            </footer>
          </>
        )}
      </div>
    </div>
  )
}
