import { useEffect, useState, type ReactNode } from 'react'
import {
  Archive,
  BarChart3,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  CloudUpload,
  Compass,
  Feather,
  FileCode2,
  GitBranch,
  LayoutDashboard,
  LayoutGrid,
  Library,
  Maximize2,
  Menu,
  Minimize2,
  Music,
  Pause,
  Printer,
  Search,
  Settings,
  Terminal,
  Trash2,
  X,
} from 'lucide-react'
import { updateSettings } from '@/db/repositories'
import { getBookProgressPercent } from '@/features/library/libraryMeta'
import { AmbientRadioPlayer } from '@/features/radio/AmbientRadioPlayer'
import {
  getRadioState,
  stopRadio,
  subscribeRadioState,
} from '@/features/radio/radioSingleton'
import type { AppSettings, Book, StudioSection } from '@/types/studio'

interface StudioLayoutProps {
  settings: AppSettings
  activeBook: Book | null
  activeSection: StudioSection
  focusMode: boolean
  driveConnected?: boolean
  driveSyncing?: boolean
  driveAccountEmail?: string | null
  hasDriveClientId?: boolean
  hasPendingDriveChanges?: boolean
  onDriveQuickAction?: () => void
  onExitFocusMode: () => void
  onSelectSection: (section: StudioSection) => void
  onOpenMusic: () => void
  onOpenSearch: () => void
  onOpenHistory: () => void
  onOpenSettings: () => void
  onBackupArca: () => void
  children: ReactNode
}

const PRIMARY_NAV: ReadonlyArray<{
  id: StudioSection | 'music'
  label: string
  icon: typeof Library
}> = [
  { id: 'library', label: 'Biblioteca', icon: Library },
  { id: 'manuscript', label: 'Manuscrito', icon: Feather },
  { id: 'universe', label: 'Universo', icon: BookOpen },
  { id: 'outline', label: 'Roteiro', icon: LayoutGrid },
  { id: 'plotboard', label: 'Enredo', icon: GitBranch },
  { id: 'novels', label: 'Novels', icon: FileCode2 },
  { id: 'typesetting', label: 'Diagramação', icon: Printer },
  { id: 'music', label: 'Música', icon: Music },
  { id: 'progress', label: 'Progresso', icon: BarChart3 },
  { id: 'agenda', label: 'Agenda', icon: Calendar },
  { id: 'maps', label: 'Mapas', icon: Compass },
]

