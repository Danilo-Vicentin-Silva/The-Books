import type { PlotCardKind, PlotLegendItem } from '@/types/studio'

export const PLOT_KIND_META: Record<
  PlotCardKind,
  { label: string; color: string }
> = {
  cena: { label: 'Cena', color: '#5c8ab5' },
  virada: { label: 'Virada', color: '#d97736' },
  pista: { label: 'Pista', color: '#d4af37' },
  conflito: { label: 'Conflito', color: '#c44545' },
  climax: { label: 'Clímax', color: '#9c4cc4' },
  ficha: { label: 'Ficha', color: '#7da88b' },
  imagem: { label: 'Imagem', color: '#45a8a0' },
  texto: { label: 'Nota', color: '#a89f91' },
  grupo: { label: 'Grupo', color: '#6ee7b7' },
}

export const DEFAULT_LEGEND_ITEMS: PlotLegendItem[] = [
  { id: 'amor', label: 'Amor', color: '#e87979' },
  { id: 'inimizade', label: 'Inimizade', color: '#e69a53' },
  { id: 'lealdade', label: 'Lealdade', color: '#e0c65a' },
  { id: 'familia-sanguinea', label: 'Família Sanguínea', color: '#a3c962' },
  { id: 'familia-militar', label: 'Família Militar', color: '#6ee7b7' },
  { id: 'familia-magica', label: 'Família Mágica', color: '#b48bf2' },
  { id: 'rivalidade', label: 'Rivalidade', color: '#94a3b8' },
]
