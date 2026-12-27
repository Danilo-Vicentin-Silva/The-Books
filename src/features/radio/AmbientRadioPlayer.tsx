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
  Link2,
  ListMusic,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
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
import { BUILT_IN_TRACKS } from '@/features/radio/ambientTracks'
import {
  clearRadioError,
  getRadioState,
  playRadioTrack,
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

interface AmbientRadioPlayerProps {
  radioTrackId: string
  radioVolume: number
  radioMuted: boolean
  compact?: boolean
}

export function AmbientRadioPlayer({
  radioTrackId,
  radioVolume,
  radioMuted,
  compact = false,
}: AmbientRadioPlayerProps) {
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
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [addMode, setAddMode] = useState<'none' | 'url'>('none')
  const [genreFilter, setGenreFilter] = useState<AudioTrackGenre | 'Todos'>('Todos')
  const [urlInput, setUrlInput] = useState('')
  const [urlTitle, setUrlTitle] = useState('')
  const [urlGenre, setUrlGenre] = useState<AudioTrackGenre>('Personalizado')
  const [urlError, setUrlError] = useState<string | null>(null)

  useEffect(() => {
    return subscribeRadioState(setRadioState)
  }, [])

  useEffect(() => {
    syncRadioVolume(radioVolume, radioMuted)
  }, [radioVolume, radioMuted])

  const handleTogglePlay = async () => {
    await toggleRadioPlay(activeTrack, radioVolume, radioMuted)
  }

  const handleSelectTrack = async (track: RadioTrack) => {
    await updateSettings({ radioTrackId: track.id })
    if (radioState.isPlaying) {
      await playRadioTrack(track, radioVolume, radioMuted)
    } else {
      clearRadioError()
    }
  }

  const handleStep = async (delta: -1 | 1) => {
    if (allTracks.length === 0) return
    const nextIdx = (activeIndex + delta + allTracks.length) % allTracks.length
    const nextTrack = allTracks[nextIdx]
    await updateSettings({ radioTrackId: nextTrack.id })
    if (radioState.isPlaying) {
      await playRadioTrack(nextTrack, radioVolume, radioMuted)
    }
  }

  const handleVolumeChange = (value: number) => {
    void updateSettings({
      radioVolume: value,
      radioMuted: value === 0,
    })
  }

  const handleToggleMute = () => {
    void updateSettings({ radioMuted: !radioMuted })
  }

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    clearRadioError()
    const created = await addCustomFileTrack(file, file.name, 'Personalizado')
    await updateSettings({ radioTrackId: created.id })
    if (radioState.isPlaying) {
      await playRadioTrack(created, radioVolume, radioMuted)
    }
  }

  const handleAddUrl = async (event: FormEvent) => {
    event.preventDefault()
    clearRadioError()
    setUrlError(null)
    try {
      const created = await addCustomUrlTrack(urlInput, urlTitle, urlGenre)
      setUrlInput('')
      setUrlTitle('')
      setAddMode('none')
      await updateSettings({ radioTrackId: created.id })
    } catch (err) {
      setUrlError(
        err instanceof Error
          ? err.message
          : 'Informe uma URL direta https://.../audio.mp3.',
      )
    }
  }

  const handleDeleteCustom = async (trackId: string) => {
    if (radioTrackId === trackId && radioState.isPlaying) {
      stopRadio()
    }
    await deleteCustomTrack(trackId)
  }

  const availableGenres = useMemo(() => {
    const set = new Set<AudioTrackGenre>()
    allTracks.forEach((t) => set.add(t.genre))
    return ['Todos', ...Array.from(set)] as Array<AudioTrackGenre | 'Todos'>
  }, [allTracks])

  const filteredTracks = useMemo(
    () =>
      genreFilter === 'Todos'
        ? allTracks
        : allTracks.filter((t) => t.genre === genreFilter),
    [allTracks, genreFilter],
  )

  const effectiveVolume = radioMuted ? 0 : radioVolume
  const { isPlaying, errorMsg } = radioState

  const trackPopover = drawerOpen ? (
    <div
      className="absolute right-0 bottom-full left-0 z-40 mb-2 max-h-72 overflow-y-auto rounded-xl border p-2.5 shadow-2xl"
      style={{
        backgroundColor: 'var(--surface-elevated)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <div className="mb-2 flex items-center justify-between">
        <span
          className="text-[11px] font-semibold tracking-[0.1em] uppercase"
          style={{ color: 'var(--ink-secondary)' }}
        >
          Trilhas por gênero
        </span>
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false)
            setAddMode('none')
          }}
          aria-label="Fechar lista de trilhas"
          className="rounded p-1 hover:opacity-80"
          style={{ color: 'var(--ink-muted)' }}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mb-2 flex flex-wrap gap-1">
        {availableGenres.map((genre) => {
          const active = genreFilter === genre
          return (
            <button
              key={genre}
              type="button"
              onClick={() => setGenreFilter(genre)}
              className="rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                borderColor: active
                  ? 'var(--accent-primary)'
                  : 'var(--border-subtle)',
                color: active ? 'var(--ink-primary)' : 'var(--ink-muted)',
              }}
            >
              {genre}
            </button>
          )
        })}
      </div>

      <ul className="space-y-1">
        {filteredTracks.map((track) => {
          const selected = track.id === activeTrack.id
          const isCustom = track.source !== 'procedural'
          return (
            <li key={track.id} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handleSelectTrack(track)}
                className="flex min-w-0 flex-1 items-center justify-between rounded-md border px-2 py-1.5 text-left transition-colors"
                style={{
                  backgroundColor: selected ? 'var(--accent-soft)' : 'transparent',
                  borderColor: selected ? 'var(--accent-primary)' : 'transparent',
                }}
              >
                <span className="min-w-0">
                  <span
                    className="block truncate text-[11px] font-medium"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {track.title}
                  </span>
                  <span
                    className="block truncate text-[10px]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {track.genre}
                  </span>
                </span>
                {selected && isPlaying ? (
                  <span
                    className="ml-2 flex h-3 items-end gap-0.5"
                    aria-hidden="true"
                  >
                    <span
                      className="eq-bar-1 h-full w-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    />
                    <span
                      className="eq-bar-2 h-full w-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    />
                    <span
                      className="eq-bar-3 h-full w-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    />
                  </span>
                ) : null}
              </button>
              {isCustom ? (
                <button
                  type="button"
                  onClick={() => void handleDeleteCustom(track.id)}
                  aria-label={`Remover ${track.title}`}
                  className="rounded p-1.5 transition-opacity hover:opacity-100"
                  style={{ color: 'var(--badge-danger)', opacity: 0.78 }}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              ) : null}
            </li>
          )
        })}
      </ul>

      <div
        className="mt-2.5 flex gap-1.5 border-t pt-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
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
          className="flex flex-1 items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-[10px] font-medium transition-colors"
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
          onClick={() => setAddMode(addMode === 'url' ? 'none' : 'url')}
          className="flex flex-1 items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-[10px] font-medium transition-colors"
          style={{
            borderColor:
              addMode === 'url' ? 'var(--accent-primary)' : 'var(--border-subtle)',
            color: 'var(--ink-secondary)',
          }}
        >
          <Link2 className="h-3 w-3" />
          URL stream
        </button>
      </div>

      {addMode === 'url' ? (
        <form onSubmit={(e) => void handleAddUrl(e)} className="mt-2 space-y-1.5">
          <input
            type="text"
            required
            placeholder="Nome da estação"
            value={urlTitle}
            onChange={(e) => setUrlTitle(e.target.value)}
            className="w-full rounded border px-2 py-1 text-[11px] outline-none"
            style={{
              backgroundColor: 'var(--surface-input)',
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
            className="w-full rounded border px-2 py-1 text-[11px] outline-none"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          />
          <div className="flex gap-1.5">
            <select
              value={urlGenre}
              onChange={(e) => setUrlGenre(e.target.value as AudioTrackGenre)}
              className="flex-1 rounded border px-1.5 py-1 text-[10px] outline-none"
              style={{
                backgroundColor: 'var(--surface-input)',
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
              className="flex items-center gap-1 rounded px-2.5 py-1 text-[10px] font-semibold"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--ink-on-accent)',
              }}
            >
              <Plus className="h-3 w-3" />
              Salvar
            </button>
          </div>
          {urlError ? (
            <p className="text-[10px]" style={{ color: 'var(--badge-danger)' }}>
              {urlError}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  ) : null

  if (compact) {
    return (
      <section
        aria-label="Rádio Ambiente"
        className="relative flex w-80 items-center gap-2.5 rounded-full border px-3 py-2 shadow-xl backdrop-blur-md"
        style={{
          backgroundColor: 'var(--surface-elevated)',
          borderColor: isPlaying ? 'var(--border-strong)' : 'var(--border-subtle)',
        }}
      >
        {trackPopover}
        <button
          type="button"
          onClick={() => void handleTogglePlay()}
          aria-label={isPlaying ? 'Pausar rádio ambiente' : 'Tocar rádio ambiente'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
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

        <div className="min-w-0 flex-1">
          <p
            className="truncate text-[11px] font-semibold"
            style={{ color: 'var(--ink-primary)' }}
          >
            {activeTrack.title}
          </p>
          <div className="mt-0.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={radioMuted ? 'Ativar som' : 'Silenciar rádio'}
              style={{ color: 'var(--ink-muted)' }}
            >
              {radioMuted || radioVolume === 0 ? (
                <VolumeX className="h-3 w-3" />
              ) : (
                <Volume2 className="h-3 w-3" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={effectiveVolume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              aria-label="Volume do rádio ambiente"
              className="studio-slider w-full min-w-0"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen((prev) => !prev)}
          aria-label="Selecionar trilha ambiente"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border"
          style={{
            borderColor: drawerOpen ? 'var(--accent-primary)' : 'var(--border-subtle)',
            color: drawerOpen ? 'var(--accent-primary)' : 'var(--ink-secondary)',
          }}
        >
          <ListMusic className="h-3.5 w-3.5" />
        </button>
      </section>
    )
  }

  return (
    <section
      aria-label="Rádio Ambiente"
      className="relative rounded-xl border p-3"
      style={{
        backgroundColor: 'var(--surface-elevated)',
        borderColor: isPlaying ? 'var(--border-strong)' : 'var(--border-subtle)',
      }}
    >
      {trackPopover}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className="text-[10px] font-semibold tracking-[0.14em] uppercase"
              style={{ color: 'var(--accent-primary)' }}
            >
              Rádio Ambiente
            </span>
            <span
              className="rounded px-1.5 py-0.5 text-[9px] font-medium"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--ink-secondary)',
              }}
            >
              {activeTrack.genre}
            </span>
          </div>
          <p
            className="mt-1 truncate text-xs font-semibold"
            style={{ color: 'var(--ink-primary)' }}
            title={activeTrack.title}
          >
            {activeTrack.title}
          </p>
          <p
            className="truncate text-[10px]"
            style={{ color: 'var(--ink-muted)' }}
          >
            {isPlaying ? 'Reproduzindo atmosfera local' : activeTrack.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen((prev) => !prev)}
          aria-expanded={drawerOpen}
          aria-label="Selecionar trilha ambiente"
          title="Escolher trilha por gênero ou adicionar áudio"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors"
          style={{
            backgroundColor: drawerOpen ? 'var(--accent-soft)' : 'transparent',
            borderColor: drawerOpen
              ? 'var(--accent-primary)'
              : 'var(--border-subtle)',
            color: drawerOpen ? 'var(--accent-primary)' : 'var(--ink-secondary)',
          }}
        >
          <ListMusic className="h-3.5 w-3.5" />
        </button>
      </div>

      {errorMsg ? (
        <p
          role="alert"
          className="mt-2 rounded px-2 py-1 text-[10px]"
          style={{
            backgroundColor: 'rgba(217, 93, 93, 0.14)',
            color: 'var(--badge-danger)',
          }}
        >
          {errorMsg}
        </p>
      ) : null}

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void handleStep(-1)}
            aria-label="Trilha anterior"
            className="flex h-7 w-7 items-center justify-center rounded-full border transition-colors"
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
            aria-label={isPlaying ? 'Pausar rádio ambiente' : 'Tocar rádio ambiente'}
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
            aria-label="Próxima trilha"
            className="flex h-7 w-7 items-center justify-center rounded-full border transition-colors"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-1 items-center gap-1.5 pl-1">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={radioMuted ? 'Ativar som' : 'Silenciar rádio'}
            className="shrink-0 p-0.5"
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
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
            aria-label="Volume do rádio ambiente"
            className="studio-slider w-full min-w-0"
          />
          <span
            className="font-mono-meta w-7 shrink-0 text-right text-[10px]"
            style={{ color: 'var(--ink-muted)' }}
          >
            {Math.round(effectiveVolume * 100)}
          </span>
        </div>
      </div>
    </section>
  )
}
