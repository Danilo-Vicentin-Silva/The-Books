import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowRight,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react'
import { db } from '@/db/database'
import {
  createAgendaTask,
  deleteAgendaTask,
  saveLaunchGoal,
  toggleLaunchStage,
  updateAgendaTask,
} from '@/db/repositories'
import type { AgendaTask, AgendaTaskBucket, Book, LaunchStageId } from '@/types/studio'

interface AgendaViewProps {
  books: Book[]
  activeBook: Book | null
}

const LAUNCH_STAGES: ReadonlyArray<{ id: LaunchStageId; label: string }> = [
  { id: 'escrever', label: 'Escrever' },
  { id: 'revisar', label: 'Revisar' },
  { id: 'diagramar', label: 'Diagramar' },
  { id: 'capa', label: 'Capa' },
  { id: 'criativos', label: 'Criativos' },
  { id: 'lancar', label: 'Lançar' },
]

const BUCKET_META: ReadonlyArray<{
  id: AgendaTaskBucket
  title: string
  subtitle: string
  placeholder: string
  empty: string
  nextBucket: AgendaTaskBucket | null
}> = [
  {
    id: 'hoje',
    title: 'HOJE',
    subtitle: 'MEMÓRIA VIVA DO DIA',
    placeholder: 'Adicionar para hoje',
    empty: 'Sem pendências para hoje.',
    nextBucket: 'amanha',
  },
  {
    id: 'amanha',
    title: 'AMANHÃ',
    subtitle: 'SEPARADO PARA DEPOIS',
    placeholder: 'Adicionar para amanhã',
    empty: 'Nada separado ainda.',
    nextBucket: 'horizonte',
  },
  {
    id: 'horizonte',
    title: 'NO HORIZONTE',
    subtitle: 'DATAS MAIS ADIANTADAS',
    placeholder: 'Agendar mais adiante',
    empty: 'Depois disso, só a estrela.',
    nextBucket: 'hoje',
  },
]

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function defaultLaunchIso(): string {
  const d = new Date()
  d.setDate(d.getDate() + 120)
  return d.toISOString().slice(0, 10)
}

function daysUntil(dateIso: string): number {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const [y, m, d] = dateIso.split('-').map(Number)
  if (!y || !m || !d) return 0
  const target = new Date(y, m - 1, d).getTime()
  return Math.round((target - today) / (1000 * 60 * 60 * 24))
}

function formatDateBr(dateIso?: string): string {
  if (!dateIso) return ''
  const [y, m, d] = dateIso.split('-')
  if (!y || !m || !d) return dateIso
  return `${d}/${m}/${y}`
}

