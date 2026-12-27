import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Grid2x2,
  Link2,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Timer,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { db } from '@/db/database'
import {
  addCustomFileTrack,
  addCustomUrlTrack,
  deleteCustomTrack,
  updateSettings,
} from '@/db/repositories'
import {
  AMBIENT_LAYER_META,
  BUILT_IN_TRACKS,
  CONSTELLATION_EDGES,
  CONSTELLATION_STARS,
} from '@/features/radio/ambientTracks'
import {
  clearRadioError,
  getRadioAnalyserLevels,
  getRadioState,
  playRadioTrack,
  resetAmbientLayers,
  setAmbientLayerLevel,
  setRadioSleepTimer,
  stopRadio,
  subscribeRadioState,
  syncRadioVolume,
  toggleRadioPlay,
} from '@/features/radio/radioSingleton'
import type { AudioTrackGenre, RadioTrack } from '@/types/studio'

const CUSTOM_GENRES: AudioTrackGenre[] = [
  'Fantasia',
  'Épico',
  'Lo-Fi',
  'Cyberpunk',
  'Clássico',
  'Mistério',
  'Natureza',
  'Romance',
  'Foco Puro',
  'Personalizado',
]

const TIMER_OPTIONS: ReadonlyArray<{ label: string; minutes: number | null }> = [
  { label: 'Off', minutes: null },
  { label: '15m', minutes: 15 },
  { label: '30m', minutes: 30 },
  { label: '45m', minutes: 45 },
  { label: '60m', minutes: 60 },
]

