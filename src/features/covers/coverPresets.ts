import type { CoverConfig, CoverStyle } from '@/types/studio'

export interface CoverPreset {
  id: string
  label: string
  config: CoverConfig
}

export const COVER_STYLES: ReadonlyArray<{ id: CoverStyle; label: string }> = [
  { id: 'dark-grimoire', label: 'Grimório Sombrio' },
  { id: 'ornate-classic', label: 'Clássico Ornamentado' },
  { id: 'modern-editorial', label: 'Editorial Moderno' },
  { id: 'minimal-foil', label: 'Minimalista Dourado' },
  { id: 'cyber-grid', label: 'Grade Cyberpunk' },
]

export const COVER_PRESETS: readonly CoverPreset[] = [
  {
    id: 'brasa-ouro',
    label: 'Brasa & Ouro',
    config: {
      style: 'dark-grimoire',
      backgroundColor: '#231312',
      secondaryColor: '#4c1d1b',
      accentColor: '#d99a4e',
      textColor: '#f6ebd4',
      ornament: 'crest',
    },
  },
  {
    id: 'noite-neon',
    label: 'Noite Neon',
    config: {
      style: 'cyber-grid',
      backgroundColor: '#0c1324',
      secondaryColor: '#1b2244',
      accentColor: '#2ee6ff',
      textColor: '#eef8ff',
      ornament: 'diamond',
    },
  },
  {
    id: 'cedro-musgo',
    label: 'Cedro & Musgo',
    config: {
      style: 'minimal-foil',
      backgroundColor: '#16251f',
      secondaryColor: '#284237',
      accentColor: '#d9a468',
      textColor: '#f2f1e8',
      ornament: 'star',
    },
  },
  {
    id: 'veludo-vinho',
    label: 'Veludo Vinho',
    config: {
      style: 'ornate-classic',
      backgroundColor: '#361926',
      secondaryColor: '#632940',
      accentColor: '#e8b9a0',
      textColor: '#fcf1eb',
      ornament: 'star',
    },
  },
  {
    id: 'papel-editorial',
    label: 'Papel Editorial',
    config: {
      style: 'modern-editorial',
      backgroundColor: '#eee6d6',
      secondaryColor: '#d7c8ad',
      accentColor: '#8c4a2f',
      textColor: '#231b15',
      ornament: 'wave',
    },
  },
  {
    id: 'vanta-ouro',
    label: 'Obsidiana & Ouro',
    config: {
      style: 'minimal-foil',
      backgroundColor: '#0e0e11',
      secondaryColor: '#222126',
      accentColor: '#e1be5a',
      textColor: '#f7f2e5',
      ornament: 'diamond',
    },
  },
]

export function getDefaultCover(): CoverConfig {
  return { ...COVER_PRESETS[0].config }
}
