import { useState } from 'react'
import {
  BookOpen,
  BookText,
  Box,
  ChevronLeft,
  ChevronRight,
  Compass,
  Feather,
  GitBranch,
  Library,
  Maximize2,
  Printer,
  Search,
} from 'lucide-react'
import type { BookWorkspaceTab } from '@/features/library/BookWorkspaceView'

interface StudioDockProps {
  hasActiveBook: boolean
  activeTab: BookWorkspaceTab
  onGoLibrary: () => void
  onSelectTab: (tab: BookWorkspaceTab) => void
  onOpenSearch: () => void
  onOpen3D: () => void
  onOpenFlipReader: () => void
  onToggleFocus: () => void
}

export function StudioDock({
  hasActiveBook,
  activeTab,
  onGoLibrary,
  onSelectTab,
  onOpenSearch,
  onOpen3D,
  onOpenFlipReader,
  onToggleFocus,
}: StudioDockProps) {
  const [collapsed, setCollapsed] = useState(false)

  // Na Biblioteca, a barra lateral e o topo já oferecem Estante e Buscar sem sobrepor os cards.
  if (!hasActiveBook) return null

  const dockBtnStyle = (active: boolean) => ({
    backgroundColor: active ? 'var(--accent-primary)' : 'transparent',
    color: active ? 'var(--ink-on-accent)' : 'var(--ink-secondary)',
  })

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        title="Mostrar barra de atalhos"
        aria-label="Mostrar barra de atalhos"
        className="studio-panel fixed right-4 bottom-4 z-40 flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[10px] font-semibold shadow-xl backdrop-blur-md"
        style={{
          backgroundColor: 'var(--surface-elevated)',
          borderColor: 'var(--border-strong)',
          color: 'var(--accent-primary)',
        }}
      >
        <ChevronLeft className="h-3.5 w-3.5" />
        Atalhos
      </button>
    )
  }

  return (
    <nav
      aria-label="Acesso rápido do estúdio"
      className="studio-panel fixed right-4 bottom-4 z-40 flex items-center gap-0.5 rounded-2xl border px-1.5 py-1 shadow-2xl backdrop-blur-md"
      style={{
        backgroundColor: 'var(--surface-elevated)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <button
        type="button"
        onClick={onGoLibrary}
        title="Biblioteca"
        aria-label="Ir para Biblioteca"
        className="rounded-xl p-1.5 transition-colors"
        style={dockBtnStyle(false)}
      >
        <Library className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={onOpenSearch}
        title="Buscar (Ctrl+K)"
        aria-label="Abrir busca global"
        className="rounded-xl p-1.5 transition-colors"
        style={{ color: 'var(--ink-secondary)' }}
      >
        <Search className="h-3.5 w-3.5" />
      </button>

      <span className="mx-0.5 h-3.5 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

      <button
        type="button"
        onClick={() => onSelectTab('manuscript')}
        title="Manuscrito"
        aria-label="Abrir Manuscrito"
        className="rounded-xl p-1.5 transition-colors"
        style={dockBtnStyle(activeTab === 'manuscript')}
      >
        <Feather className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTab('universe')}
        title="Universo"
        aria-label="Abrir Universo"
        className="rounded-xl p-1.5 transition-colors"
        style={dockBtnStyle(activeTab === 'universe')}
      >
        <BookOpen className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTab('plotboard')}
        title="Enredo"
        aria-label="Abrir Enredo"
        className="rounded-xl p-1.5 transition-colors"
        style={dockBtnStyle(activeTab === 'plotboard')}
      >
        <GitBranch className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTab('maps')}
        title="Mapas"
        aria-label="Abrir Mapas"
        className="rounded-xl p-1.5 transition-colors"
        style={dockBtnStyle(activeTab === 'maps')}
      >
        <Compass className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTab('typesetting')}
        title="Diagramação"
        aria-label="Abrir Diagramação"
        className="rounded-xl p-1.5 transition-colors"
        style={dockBtnStyle(activeTab === 'typesetting')}
      >
        <Printer className="h-3.5 w-3.5" />
      </button>

      <span className="mx-0.5 h-3.5 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

      <button
        type="button"
        onClick={onOpen3D}
        title="Visualizador 3D"
        aria-label="Ver livro em 3D"
        className="rounded-xl p-1.5 transition-colors"
        style={{ color: 'var(--accent-primary)' }}
      >
        <Box className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onOpenFlipReader}
        title="Folhear o livro"
        aria-label="Folhear o livro"
        className="rounded-xl p-1.5 transition-colors"
        style={{ color: 'var(--ink-secondary)' }}
      >
        <BookText className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onToggleFocus}
        title="Modo Foco"
        aria-label="Ativar Modo Foco"
        className="rounded-xl p-1.5 transition-colors"
        style={{ color: 'var(--ink-secondary)' }}
      >
        <Maximize2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setCollapsed(true)}
        title="Recolher barra"
        aria-label="Recolher barra de atalhos"
        className="rounded-xl p-1 transition-colors opacity-65 hover:opacity-100"
        style={{ color: 'var(--ink-muted)' }}
      >
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </nav>
  )
}
