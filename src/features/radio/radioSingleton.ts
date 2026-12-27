import { AmbientAudioEngine } from '@/features/radio/ambientAudioEngine'
import type { AmbientLayerId, AmbientLayerLevels, RadioTrack } from '@/types/studio'

const DEFAULT_AMBIENT_LEVELS: AmbientLayerLevels = {
  rain: 0,
  fireplace: 0,
  wind: 0,
  thunder: 0,
  vinyl: 0,
}

export interface RadioSharedState {
  isPlaying: boolean
  activeTrackId: string | null
  activeTrackTitle: string | null
  errorMsg: string | null
  ambientLayers: AmbientLayerLevels
  sleepTimerEndsAt: number | null
}

const engine = new AmbientAudioEngine()
let sleepTimeout: number | null = null

let state: RadioSharedState = {
  isPlaying: false,
  activeTrackId: null,
  activeTrackTitle: null,
  errorMsg: null,
  ambientLayers: { ...DEFAULT_AMBIENT_LEVELS },
  sleepTimerEndsAt: null,
}

const listeners = new Set<(next: RadioSharedState) => void>()

function emit(): void {
  const snapshot: RadioSharedState = {
    ...state,
    ambientLayers: { ...state.ambientLayers },
  }
  listeners.forEach((listener) => listener(snapshot))
}

export function getRadioState(): RadioSharedState {
  return {
    ...state,
    ambientLayers: { ...state.ambientLayers },
  }
}

export function subscribeRadioState(
  listener: (next: RadioSharedState) => void,
): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function syncRadioVolume(volume: number, muted: boolean): void {
  engine.setVolume(volume, muted)
}

export function clearRadioError(): void {
  if (!state.errorMsg) return
  state = { ...state, errorMsg: null }
  emit()
}

export function stopRadio(): void {
  engine.stop()
  state = {
    ...state,
    isPlaying: false,
    errorMsg: null,
  }
  emit()
}

export async function playRadioTrack(
  track: RadioTrack,
  volume: number,
  muted: boolean,
): Promise<void> {
  state = {
    ...state,
    errorMsg: null,
    activeTrackId: track.id,
    activeTrackTitle: track.title,
  }
  emit()
  try {
    await engine.play(track, volume, muted)
    state = {
      ...state,
      isPlaying: true,
      activeTrackId: track.id,
      activeTrackTitle: track.title,
      errorMsg: null,
    }
    emit()
  } catch (err) {
    state = {
      ...state,
      isPlaying: false,
      errorMsg:
        err instanceof Error
          ? err.message
          : 'Não foi possível reproduzir esta faixa.',
    }
    emit()
  }
}

export async function toggleRadioPlay(
  track: RadioTrack,
  volume: number,
  muted: boolean,
): Promise<void> {
  if (state.isPlaying) {
    stopRadio()
    return
  }
  await playRadioTrack(track, volume, muted)
}

export function setAmbientLayerLevel(layer: AmbientLayerId, level: number): void {
  const safe = Math.max(0, Math.min(1, level))
  state = {
    ...state,
    ambientLayers: {
      ...state.ambientLayers,
      [layer]: safe,
    },
  }
  emit()
  void engine.setAmbientLayer(layer, safe)
}

export function resetAmbientLayers(): void {
  const keys: AmbientLayerId[] = ['rain', 'fireplace', 'wind', 'thunder', 'vinyl']
  keys.forEach((k) => {
    void engine.setAmbientLayer(k, 0)
  })
  state = {
    ...state,
    ambientLayers: { ...DEFAULT_AMBIENT_LEVELS },
  }
  emit()
}

export function setRadioSleepTimer(minutes: number | null): void {
  if (sleepTimeout !== null) {
    window.clearTimeout(sleepTimeout)
    sleepTimeout = null
  }
  if (!minutes || minutes <= 0) {
    state = { ...state, sleepTimerEndsAt: null }
    emit()
    return
  }
  const endsAt = Date.now() + minutes * 60 * 1000
  state = { ...state, sleepTimerEndsAt: endsAt }
  emit()
  sleepTimeout = window.setTimeout(() => {
    sleepTimeout = null
    stopRadio()
    resetAmbientLayers()
    state = { ...state, sleepTimerEndsAt: null }
    emit()
  }, minutes * 60 * 1000)
}

export function getRadioAnalyserLevels(barCount = 12): number[] {
  return engine.getFrequencyLevels(barCount)
}
