const STORAGE_KEY = 'thebooks:lastLocalEditAt'

type MutationListener = (timestamp: number) => void

const listeners = new Set<MutationListener>()
let suppressDepth = 0
let lastNotifiedAt = readStoredTimestamp()

function readStoredTimestamp(): number {
  if (typeof window === 'undefined') return 0
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed = Number(raw ?? 0)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
  } catch {
    return 0
  }
}

function writeStoredTimestamp(ts: number): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, String(ts))
  } catch {
    // Ignora falhas de armazenamento (ex.: navegação privada restrita).
  }
}

function emit(ts: number): void {
  listeners.forEach((listener) => {
    try {
      listener(ts)
    } catch {
      // Ignora erro em listener externo.
    }
  })
}

export function getLastLocalEditAt(): number {
  return lastNotifiedAt
}

export function notifyLocalMutation(timestamp?: number): void {
  if (suppressDepth > 0) return
  const now = timestamp ?? Date.now()
  if (now - lastNotifiedAt < 250 && timestamp === undefined) {
    return
  }
  lastNotifiedAt = now
  writeStoredTimestamp(now)
  emit(now)
}

export function markLocalChangesSynced(timestamp?: number): void {
  const ts = timestamp ?? Date.now()
  lastNotifiedAt = ts
  writeStoredTimestamp(ts)
  emit(ts)
}

export function subscribeLocalMutation(listener: MutationListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export async function runWithoutMutationTracking<T>(
  fn: () => Promise<T>,
): Promise<T> {
  suppressDepth += 1
  try {
    return await fn()
  } finally {
    suppressDepth = Math.max(0, suppressDepth - 1)
  }
}
