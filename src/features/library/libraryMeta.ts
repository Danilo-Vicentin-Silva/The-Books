import type { BookGenre, BookStatus } from '@/types/studio'

export const BOOK_GENRES: readonly BookGenre[] = [
  'Fantasia',
  'Ficção Científica',
  'Romance',
  'Mistério',
  'Terror',
  'Drama',
  'Aventura',
  'Não-Ficção',
]

export const BOOK_STATUS_META: Record<
  BookStatus,
  { label: string; colorVar: string }
> = {
  rascunho: { label: 'Rascunho', colorVar: 'var(--ink-muted)' },
  'em-andamento': { label: 'Em escrita', colorVar: 'var(--badge-info)' },
  revisao: { label: 'Revisão', colorVar: 'var(--badge-warning)' },
  concluido: { label: 'Concluído', colorVar: 'var(--badge-success)' },
}

export function getBookProgressPercent(
  currentWords: number,
  targetWords: number,
): number {
  if (targetWords <= 0) return 0
  return Math.min(100, Math.round((currentWords / targetWords) * 100))
}

export function formatRelativeDate(timestamp: number | null): string {
  if (!timestamp) return 'Nunca aberto'
  const diffMs = Date.now() - timestamp
  const minutes = Math.floor(diffMs / 60000)
  if (minutes < 1) return 'Agora mesmo'
  if (minutes < 60) return `há ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `há ${hours} h`
  const days = Math.floor(hours / 24)
  if (days < 30) return `há ${days} d`
  return new Date(timestamp).toLocaleDateString('pt-BR')
}

export function formatFullDateTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatWritingDuration(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes} min`
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
}