export function StudioLayout({
  settings,
  activeBook,
  activeSection,
  focusMode,
  driveConnected = false,
  driveSyncing = false,
  driveAccountEmail = null,
  hasDriveClientId = false,
  hasPendingDriveChanges = false,
  onDriveQuickAction,
  onExitFocusMode,
  onSelectSection,
  onOpenMusic,
  onOpenSearch,
  onOpenHistory,
  onOpenSettings,
  onBackupArca,
  children,
}: StudioLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [radioState, setRadioState] = useState(getRadioState)
  const [sessionSeconds, setSessionSeconds] = useState(0)
  const [sessionActive, setSessionActive] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => subscribeRadioState(setRadioState), [])

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  useEffect(() => {
    if (!sessionActive) return
    const timer = window.setInterval(() => {
      setSessionSeconds((s) => s + 1)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [sessionActive])

  const collapsed = Boolean(settings.sidebarCollapsed)

  const toggleCollapse = () => {
    void updateSettings({ sidebarCollapsed: !collapsed })
  }

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {})
    } else {
      void document.exitFullscreen?.().catch(() => {})
    }
  }

  const progressPct = activeBook
    ? getBookProgressPercent(activeBook.currentWords, activeBook.targetWords)
    : 0

  const sessionMins = Math.floor(sessionSeconds / 60)
  const sessionSecs = String(sessionSeconds % 60).padStart(2, '0')

  if (focusMode && activeBook) {
    return (
      <div className="studio-canvas relative min-h-screen w-full overflow-x-hidden">
        <button
          type="button"
          onClick={onExitFocusMode}
          aria-label="Sair do Modo Foco"
          className="glass-card fixed top-4 right-4 z-50 flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold shadow-lg"
          style={{
            borderColor: 'var(--border-strong)',
            color: 'var(--ink-primary)',
          }}
        >
          <Minimize2 className="h-3.5 w-3.5" />
          Sair do Modo Foco
        </button>

        <main className="mx-auto min-h-screen w-full px-5 pt-16 pb-28 sm:px-8">
          {children}
        </main>

        <div className="fixed bottom-4 left-1/2 z-50 w-[min(320px,calc(100vw-2rem))] -translate-x-1/2">
          <AmbientRadioPlayer
            compact
            radioTrackId={settings.radioTrackId}
            radioVolume={settings.radioVolume}
            radioMuted={settings.radioMuted}
          />
        </div>
      </div>
    )
  }

  const renderSidebarInner = (isMobile: boolean) => {
    const narrow = !isMobile && collapsed
    return (
      <div className="flex h-full flex-col justify-between gap-2 py-2.5">
        {/* Topo: Recolher */}
        <div className="space-y-1.5 px-2">
          <div className={`flex ${narrow ? 'justify-center' : 'justify-end'}`}>
            <button
              type="button"
              onClick={() => (isMobile ? setMobileMenuOpen(false) : toggleCollapse())}
              aria-label={narrow ? 'Expandir barra lateral' : 'Recolher barra lateral'}
              title={narrow ? 'Expandir menu' : 'Recolher menu'}
              className="flex h-6 w-6 items-center justify-center rounded-md border transition-colors hover:opacity-100"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-muted)',
              }}
            >
              {isMobile ? (
                <X className="h-3.5 w-3.5" />
              ) : narrow ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <ChevronLeft className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {/* Bloco 1: 11 módulos */}
          <nav aria-label="Módulos do estúdio" className="space-y-0.5">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon
              const isMusic = item.id === 'music'
              const isActive = !isMusic && activeSection === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => {
                    if (isMusic) {
                      onOpenMusic()
                    } else {
                      onSelectSection(item.id as StudioSection)
                    }
                    if (isMobile) setMobileMenuOpen(false)
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center ${
                    narrow ? 'justify-center px-0' : 'gap-2.5 px-2.5'
                  } rounded-lg border py-1.5 text-[11.5px] transition-colors`}
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                    borderColor: isActive ? 'var(--border-strong)' : 'transparent',
                    color: isActive ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                    fontWeight: isActive ? 600 : 500,
                  }}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isMusic && radioState.isPlaying ? 'animate-pulse' : ''
                    }`}
                    style={{
                      color:
                        isMusic && radioState.isPlaying
                          ? 'var(--accent-primary)'
                          : undefined,
                    }}
                  />
                  {!narrow ? <span className="truncate">{item.label}</span> : null}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Bloco 2: 5 Pílulas de status ao vivo */}
        <div
          className={`border-t px-2 pt-2.5 ${narrow ? 'flex flex-col items-center gap-1.5' : 'space-y-1'}`}
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {!narrow ? (
            <>
              <div
                className="flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9.5px]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: activeBook
                      ? 'var(--accent-primary)'
                      : 'var(--ink-muted)',
                  }}
                />
                <span className="truncate">{activeBook ? 'Projeto' : 'Estante'}</span>
              </div>
              <div
                className="flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9.5px]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: 'var(--badge-success)' }}
                />
                <span>Salvo</span>
              </div>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="flex w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9.5px] transition-colors hover:opacity-90"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: isFullscreen
                      ? 'var(--accent-primary)'
                      : 'var(--ink-muted)',
                  }}
                />
                <span>Tela cheia</span>
              </button>
              <button
                type="button"
                onClick={onBackupArca}
                className="flex w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9.5px] transition-colors hover:opacity-90"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <Archive className="h-2.5 w-2.5" style={{ color: 'var(--accent-primary)' }} />
                <span>Arca</span>
              </button>
              <div
                className="flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9.5px]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                />
                <span className="font-mono-meta">{progressPct}% meta</span>
              </div>
            </>
          ) : (
            <span
              className="h-2 w-2 rounded-full"
              title={`Salvo · ${progressPct}% meta`}
              style={{ backgroundColor: 'var(--badge-success)' }}
            />
          )}
        </div>

        {/* Bloco 3: 5 utilitários no rodapé */}
        <div
          className="space-y-0.5 border-t px-2 pt-2"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            title="Painel"
            onClick={() => {
              onSelectSection('library')
              if (isMobile) setMobileMenuOpen(false)
            }}
            className={`flex w-full items-center ${
              narrow ? 'justify-center px-0' : 'gap-2.5 px-2.5'
            } rounded-lg py-1.5 text-[11px] transition-colors hover:opacity-90`}
            style={{ color: 'var(--ink-muted)' }}
          >
            <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
            {!narrow ? <span>Painel</span> : null}
          </button>

          <button
            type="button"
            title="Comando (Ctrl+K)"
            onClick={() => {
              onOpenSearch()
              if (isMobile) setMobileMenuOpen(false)
            }}
            className={`flex w-full items-center ${
              narrow ? 'justify-center px-0' : 'gap-2.5 px-2.5'
            } rounded-lg py-1.5 text-[11px] transition-colors hover:opacity-90`}
            style={{ color: 'var(--ink-muted)' }}
          >
            <Terminal className="h-3.5 w-3.5 shrink-0" />
            {!narrow ? <span>Comando</span> : null}
          </button>

          <button
            type="button"
            title="Cronômetro de sessão"
            onClick={() => setSessionActive((prev) => !prev)}
            className={`flex w-full items-center ${
              narrow ? 'justify-center px-0' : 'gap-2.5 px-2.5'
            } rounded-lg py-1.5 text-[11px] transition-colors`}
            style={{
              color: sessionActive ? 'var(--accent-primary)' : 'var(--ink-muted)',
            }}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" />
            {!narrow ? (
              <span className="font-mono-meta text-[10.5px]">
                {sessionActive ? `${sessionMins}:${sessionSecs}` : 'Sessão'}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            title="Histórico e Lixeira"
            onClick={() => {
              onOpenHistory()
              if (isMobile) setMobileMenuOpen(false)
            }}
            className={`flex w-full items-center ${
              narrow ? 'justify-center px-0' : 'gap-2.5 px-2.5'
            } rounded-lg py-1.5 text-[11px] transition-colors hover:opacity-90`}
            style={{ color: 'var(--ink-muted)' }}
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" />
            {!narrow ? <span>Lixeira</span> : null}
          </button>

          <button
            type="button"
            title="Configurações e A Arca"
            onClick={() => {
              onOpenSettings()
              if (isMobile) setMobileMenuOpen(false)
            }}
            className={`flex w-full items-center ${
              narrow ? 'justify-center px-0' : 'gap-2.5 px-2.5'
            } rounded-lg py-1.5 text-[11px] transition-colors hover:opacity-90`}
            style={{ color: 'var(--ink-muted)' }}
          >
            <Settings className="h-3.5 w-3.5 shrink-0" />
            {!narrow ? <span>Configurações</span> : null}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="studio-canvas flex min-h-screen w-full flex-col">
      {/* Barra de título superior fina (32px) */}
      <header
        className="studio-sidebar sticky top-0 z-40 flex h-8 shrink-0 items-center justify-between border-b px-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Abrir menu"
            className="rounded p-1 lg:hidden"
            style={{ color: 'var(--ink-secondary)' }}
          >
            <Menu className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('library')}
            className="flex items-center gap-1.5 text-left"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              style={{ color: 'var(--accent-primary)' }}
            >
              <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" />
              <path d="M12 7v10M8 10h8" />
            </svg>
            <span
              className="text-[11px] font-semibold tracking-[0.22em] uppercase"
              style={{ color: 'var(--ink-primary)' }}
            >
              TheBooks
            </span>
          </button>

          <span
            className="h-3.5 w-px"
            style={{ backgroundColor: 'var(--border-subtle)' }}
          />

          {activeBook ? (
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="truncate text-[11px] font-medium"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {activeBook.title}
              </span>
              <span
                className="hidden items-center gap-1 rounded-full border px-1.5 py-px text-[8.5px] font-semibold tracking-wider uppercase sm:inline-flex"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-primary)',
                }}
              >
                <span
                  className="h-1 w-1 rounded-full"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                />
                Ativo
              </span>
              <span
                className="hidden text-[10px] sm:inline"
                style={{ color: 'var(--badge-success)' }}
              >
                ✓ salvo
              </span>
            </div>
          ) : (
            <span
              className="truncate text-[10.5px]"
              style={{ color: 'var(--ink-muted)' }}
            >
              Ateliê Offline-First
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {driveConnected || (hasDriveClientId && hasPendingDriveChanges) ? (
            <button
              type="button"
              onClick={() =>
                onDriveQuickAction ? onDriveQuickAction() : onOpenSettings()
              }
              title={
                driveSyncing
                  ? 'Sincronizando com o Google Drive...'
                  : driveConnected && hasPendingDriveChanges
                    ? `Alterações locais pendentes${driveAccountEmail ? ` (${driveAccountEmail})` : ''} — clique para enviar ao Google Drive agora`
                    : driveConnected
                      ? `Google Drive sincronizado${driveAccountEmail ? ` (${driveAccountEmail})` : ''} — abrir A Arca`
                      : 'Alterações locais não enviadas ao Google Drive — clique para conectar e sincronizar'
              }
              aria-label="Sincronização Google Drive"
              className="flex h-6 items-center gap-1 rounded-full border px-2 text-[9.5px] font-medium transition-colors hover:opacity-100"
              style={{
                borderColor: driveSyncing
                  ? 'var(--border-strong)'
                  : hasPendingDriveChanges
                    ? 'color-mix(in srgb, var(--badge-warning) 50%, transparent)'
                    : 'color-mix(in srgb, var(--badge-success) 40%, transparent)',
                backgroundColor: driveSyncing
                  ? 'var(--accent-soft)'
                  : hasPendingDriveChanges
                    ? 'color-mix(in srgb, var(--badge-warning) 12%, transparent)'
                    : 'color-mix(in srgb, var(--badge-success) 10%, transparent)',
                color: driveSyncing
                  ? 'var(--accent-primary)'
                  : hasPendingDriveChanges
                    ? 'var(--badge-warning)'
                    : 'var(--badge-success)',
              }}
            >
              {driveSyncing ? (
                <>
                  <Cloud className="h-3 w-3 animate-pulse" />
                  <span className="hidden sm:inline">Sincronizando...</span>
                </>
              ) : driveConnected && hasPendingDriveChanges ? (
                <>
                  <CloudUpload className="h-3 w-3" />
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--badge-warning)' }}
                  />
                  <span className="hidden sm:inline">Enviar ao Drive</span>
                </>
              ) : driveConnected ? (
                <>
                  <Cloud className="h-3 w-3" />
                  <span className="hidden sm:inline">Drive ok</span>
                </>
              ) : (
                <>
                  <CloudUpload className="h-3 w-3" />
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--badge-warning)' }}
                  />
                  <span className="hidden sm:inline">Drive pendente</span>
                </>
              )}
            </button>
          ) : null}

          {radioState.isPlaying ? (
            <div
              className="hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] sm:flex"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              <button
                type="button"
                onClick={onOpenMusic}
                className="flex items-center gap-1"
                title="Abrir Ecos Universais"
              >
                <span
                  className="h-1.5 w-1.5 animate-pulse rounded-full"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                />
                <span className="max-w-[130px] truncate font-medium">
                  {radioState.activeTrackTitle || 'Ecos ativos'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => stopRadio()}
                aria-label="Pausar música"
                title="Pausar"
                className="ml-0.5 rounded-full p-0.5 hover:bg-white/15"
              >
                <Pause className="h-2.5 w-2.5 fill-current" />
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={onOpenMusic}
            title="Ecos Universais — música ambiente"
            aria-label="Abrir música ambiente"
            className="flex h-6 items-center gap-1 rounded px-2 text-[10px] transition-colors hover:opacity-100"
            style={{
              color: radioState.isPlaying
                ? 'var(--accent-primary)'
                : 'var(--ink-muted)',
            }}
          >
            <Music className={`h-3 w-3 ${radioState.isPlaying ? 'animate-pulse' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            title="Buscar (Ctrl+K)"
            aria-label="Abrir busca global"
            className="flex h-6 items-center gap-1 rounded px-2 text-[10px] transition-colors hover:opacity-100"
            style={{ color: 'var(--ink-muted)' }}
          >
            <Search className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title="Tela cheia"
            aria-label="Alternar tela cheia"
            className="flex h-6 w-6 items-center justify-center rounded transition-colors hover:opacity-100"
            style={{ color: 'var(--ink-muted)' }}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3 w-3" />
            ) : (
              <Maximize2 className="h-3 w-3" />
            )}
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Sidebar Desktop fina e recolhível */}
        <aside
          className={`studio-sidebar sticky top-8 hidden h-[calc(100vh-2rem)] shrink-0 overflow-y-auto border-r transition-[width] duration-200 lg:block ${
            collapsed ? 'w-[54px]' : 'w-[176px]'
          }`}
        >
          {renderSidebarInner(false)}
        </aside>

        {/* Drawer Mobile */}
        {mobileMenuOpen ? (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            style={{ backgroundColor: 'rgba(0,0,0,0.62)' }}
          >
            <aside className="studio-sidebar h-full w-[196px] overflow-y-auto border-r shadow-2xl">
              {renderSidebarInner(true)}
            </aside>
            <button
              type="button"
              className="flex-1"
              aria-label="Fechar menu"
              onClick={() => setMobileMenuOpen(false)}
            />
          </div>
        ) : null}

        {/* Área Principal */}
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  )
}