export function AgendaView({ books, activeBook }: AgendaViewProps) {
  const launchGoals = useLiveQuery(() => db.launchGoals.toArray(), [], [])
  const agendaTasks = useLiveQuery(() => db.agendaTasks.toArray(), [], [])
  const chapters = useLiveQuery(() => db.chapters.toArray(), [], [])

  const [filterBookId, setFilterBookId] = useState<'all' | 'standalone' | string>(
    activeBook?.id ?? 'all',
  )
  const [viewMode, setViewMode] = useState<'daily' | 'calendar'>('daily')
  const [drafts, setDrafts] = useState<Record<AgendaTaskBucket, string>>({
    hoje: '',
    amanha: '',
    horizonte: '',
  })
  const [horizonDate, setHorizonDate] = useState('')
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })
  const [selectedCalDate, setSelectedCalDate] = useState<string | null>(null)
  const [calDraft, setCalDraft] = useState('')

  const focusBook = useMemo(() => {
    if (filterBookId !== 'all' && filterBookId !== 'standalone') {
      return books.find((b) => b.id === filterBookId) ?? activeBook ?? books[0] ?? null
    }
    return activeBook ?? books[0] ?? null
  }, [filterBookId, books, activeBook])

  const focusGoal = useMemo(() => {
    if (!focusBook) return null
    return launchGoals.find((g) => g.bookId === focusBook.id) ?? null
  }, [focusBook, launchGoals])

  const focusStats = useMemo(() => {
    if (!focusBook) return { words: 0, chaptersCount: 0 }
    const chs = chapters.filter((c) => c.bookId === focusBook.id)
    const chWords = chs.reduce((sum, c) => sum + c.wordCount, 0)
    return {
      words: Math.max(focusBook.currentWords, chWords),
      chaptersCount: chs.length,
    }
  }, [focusBook, chapters])

  const targetDateIso = focusGoal?.targetDate || defaultLaunchIso()
  const remainingDays = daysUntil(targetDateIso)
  const completedStages = focusGoal?.completedStages ?? []
  const completedCount = completedStages.length
  const ringProgress = Math.max(
    0.04,
    Math.min(1, remainingDays <= 0 ? 1 : (180 - Math.min(180, remainingDays)) / 180),
  )

  const filteredTasks = useMemo(() => {
    return agendaTasks
      .filter((task) => {
        if (filterBookId === 'all') return true
        if (filterBookId === 'standalone') return task.bookId === null
        return task.bookId === filterBookId
      })
      .sort((a, b) => Number(a.done) - Number(b.done) || a.createdAt - b.createdAt)
  }, [agendaTasks, filterBookId])

  const todayStr = todayIso()

  const handleAddTask = async (bucket: AgendaTaskBucket) => {
    const title = drafts[bucket].trim()
    if (!title) return
    const targetBookId =
      filterBookId === 'standalone'
        ? null
        : filterBookId === 'all'
          ? focusBook?.id ?? null
          : filterBookId
    const due =
      bucket === 'hoje'
        ? todayStr
        : bucket === 'horizonte' && horizonDate
          ? horizonDate
          : undefined
    await createAgendaTask({
      bookId: targetBookId,
      title,
      bucket,
      dueDate: due,
    })
    setDrafts((prev) => ({ ...prev, [bucket]: '' }))
    if (bucket === 'horizonte') setHorizonDate('')
  }

  const handleAddCalendarTask = async () => {
    if (!selectedCalDate || !calDraft.trim()) return
    const bucket: AgendaTaskBucket =
      selectedCalDate === todayStr ? 'hoje' : 'horizonte'
    await createAgendaTask({
      bookId: filterBookId === 'standalone' ? null : focusBook?.id ?? null,
      title: calDraft.trim(),
      bucket,
      dueDate: selectedCalDate,
    })
    setCalDraft('')
  }

  const calendarDays = useMemo(() => {
    const firstDay = new Date(calMonth.year, calMonth.month, 1)
    const startWeekday = firstDay.getDay()
    const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate()
    const cells: Array<{ iso: string | null; day: number | null }> = []
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ iso: null, day: null })
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const m = String(calMonth.month + 1).padStart(2, '0')
      const day = String(d).padStart(2, '0')
      cells.push({ iso: `${calMonth.year}-${m}-${day}`, day: d })
    }
    return cells
  }, [calMonth])

  const monthLabel = useMemo(() => {
    const raw = new Date(calMonth.year, calMonth.month, 1).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    })
    return raw.charAt(0).toUpperCase() + raw.slice(1)
  }, [calMonth])

  const ringRadius = 50
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset = ringCircumference * (1 - ringProgress)

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* Barra superior: filtros de livro + toggle Dia a dia / Calendário */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterBookId('all')}
            className="rounded-full border px-3 py-1 text-xs font-medium transition-colors"
            style={{
              backgroundColor:
                filterBookId === 'all' ? 'var(--accent-soft)' : 'var(--surface-input)',
              borderColor:
                filterBookId === 'all' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              color:
                filterBookId === 'all' ? 'var(--accent-primary)' : 'var(--ink-secondary)',
            }}
          >
            Tudo
          </button>
          {books.map((book) => {
            const active = filterBookId === book.id
            return (
              <button
                key={book.id}
                type="button"
                onClick={() => setFilterBookId(book.id)}
                className="flex max-w-[200px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-input)',
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: active ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                }}
              >
                <Star className="h-3 w-3 shrink-0" />
                <span className="truncate">{book.title}</span>
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => setFilterBookId('standalone')}
            className="rounded-full border px-3 py-1 text-xs font-medium transition-colors"
            style={{
              backgroundColor:
                filterBookId === 'standalone'
                  ? 'var(--accent-soft)'
                  : 'var(--surface-input)',
              borderColor:
                filterBookId === 'standalone'
                  ? 'var(--accent-primary)'
                  : 'var(--border-subtle)',
              color:
                filterBookId === 'standalone'
                  ? 'var(--accent-primary)'
                  : 'var(--ink-secondary)',
            }}
          >
            Avulsas
          </button>
        </div>

        <div
          className="flex rounded-full border p-0.5 text-xs"
          style={{
            backgroundColor: 'var(--surface-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setViewMode('daily')}
            className="rounded-full px-3.5 py-1 font-semibold transition-colors"
            style={{
              backgroundColor:
                viewMode === 'daily' ? 'var(--accent-primary)' : 'transparent',
              color:
                viewMode === 'daily' ? 'var(--ink-on-accent)' : 'var(--ink-secondary)',
            }}
          >
            Dia a dia
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className="flex items-center gap-1 rounded-full px-3.5 py-1 font-semibold transition-colors"
            style={{
              backgroundColor:
                viewMode === 'calendar' ? 'var(--accent-primary)' : 'transparent',
              color:
                viewMode === 'calendar' ? 'var(--ink-on-accent)' : 'var(--ink-secondary)',
            }}
          >
            <CalendarIcon className="h-3 w-3" />
            Calendário
          </button>
        </div>
      </header>

      {/* Hero Glass Card: RUMO AO LANÇAMENTO */}
      {focusBook ? (
        <section
          className="glass-card rounded-3xl border p-6"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex items-center gap-3">
                <span
                  className="text-[10px] font-semibold tracking-[0.26em] uppercase"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Rumo ao Lançamento
                </span>
                <span
                  className="h-px flex-1 max-w-[140px]"
                  style={{ backgroundColor: 'var(--border-subtle)' }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <h1
                  className="font-display text-3xl font-semibold uppercase tracking-wide sm:text-4xl"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {focusBook.title}
                </h1>
                <div className="flex items-center gap-2">
                  <Sparkles
                    className="h-3.5 w-3.5"
                    style={{ color: 'var(--accent-primary)' }}
                  />
                  <input
                    type="date"
                    aria-label="Data alvo de lançamento"
                    value={targetDateIso}
                    onChange={(e) => {
                      if (e.target.value) {
                        void saveLaunchGoal(focusBook.id, {
                          targetDate: e.target.value,
                        })
                      }
                    }}
                    className="font-mono-meta rounded-lg border px-2.5 py-1 text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--surface-input)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Anel Luminoso de Contagem Regressiva */}
            <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
              <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r={ringRadius + 9}
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="1"
                  strokeDasharray="2 5"
                  opacity="0.38"
                />
                <circle
                  cx="64"
                  cy="64"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--border-subtle)"
                  strokeWidth="6"
                />
                <circle
                  cx="64"
                  cy="64"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span
                  className="font-display text-3xl font-bold leading-none"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  {remainingDays === 0
                    ? 'HOJE'
                    : remainingDays > 0
                      ? remainingDays
                      : `+${Math.abs(remainingDays)}`}
                </span>
                <span
                  className="mt-1 text-[9px] font-semibold tracking-[0.2em] uppercase"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {remainingDays === 0 ? 'lançamento' : 'dias'}
                </span>
              </div>
            </div>
          </div>

          {/* Trilha Interativa de 6 Marcos */}
          <div className="mt-6">
            <div className="relative flex items-start justify-between gap-2 overflow-x-auto pb-2">
              <div
                className="pointer-events-none absolute top-[15px] right-8 left-8 h-px border-t border-dashed"
                style={{ borderColor: 'var(--border-strong)' }}
              />
              {LAUNCH_STAGES.map((stage) => {
                const done = completedStages.includes(stage.id)
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => void toggleLaunchStage(focusBook.id, stage.id)}
                    className="group relative z-10 flex min-w-[78px] flex-1 flex-col items-center gap-1.5 text-center"
                  >
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full border transition-all"
                      style={{
                        backgroundColor: done
                          ? 'var(--accent-soft)'
                          : 'var(--surface-input)',
                        borderColor: done
                          ? 'var(--accent-primary)'
                          : 'var(--border-subtle)',
                        color: done ? 'var(--accent-primary)' : 'var(--ink-muted)',
                        boxShadow: done
                          ? '0 0 14px color-mix(in srgb, var(--accent-primary) 40%, transparent)'
                          : undefined,
                      }}
                    >
                      {done ? (
                        <Sparkles className="h-3.5 w-3.5" />
                      ) : (
                        <Plus className="h-3 w-3 opacity-60" />
                      )}
                    </span>
                    <span
                      className="text-xs font-medium"
                      style={{
                        color: done ? 'var(--ink-primary)' : 'var(--ink-muted)',
                      }}
                    >
                      {stage.label}
                    </span>
                    {stage.id === 'escrever' ? (
                      <span
                        className="font-mono-meta text-[9.5px]"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {focusStats.words.toLocaleString('pt-BR')} palavras
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>

            <div
              className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-[11px]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span style={{ color: 'var(--ink-muted)' }}>Vinculado a</span>
                <span className="font-semibold" style={{ color: 'var(--accent-primary)' }}>
                  {focusBook.title}
                </span>
                <span
                  className="font-mono-meta rounded-full border px-2.5 py-0.5 text-[10px]"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--surface-input)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  {focusStats.words.toLocaleString('pt-BR')} palavras ·{' '}
                  {focusStats.chaptersCount} caps
                </span>
              </div>
              <span
                className="font-mono-meta rounded-full border px-2.5 py-0.5 text-[10px] font-semibold"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-primary)',
                }}
              >
                {completedCount}/6 etapas concluídas
              </span>
            </div>
          </div>
        </section>
      ) : null}

      {/* Visualização Dia a dia vs Calendário */}
      {viewMode === 'daily' ? (
        <section className="grid gap-4 md:grid-cols-3">
          {BUCKET_META.map((bucket) => {
            const list = filteredTasks.filter((t) => t.bucket === bucket.id)
            return (
              <div
                key={bucket.id}
                className="glass-card flex min-h-[260px] flex-col rounded-2xl border p-4"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="mb-3 border-b pb-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between">
                    <h2
                      className="text-xs font-semibold tracking-[0.16em] uppercase"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      {bucket.title}
                    </h2>
                    <span
                      className="font-mono-meta text-[10px]"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {list.length}
                    </span>
                  </div>
                  <p
                    className="mt-0.5 text-[9.5px] tracking-[0.14em] uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {bucket.subtitle}
                  </p>
                </div>

                <div className="flex-1 space-y-2">
                  {list.length === 0 ? (
                    <p
                      className="py-8 text-center font-editorial text-xs italic"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      ✦ {bucket.empty}
                    </p>
                  ) : (
                    list.map((task: AgendaTask) => {
                      const overdue =
                        !task.done && Boolean(task.dueDate && task.dueDate < todayStr)
                      return (
                        <div
                          key={task.id}
                          className="group flex items-start gap-2 rounded-xl border p-2.5 transition-colors"
                          style={{
                            backgroundColor: 'var(--surface-input)',
                            borderColor: overdue
                              ? 'rgba(220, 88, 88, 0.45)'
                              : 'var(--border-subtle)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              void updateAgendaTask(task.id, { done: !task.done })
                            }
                            aria-label={
                              task.done ? 'Reabrir tarefa' : 'Concluir tarefa'
                            }
                            className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border"
                            style={{
                              borderColor: task.done
                                ? 'var(--accent-primary)'
                                : 'var(--ink-muted)',
                              backgroundColor: task.done
                                ? 'var(--accent-primary)'
                                : 'transparent',
                              color: 'var(--ink-on-accent)',
                            }}
                          >
                            {task.done ? <Check className="h-2.5 w-2.5" /> : null}
                          </button>

                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-xs leading-snug ${task.done ? 'line-through opacity-55' : ''}`}
                              style={{ color: 'var(--ink-primary)' }}
                            >
                              {task.title}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[9.5px]">
                              {overdue ? (
                                <span
                                  className="font-semibold uppercase"
                                  style={{ color: 'var(--badge-danger)' }}
                                >
                                  vencida
                                </span>
                              ) : task.dueDate ? (
                                <span
                                  className="font-mono-meta"
                                  style={{ color: 'var(--ink-muted)' }}
                                >
                                  {formatDateBr(task.dueDate)}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                            {bucket.nextBucket ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void updateAgendaTask(task.id, {
                                    bucket: bucket.nextBucket!,
                                  })
                                }
                                title="Mover para próxima coluna"
                                className="rounded p-1 hover:bg-white/10"
                                style={{ color: 'var(--ink-muted)' }}
                              >
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => void deleteAgendaTask(task.id)}
                              title="Excluir tarefa"
                              className="rounded p-1 hover:bg-white/10"
                              style={{ color: 'var(--badge-danger)' }}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>

                {/* Adição inline */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    void handleAddTask(bucket.id)
                  }}
                  className="mt-3 space-y-1.5 border-t pt-2.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={drafts[bucket.id]}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [bucket.id]: e.target.value,
                        }))
                      }
                      placeholder={bucket.placeholder}
                      className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--surface-input)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--ink-primary)',
                      }}
                    />
                    <button
                      type="submit"
                      aria-label={bucket.placeholder}
                      className="rounded-lg p-1.5"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {bucket.id === 'horizonte' ? (
                    <input
                      type="date"
                      value={horizonDate}
                      onChange={(e) => setHorizonDate(e.target.value)}
                      className="font-mono-meta w-full rounded-lg border px-2 py-1 text-[10px] outline-none"
                      style={{
                        backgroundColor: 'var(--surface-input)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--ink-muted)',
                      }}
                    />
                  ) : null}
                </form>
              </div>
            )
          })}
        </section>
      ) : (
        /* Visualização Calendário */
        <section
          className="glass-card rounded-2xl border p-5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="mb-4 flex items-center justify-between">
            <h2
              className="font-display text-2xl font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              {monthLabel}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setCalMonth((prev) =>
                    prev.month === 0
                      ? { year: prev.year - 1, month: 11 }
                      : { year: prev.year, month: prev.month - 1 },
                  )
                }
                aria-label="Mês anterior"
                className="rounded-lg border p-1.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCalMonth((prev) =>
                    prev.month === 11
                      ? { year: prev.year + 1, month: 0 }
                      : { year: prev.year, month: prev.month + 1 },
                  )
                }
                aria-label="Próximo mês"
                className="rounded-lg border p-1.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold uppercase tracking-wider">
            {WEEKDAYS.map((day) => (
              <div key={day} className="pb-1" style={{ color: 'var(--ink-muted)' }}>
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell, idx) => {
              if (!cell.iso || !cell.day) {
                return <div key={`empty_${idx}`} className="min-h-[82px]" />
              }
              const isToday = cell.iso === todayStr
              const isLaunch = cell.iso === targetDateIso
              const isSelected = cell.iso === selectedCalDate
              const dayTasks = filteredTasks.filter((t) => t.dueDate === cell.iso)
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedCalDate(cell.iso)}
                  className="flex min-h-[82px] flex-col rounded-xl border p-1.5 text-left transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--accent-soft)'
                      : 'var(--surface-input)',
                    borderColor: isLaunch
                      ? 'var(--accent-primary)'
                      : isToday
                        ? 'var(--border-strong)'
                        : 'var(--border-subtle)',
                  }}
                >
                  <span
                    className="font-mono-meta text-[10.5px] font-semibold"
                    style={{
                      color: isToday || isLaunch
                        ? 'var(--accent-primary)'
                        : 'var(--ink-secondary)',
                    }}
                  >
                    {cell.day}
                  </span>
                  <div className="mt-1 space-y-0.5 overflow-hidden">
                    {isLaunch ? (
                      <div
                        className="truncate rounded px-1 py-0.5 text-[9px] font-semibold"
                        style={{
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--ink-on-accent)',
                        }}
                      >
                        ★ Lançamento
                      </div>
                    ) : null}
                    {dayTasks.slice(0, 2).map((task) => (
                      <div
                        key={task.id}
                        className="truncate rounded px-1 py-0.5 text-[9px]"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--ink-primary)',
                        }}
                      >
                        {task.title}
                      </div>
                    ))}
                    {dayTasks.length > 2 ? (
                      <span
                        className="text-[8.5px]"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        +{dayTasks.length - 2} mais
                      </span>
                    ) : null}
                  </div>
                </button>
              )
            })}
          </div>

          {selectedCalDate ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void handleAddCalendarTask()
              }}
              className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span className="font-mono-meta text-xs" style={{ color: 'var(--accent-primary)' }}>
                {formatDateBr(selectedCalDate)}:
              </span>
              <input
                type="text"
                autoFocus
                value={calDraft}
                onChange={(e) => setCalDraft(e.target.value)}
                placeholder="Agendar tarefa para esta data..."
                className="min-w-[200px] flex-1 rounded-lg border px-3 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
              <button
                type="submit"
                className="rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--ink-on-accent)',
                }}
              >
                Adicionar
              </button>
            </form>
          ) : null}
        </section>
      )}
    </div>
  )
}