interface UniversalEchoesModalProps {
  radioTrackId: string
  radioVolume: number
  radioMuted: boolean
  onClose: () => void
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function UniversalEchoesModal({
  radioTrackId,
  radioVolume,
  radioMuted,
  onClose,
}: UniversalEchoesModalProps) {
  const customTracks = useLiveQuery(
    () => db.customTracks.orderBy('createdAt').toArray(),
    [],
    [],
  )

  const allTracks = useMemo<RadioTrack[]>(
    () => [...BUILT_IN_TRACKS, ...customTracks],
    [customTracks],
  )

  const activeIndex = useMemo(() => {
    const idx = allTracks.findIndex((t) => t.id === radioTrackId)
    return idx >= 0 ? idx : 0
  }, [allTracks, radioTrackId])

  const activeTrack = allTracks[activeIndex] ?? BUILT_IN_TRACKS[0]
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [radioState, setRadioState] = useState(getRadioState)
  const [viewMode, setViewMode] = useState<'constellation' | 'catalog'>('constellation')
  const [genreFilter, setGenreFilter] = useState<AudioTrackGenre | 'Todos'>('Todos')
  const [mixerOpen, setMixerOpen] = useState(false)
  const [timerOpen, setTimerOpen] = useState(false)
  const [showAddUrl, setShowAddUrl] = useState(false)
  const [urlTitle, setUrlTitle] = useState('')
  const [urlInput, setUrlInput] = useState('')
  const [urlGenre, setUrlGenre] = useState<AudioTrackGenre>('Personalizado')
  const [urlError, setUrlError] = useState<string | null>(null)
  const [bars, setBars] = useState<number[]>(() => Array.from({ length: 12 }, () => 0.1))
  const [remainingMs, setRemainingMs] = useState<number | null>(null)

  useEffect(() => subscribeRadioState(setRadioState), [])
  useEffect(() => syncRadioVolume(radioVolume, radioMuted), [radioVolume, radioMuted])

  const activeAmbientCount = useMemo(
    () =>
      Object.values(radioState.ambientLayers).filter((v) => v > 0.01).length,
    [radioState.ambientLayers],
  )

  // Live audio visualizer driven by requestAnimationFrame while playing
  useEffect(() => {
    if (!radioState.isPlaying && activeAmbientCount === 0) {
      return
    }
    let rafId = 0
    const tick = () => {
      setBars(getRadioAnalyserLevels(12))
      rafId = window.requestAnimationFrame(tick)
    }
    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [radioState.isPlaying, activeAmbientCount])

  // Sleep timer countdown
  useEffect(() => {
    if (!radioState.sleepTimerEndsAt) {
      return
    }
    const endsAt = radioState.sleepTimerEndsAt
    const update = () => setRemainingMs(Math.max(0, endsAt - Date.now()))
    const id = window.setInterval(update, 1000)
    const initTimeout = window.setTimeout(update, 0)
    return () => {
      window.clearInterval(id)
      window.clearTimeout(initTimeout)
    }
  }, [radioState.sleepTimerEndsAt])

  const handleSelectAndPlay = async (track: RadioTrack) => {
    clearRadioError()
    await updateSettings({ radioTrackId: track.id })
    await playRadioTrack(track, radioVolume, radioMuted)
  }

  const handleTogglePlay = async () => {
    await toggleRadioPlay(activeTrack, radioVolume, radioMuted)
  }

  const handleStep = async (delta: -1 | 1) => {
    if (allTracks.length === 0) return
    const next = allTracks[(activeIndex + delta + allTracks.length) % allTracks.length]
    await updateSettings({ radioTrackId: next.id })
    if (radioState.isPlaying) {
      await playRadioTrack(next, radioVolume, radioMuted)
    }
  }

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    clearRadioError()
    const created = await addCustomFileTrack(file, file.name, 'Personalizado')
    await updateSettings({ radioTrackId: created.id })
    await playRadioTrack(created, radioVolume, radioMuted)
  }

  const handleAddUrl = async (event: FormEvent) => {
    event.preventDefault()
    setUrlError(null)
    try {
      const created = await addCustomUrlTrack(urlInput, urlTitle, urlGenre)
      setUrlTitle('')
      setUrlInput('')
      setShowAddUrl(false)
      await updateSettings({ radioTrackId: created.id })
      await playRadioTrack(created, radioVolume, radioMuted)
    } catch (err) {
      setUrlError(
        err instanceof Error
          ? err.message
          : 'URL inválida. Use um link direto https://.../audio.mp3.',
      )
    }
  }

  const handleDeleteCustom = async (trackId: string) => {
    if (radioTrackId === trackId && radioState.isPlaying) {
      stopRadio()
    }
    await deleteCustomTrack(trackId)
  }

  const filteredCatalog = useMemo(
    () =>
      genreFilter === 'Todos'
        ? allTracks
        : allTracks.filter((t) => t.genre === genreFilter),
    [allTracks, genreFilter],
  )

  const effectiveVolume = radioMuted ? 0 : radioVolume
  const { isPlaying, errorMsg, sleepTimerEndsAt } = radioState
  const visualBars = isPlaying || activeAmbientCount > 0 ? bars : bars.map(() => 0.1)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.62)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Ecos Universais — música ambiente"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="glass-card starfield-bg flex w-full max-w-[820px] flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          borderColor: 'var(--border-strong)',
          backgroundColor: 'color-mix(in srgb, var(--surface-canvas) 94%, transparent)',
        }}
      >
        {/* Cabeçalho */}
        <header
          className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-baseline gap-2.5">
            <h2
              className="text-xs font-semibold tracking-[0.2em] uppercase"
              style={{ color: 'var(--accent-primary)' }}
            >
              Ecos Universais
            </h2>
            <span
              className="hidden font-editorial text-xs italic sm:inline"
              style={{ color: 'var(--ink-muted)' }}
            >
              — {BUILT_IN_TRACKS.length} paisagens sonoras
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div
              className="flex rounded-lg border p-0.5 text-[10px]"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--surface-input)',
              }}
            >
              <button
                type="button"
                onClick={() => setViewMode('constellation')}
                className="flex items-center gap-1 rounded px-2 py-0.5 font-medium"
                style={{
                  backgroundColor:
                    viewMode === 'constellation' ? 'var(--accent-soft)' : 'transparent',
                  color:
                    viewMode === 'constellation'
                      ? 'var(--accent-primary)'
                      : 'var(--ink-muted)',
                }}
              >
                <Sparkles className="h-3 w-3" />
                Constelação
              </button>
              <button
                type="button"
                onClick={() => setViewMode('catalog')}
                className="flex items-center gap-1 rounded px-2 py-0.5 font-medium"
                style={{
                  backgroundColor:
                    viewMode === 'catalog' ? 'var(--accent-soft)' : 'transparent',
                  color:
                    viewMode === 'catalog'
                      ? 'var(--accent-primary)'
                      : 'var(--ink-muted)',
                }}
              >
                <Grid2x2 className="h-3 w-3" />
                Catálogo
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMixerOpen((p) => !p)}
              className="flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-medium"
              style={{
                borderColor:
                  mixerOpen || activeAmbientCount > 0
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                backgroundColor:
                  mixerOpen || activeAmbientCount > 0
                    ? 'var(--accent-soft)'
                    : 'transparent',
                color:
                  mixerOpen || activeAmbientCount > 0
                    ? 'var(--accent-primary)'
                    : 'var(--ink-secondary)',
              }}
            >
              <Sliders className="h-3 w-3" />
              Ambiente{activeAmbientCount > 0 ? ` · ${activeAmbientCount}` : ''}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={(e) => void handleFileUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-medium"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              <Upload className="h-3 w-3" />
              Áudio local
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAddUrl((p) => !p)
                setUrlError(null)
              }}
              className="flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-medium"
              style={{
                borderColor: showAddUrl ? 'var(--accent-primary)' : 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              <Link2 className="h-3 w-3" />
              URL
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Ecos Universais"
              className="rounded-md p-1 transition-opacity hover:opacity-80"
              style={{ color: 'var(--ink-muted)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Formulário de URL */}
        {showAddUrl ? (
          <form
            onSubmit={(e) => void handleAddUrl(e)}
            className="space-y-1.5 border-b px-5 py-2.5"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                required
                placeholder="Nome da estação"
                value={urlTitle}
                onChange={(e) => setUrlTitle(e.target.value)}
                className="min-w-[140px] flex-1 rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
              <input
                type="url"
                required
                placeholder="https://.../audio.mp3"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="min-w-[200px] flex-[1.5] rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
              <select
                value={urlGenre}
                onChange={(e) => setUrlGenre(e.target.value as AudioTrackGenre)}
                className="rounded-lg border px-2 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              >
                {CUSTOM_GENRES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--ink-on-accent)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Salvar
              </button>
            </div>
            {urlError ? (
              <p
                className="rounded-md border px-2.5 py-1 text-[10.5px] font-medium"
                style={{
                  color: 'var(--badge-danger)',
                  borderColor: 'color-mix(in srgb, var(--badge-danger) 40%, transparent)',
                  backgroundColor: 'color-mix(in srgb, var(--badge-danger) 12%, transparent)',
                }}
              >
                {urlError}
              </p>
            ) : null}
          </form>
        ) : null}

        {/* Mixer Independente de Camadas de Ambiente */}
        {mixerOpen ? (
          <div
            className="border-b px-5 py-3"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--surface-input) 86%, transparent)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="mb-2 flex items-center justify-between">
              <span
                className="text-[9.5px] font-semibold tracking-[0.16em] uppercase"
                style={{ color: 'var(--accent-primary)' }}
              >
                Camadas de Ambiente (combine com qualquer trilha)
              </span>
              {activeAmbientCount > 0 ? (
                <button
                  type="button"
                  onClick={() => resetAmbientLayers()}
                  className="text-[10px] underline"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Zerar camadas
                </button>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {AMBIENT_LAYER_META.map((layer) => {
                const value = radioState.ambientLayers[layer.id]
                return (
                  <label key={layer.id} className="space-y-1">
                    <span className="flex items-center justify-between text-[10px]">
                      <span style={{ color: value > 0 ? 'var(--ink-primary)' : 'var(--ink-muted)' }}>
                        {layer.label}
                      </span>
                      <span
                        className="font-mono-meta text-[9px]"
                        style={{ color: value > 0 ? 'var(--accent-primary)' : 'var(--ink-muted)' }}
                      >
                        {Math.round(value * 100)}%
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={value}
                      onChange={(e) =>
                        setAmbientLayerLevel(layer.id, Number(e.target.value))
                      }
                      className="studio-slider w-full"
                    />
                  </label>
                )
              })}
            </div>
          </div>
        ) : null}

        {/* Conteúdo Principal: Constelação (16 estrelas únicas) vs Catálogo */}
        {viewMode === 'constellation' ? (
          <div className="relative h-[360px] w-full overflow-hidden">
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              {CONSTELLATION_EDGES.map(([a, b]) => {
                const p1 = CONSTELLATION_STARS[a]
                const p2 = CONSTELLATION_STARS[b]
                if (!p1 || !p2) return null
                return (
                  <line
                    key={`${a}-${b}`}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="var(--accent-primary)"
                    strokeOpacity="0.18"
                    strokeWidth="0.22"
                  />
                )
              })}
            </svg>

            {CONSTELLATION_STARS.map((star) => {
              const target = allTracks.find((t) => t.id === star.trackId)
              const matchesActive = activeTrack.id === star.trackId
              const lit = matchesActive && isPlaying

              return (
                <div
                  key={star.trackId}
                  className="group absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${star.x}%`, top: `${star.y}%` }}
                >
                  <button
                    type="button"
                    onClick={() => target && void handleSelectAndPlay(target)}
                    title={target ? `${target.title} — ${target.subtitle}` : star.label}
                    className="flex flex-col items-center gap-1 focus:outline-none"
                  >
                    <span
                      className="rounded-full transition-all duration-300 group-hover:scale-125"
                      style={{
                        width: lit ? star.size + 4 : star.size,
                        height: lit ? star.size + 4 : star.size,
                        backgroundColor: lit
                          ? 'var(--accent-primary)'
                          : matchesActive
                            ? 'var(--ink-primary)'
                            : 'var(--ink-muted)',
                        boxShadow: lit
                          ? '0 0 18px 6px color-mix(in srgb, var(--accent-primary) 55%, transparent)'
                          : matchesActive
                            ? '0 0 10px 2px rgba(255,255,255,0.22)'
                            : 'none',
                      }}
                    />
                    <span
                      className="whitespace-nowrap text-[9px] font-semibold tracking-[0.12em] uppercase transition-colors"
                      style={{
                        color: lit
                          ? 'var(--accent-primary)'
                          : matchesActive
                            ? 'var(--ink-primary)'
                            : 'var(--ink-muted)',
                        textShadow: lit ? '0 0 10px var(--accent-primary)' : 'none',
                      }}
                    >
                      {star.label}
                    </span>
                  </button>
                </div>
              )
            })}

            {/* Faixa separada para faixas personalizadas (nunca sobrepõe as 16 estrelas) */}
            {customTracks.length > 0 ? (
              <div
                className="absolute right-3 bottom-3 left-3 flex flex-wrap items-center gap-1.5 rounded-xl border px-3 py-1.5 backdrop-blur-md"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'rgba(10, 18, 20, 0.72)',
                }}
              >
                <span
                  className="text-[8.5px] font-semibold tracking-[0.16em] uppercase"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  ★ Minhas Estrelas:
                </span>
                {customTracks.map((ct) => {
                  const active = activeTrack.id === ct.id
                  return (
                    <span key={ct.id} className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => void handleSelectAndPlay(ct)}
                        className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                        style={{
                          borderColor: active
                            ? 'var(--accent-primary)'
                            : 'var(--border-subtle)',
                          backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                          color: active ? 'var(--accent-primary)' : 'var(--ink-primary)',
                        }}
                      >
                        {ct.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCustom(ct.id)}
                        aria-label={`Remover ${ct.title}`}
                        className="p-0.5 opacity-60 hover:opacity-100"
                        style={{ color: 'var(--badge-danger)' }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  )
                })}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex h-[360px] flex-col gap-3 p-4">
            <div className="flex flex-wrap gap-1.5">
              {(['Todos', ...CUSTOM_GENRES] as const).map((g) => {
                const active = genreFilter === g
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGenreFilter(g)}
                    className="rounded-full border px-2.5 py-0.5 text-[10px] font-medium"
                    style={{
                      borderColor: active
                        ? 'var(--accent-primary)'
                        : 'var(--border-subtle)',
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      color: active ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                    }}
                  >
                    {g}
                  </button>
                )
              })}
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {filteredCatalog.map((track) => {
                const selected = track.id === activeTrack.id
                const playing = selected && isPlaying
                const isCustom = track.source !== 'procedural'
                return (
                  <div
                    key={track.id}
                    className="flex items-center justify-between gap-2 rounded-xl border p-2.5 transition-colors"
                    style={{
                      borderColor: playing
                        ? 'var(--accent-primary)'
                        : 'var(--border-subtle)',
                      backgroundColor: playing
                        ? 'var(--accent-soft)'
                        : 'var(--surface-input)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        playing
                          ? stopRadio()
                          : void handleSelectAndPlay(track)
                      }
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: playing
                            ? 'var(--accent-primary)'
                            : 'var(--surface-elevated)',
                          color: playing
                            ? 'var(--ink-on-accent)'
                            : 'var(--accent-primary)',
                        }}
                      >
                        {playing ? (
                          <Pause className="h-3 w-3 fill-current" />
                        ) : (
                          <Play className="h-3 w-3 translate-x-[0.5px] fill-current" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className="truncate text-xs font-semibold"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {track.title}
                        </p>
                        <p
                          className="truncate text-[10px]"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {track.subtitle}
                        </p>
                      </div>
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      <span
                        className="rounded-full border px-2 py-0.5 text-[9px] font-medium"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-secondary)',
                        }}
                      >
                        {track.genre}
                      </span>
                      {isCustom ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteCustom(track.id)}
                          aria-label={`Remover ${track.title}`}
                          className="p-1 opacity-60 hover:opacity-100"
                          style={{ color: 'var(--badge-danger)' }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Rodapé: Visualizador + Tocando Agora + Timer + Controles + Presença */}
        <footer
          className="relative flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'color-mix(in srgb, var(--surface-input) 78%, transparent)',
          }}
        >
          <div className="flex min-w-0 items-center gap-3">
            {/* Visualizador reativo de 12 barras */}
            <div
              className="flex h-7 items-end gap-[2px]"
              aria-hidden="true"
            >
              {visualBars.map((lvl, i) => (
                <span
                  key={i}
                  className="w-[3px] rounded-full transition-[height] duration-75"
                  style={{
                    height: `${Math.max(14, Math.round(lvl * 100))}%`,
                    backgroundColor:
                      isPlaying || activeAmbientCount > 0
                        ? 'var(--accent-primary)'
                        : 'var(--ink-muted)',
                    opacity: isPlaying || activeAmbientCount > 0 ? 0.85 : 0.35,
                  }}
                />
              ))}
            </div>

            <div className="min-w-0">
              <span
                className="block text-[9px] font-semibold tracking-[0.18em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                Tocando agora
              </span>
              <p
                className="font-editorial truncate text-sm italic"
                style={{
                  color:
                    isPlaying || activeAmbientCount > 0
                      ? 'var(--ink-primary)'
                      : 'var(--ink-muted)',
                }}
              >
                {isPlaying
                  ? `${activeTrack.title} · ${activeTrack.genre}`
                  : activeAmbientCount > 0
                    ? `Apenas ambiente (${activeAmbientCount} camada${activeAmbientCount > 1 ? 's' : ''})`
                    : `silêncio (${activeTrack.title} pronta)`}
              </p>
              {errorMsg ? (
                <span className="text-[10px]" style={{ color: 'var(--badge-danger)' }}>
                  {errorMsg}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Sleep / Session Timer */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setTimerOpen((p) => !p)}
                className="flex items-center gap-1 rounded-full border px-2 py-1 text-[10px]"
                style={{
                  borderColor: sleepTimerEndsAt
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                  color: sleepTimerEndsAt
                    ? 'var(--accent-primary)'
                    : 'var(--ink-secondary)',
                }}
                title="Temporizador de sono / sessão"
              >
                <Timer className="h-3 w-3" />
                <span className="font-mono-meta">
                  {sleepTimerEndsAt && remainingMs !== null
                    ? formatCountdown(remainingMs)
                    : 'Timer'}
                </span>
              </button>
              {timerOpen ? (
                <div
                  className="glass-card absolute right-0 bottom-full mb-2 flex gap-1 rounded-xl border p-1.5 shadow-2xl"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--surface-panel, #0d181a)',
                  }}
                >
                  {TIMER_OPTIONS.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        setRadioSleepTimer(opt.minutes)
                        if (opt.minutes === null) setRemainingMs(null)
                        setTimerOpen(false)
                      }}
                      className="rounded-lg px-2 py-1 text-[10px] font-medium hover:bg-white/10"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleStep(-1)}
                aria-label="Estrela anterior"
                className="flex h-7 w-7 items-center justify-center rounded-full border"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleTogglePlay()}
                aria-label={isPlaying ? 'Pausar música' : 'Tocar música'}
                className="flex h-8 w-8 items-center justify-center rounded-full transition-transform active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--ink-on-accent)',
                }}
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5 fill-current" />
                ) : (
                  <Play className="h-3.5 w-3.5 translate-x-[0.5px] fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void handleStep(1)}
                aria-label="Próxima estrela"
                className="flex h-7 w-7 items-center justify-center rounded-full border"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span
                className="hidden text-[9px] font-semibold tracking-[0.16em] uppercase md:inline"
                style={{ color: 'var(--ink-muted)' }}
              >
                Presença
              </span>
              <button
                type="button"
                onClick={() => void updateSettings({ radioMuted: !radioMuted })}
                aria-label={radioMuted ? 'Ativar som' : 'Silenciar'}
                style={{ color: 'var(--ink-secondary)' }}
              >
                {radioMuted || radioVolume === 0 ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={effectiveVolume}
                onChange={(e) =>
                  void updateSettings({
                    radioVolume: Number(e.target.value),
                    radioMuted: Number(e.target.value) === 0,
                  })
                }
                aria-label="Volume presença"
                className="studio-slider w-20"
              />
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
