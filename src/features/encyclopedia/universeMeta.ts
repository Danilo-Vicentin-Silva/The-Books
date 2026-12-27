import {
  BookMarked,
  CalendarDays,
  KeyRound,
  Languages,
  MapPin,
  Package,
  ScrollText,
  User,
  Users,
} from 'lucide-react'
import type { CharacterVitalStatus, UniverseCategory } from '@/types/studio'

export const UNIVERSE_CATEGORIES: ReadonlyArray<{
  id: UniverseCategory
  label: string
  singular: string
  description: string
  icon: typeof User
}> = [
  {
    id: 'personagem',
    label: 'Personagens',
    singular: 'Personagem',
    description: 'Protagonistas, antagonistas, aliados e figuras secundárias.',
    icon: User,
  },
  {
    id: 'local',
    label: 'Locais',
    singular: 'Local',
    description: 'Cidades, reinos, tavernas, ruínas e cenários do mundo.',
    icon: MapPin,
  },
  {
    id: 'grupo',
    label: 'Grupos',
    singular: 'Grupo',
    description: 'Facções, ordens, casas nobres, guildas e organizações.',
    icon: Users,
  },
  {
    id: 'objeto',
    label: 'Objetos',
    singular: 'Objeto',
    description: 'Artefatos, relíquias, armas, documentos e itens-chave.',
    icon: Package,
  },
  {
    id: 'lore',
    label: 'Lore',
    singular: 'Lore',
    description: 'Mitos, lendas, história antiga, sistemas de magia e regras.',
    icon: ScrollText,
  },
  {
    id: 'calendario',
    label: 'Calendário',
    singular: 'Evento',
    description: 'Eras, festividades, estações e datas marcantes do mundo.',
    icon: CalendarDays,
  },
  {
    id: 'idioma',
    label: 'Idiomas',
    singular: 'Idioma',
    description: 'Línguas, dialetos, escritas, saudações e pronúncias.',
    icon: Languages,
  },
  {
    id: 'glossario',
    label: 'Glossário',
    singular: 'Termo',
    description: 'Termos inventados, títulos, moedas e jargões da obra.',
    icon: BookMarked,
  },
  {
    id: 'segredo',
    label: 'Segredos',
    singular: 'Segredo',
    description: 'Mistérios ocultos, reviravoltas planejadas e verdades da trama.',
    icon: KeyRound,
  },
]

export const VITAL_STATUS_META: Record<
  CharacterVitalStatus,
  { label: string; colorVar: string }
> = {
  vivo: { label: 'Vivo(a)', colorVar: 'var(--badge-success)' },
  morto: { label: 'Morto(a)', colorVar: 'var(--badge-danger)' },
  desaparecido: { label: 'Desaparecido(a)', colorVar: 'var(--badge-warning)' },
  desconhecido: { label: 'Desconhecido(a)', colorVar: 'var(--ink-muted)' },
}

export function getCategoryMeta(category: UniverseCategory) {
  return (
    UNIVERSE_CATEGORIES.find((c) => c.id === category) ?? UNIVERSE_CATEGORIES[0]
  )
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function compressPortraitImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const img = new window.Image()
      img.onload = () => {
        const maxSize = 480
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.width * scale))
        canvas.height = Math.max(1, Math.round(img.height * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(result)
          return
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.84))
      }
      img.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
      img.src = result
    }
    reader.onerror = () => reject(new Error('Falha ao carregar o arquivo.'))
    reader.readAsDataURL(file)
  })
}
