import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  Archive,
  Clock,
  Download,
  FolderOpen,
  HardDrive,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react'
import {
  exportStudioBackup,
  importStudioBackup,
  updateSettings,
} from '@/db/repositories'
import { SkinPopover } from '@/features/skins/SkinPopover'
import type { ArcaAutoConfig, SkinId, StudioBackupPayload } from '@/types/studio'
import type { ArcaStatusResult } from '@/vite-env'

const DEFAULT_ARCA_AUTO: ArcaAutoConfig = {
  enabled: true,
  intervalMinutes: 30,
  maxKeep: 8,
  lastAutoBackupAt: null,
}

const INTERVAL_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 60, label: '1 hora' },
  { value: 240, label: '4 horas' },
  { value: 1440, label: 'Diário' },
]

interface SettingsArcaModalProps {
  activeSkin: SkinId
  bookCount: number
  arcaAuto?: ArcaAutoConfig
  onClose: () => void
}

function formatDateTime(ts?: number | null): string {
  if (!ts) return 'ainda não realizado'
  return new Date(ts).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function SettingsArcaModal({
  activeSkin,
  bookCount,
  arcaAuto,
  onClose,
}: SettingsArcaModalProps) {
  const desktop = typeof window !== 'undefined' ? window.thebooksDesktop : undefined
  const importRef = useRef<HTMLInputElement | null>(null)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  )
  const [busy, setBusy] = useState(false)
  const [arcaStatus, setArcaStatus] = useState<ArcaStatusResult | null>(null)

  const config: ArcaAutoConfig = {
    enabled: arcaAuto?.enabled ?? DEFAULT_ARCA_AUTO.enabled,
    intervalMinutes: arcaAuto?.intervalMinutes ?? DEFAULT_ARCA_AUTO.intervalMinutes,
    maxKeep: arcaAuto?.maxKeep ?? DEFAULT_ARCA_AUTO.maxKeep,
    lastAutoBackupAt: arcaAuto?.lastAutoBackupAt ?? null,
  }

  const refreshStatus = useCallback(async () => {
    if (!desktop) return
    try {
      const next = await desktop.getArcaStatus()
      setArcaStatus(next)
    } catch {
      // Ignora erro transitório.
    }
  }, [desktop])

  useEffect(() => {
    if (!desktop) return
    let active = true
    desktop
      .getArcaStatus()
      .then((res) => {
        if (active) setArcaStatus(res)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [desktop])

  const patchArcaAuto = (patch: Partial<ArcaAutoConfig>) => {
    void updateSettings({
      arcaAuto: {
        ...config,
        ...patch,
      },
    })
  }

  const handleBackupNow = async () => {
    setBusy(true)
    setNotice(null)
    try {
      const payload = await exportStudioBackup()
      const jsonText = JSON.stringify(payload, null, 2)

      if (desktop) {
        const res = await desktop.writeArcaBackup(jsonText, config.maxKeep)
        patchArcaAuto({ lastAutoBackupAt: res.timestamp })
        await refreshStatus()
        setNotice({
          kind: 'ok',
          text: `Backup salvo na Arca: ${res.fileName} (${res.backupCount} no histórico).`,
        })
        return
      }

      const blob = new Blob([jsonText], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `thebooks-arca-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      patchArcaAuto({ lastAutoBackupAt: Date.now() })
      setNotice({ kind: 'ok', text: 'Backup local salvo via download JSON.' })
    } catch {
      setNotice({ kind: 'error', text: 'Não foi possível gerar o backup.' })
    } finally {
      setBusy(false)
    }
  }

  const handleChooseFolder = async () => {
    if (!desktop) return
    const res = await desktop.chooseArcaFolder()
    if (!res.canceled) {
      await refreshStatus()
      setNotice({ kind: 'ok', text: `Pasta da Arca atualizada: ${res.folderPath}` })
    }
  }

  const handleRestoreFromDesktop = async (fileName?: string) => {
    if (!desktop) return
    setBusy(true)
    setNotice(null)
    try {
      const res = await desktop.readArcaBackup(fileName)
      if (res.canceled || !res.content) return
      const parsed = JSON.parse(res.content) as StudioBackupPayload
      const count = await importStudioBackup(parsed)
      setNotice({
        kind: 'ok',
        text: `${count} livro(s) restaurado(s) de ${res.fileName ?? 'backup'}.`,
      })
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Arquivo inválido.',
      })
    } finally {
      setBusy(false)
    }
  }

  const handleRestoreFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setNotice(null)
    try {
      const parsed = JSON.parse(await file.text()) as StudioBackupPayload
      const count = await importStudioBackup(parsed)
      setNotice({
        kind: 'ok',
        text: `${count} livro(s) restaurado(s) no IndexedDB.`,
      })
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Arquivo inválido.',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ backgroundColor: 'rgba(0,0,0,0.65)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Configurações e A Arca"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="glass-card max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border p-6 shadow-2xl"
        style={{
          borderColor: 'var(--border-strong)',
          backgroundColor: 'var(--surface-elevated)',
        }}
      >
        <header className="flex items-start justify-between">
          <div>
            <span
              className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.2em] uppercase"
              style={{ color: 'var(--accent-primary)' }}
            >
              <Archive className="h-3.5 w-3.5" />
              A Arca & Configurações
            </span>
            <h2
              className="font-display mt-1 text-3xl font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              Backup Automático & Aparência
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações"
            className="rounded-lg p-1"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Skins */}
        <section
          className="rounded-xl border p-4"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--surface-input)',
          }}
        >
          <SkinPopover activeSkin={activeSkin} inline />
        </section>

        {/* A Arca Automática */}
        <section
          className="space-y-3 rounded-xl border p-4"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--surface-input)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em]"
              style={{ color: 'var(--ink-primary)' }}
            >
              <HardDrive className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
              A Arca Automática
            </span>
            <span
              className="font-mono-meta text-[10px]"
              style={{ color: 'var(--badge-success)' }}
            >
              • {bookCount} {bookCount === 1 ? 'obra' : 'obras'} salvas
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span style={{ color: 'var(--ink-secondary)' }}>
                Backup automático periódico
              </span>
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => patchArcaAuto({ enabled: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="flex items-center gap-1"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <Clock className="h-3 w-3" />
                Intervalo
              </span>
              <select
                value={config.intervalMinutes}
                onChange={(e) =>
                  patchArcaAuto({ intervalMinutes: Number(e.target.value) })
                }
                aria-label="Intervalo de backup automático"
                className="rounded-lg border px-2.5 py-1 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              >
                {INTERVAL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span style={{ color: 'var(--ink-secondary)' }}>
                Manter backups: <strong className="font-mono-meta">{config.maxKeep}</strong>
              </span>
              <input
                type="range"
                min={3}
                max={25}
                value={config.maxKeep}
                onChange={(e) => patchArcaAuto({ maxKeep: Number(e.target.value) })}
                aria-label="Quantidade máxima de backups"
                className="studio-slider w-36"
              />
            </div>
          </div>

          {desktop ? (
            <div
              className="space-y-2 rounded-lg border p-3 text-[11px]"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--surface-elevated)',
              }}
            >
              <p style={{ color: 'var(--badge-success)' }}>
                ● Pronta para receber seus backups automáticos.
              </p>
              <p className="truncate" style={{ color: 'var(--ink-secondary)' }}>
                Guardando em:{' '}
                <span className="font-mono-meta" style={{ color: 'var(--ink-primary)' }}>
                  {arcaStatus?.folderPath ?? 'Documentos/TheBooks Studio Backups'}
                </span>
              </p>
              <p className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                Último backup:{' '}
                {formatDateTime(arcaStatus?.lastBackupAt ?? config.lastAutoBackupAt)} ·{' '}
                {arcaStatus?.backupCount ?? 0} arquivo(s) na pasta
              </p>
            </div>
          ) : (
            <div
              className="rounded-lg border px-3 py-2 text-[11px] leading-relaxed"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--surface-elevated)',
                color: 'var(--ink-muted)',
              }}
            >
              <span style={{ color: 'var(--accent-primary)' }}>Modo navegador:</span>{' '}
              no App Desktop (<strong>.exe</strong>), A Arca salva automaticamente em
              qualquer pasta do seu PC (ex.: Google Drive ou OneDrive). Aqui você pode
              baixar ou restaurar cópias manuais em JSON.
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <input
              ref={importRef}
              type="file"
              accept="application/json"
              onChange={(e) => void handleRestoreFile(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBackupNow()}
              className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--ink-on-accent)',
              }}
            >
              <Download className="h-3.5 w-3.5" />
              {desktop ? 'Fazer backup agora' : 'Baixar JSON agora'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                desktop
                  ? void handleRestoreFromDesktop()
                  : importRef.current?.click()
              }
              className="flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium disabled:opacity-50"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <Upload className="h-3.5 w-3.5" />
              Restaurar...
            </button>
            {desktop ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleChooseFolder()}
                  className="flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  Trocar pasta
                </button>
                <button
                  type="button"
                  onClick={() => void desktop.openArcaFolder()}
                  className="flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Abrir pasta
                </button>
              </>
            ) : null}
          </div>

          {desktop && arcaStatus && arcaStatus.files.length > 0 ? (
            <div
              className="space-y-1.5 border-t pt-2.5"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span
                className="block text-[9.5px] font-semibold tracking-[0.14em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                Últimos backups na Arca
              </span>
              <ul className="space-y-1">
                {arcaStatus.files.slice(0, 5).map((file) => (
                  <li
                    key={file.name}
                    className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[10.5px]"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--surface-elevated)',
                    }}
                  >
                    <div className="min-w-0">
                      <p
                        className="font-mono-meta truncate"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        {file.name}
                      </p>
                      <span className="text-[9.5px]" style={{ color: 'var(--ink-muted)' }}>
                        {formatDateTime(file.modifiedAt)} · {file.sizeKb} KB
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRestoreFromDesktop(file.name)}
                      className="flex shrink-0 items-center gap-1 rounded border px-2 py-1 text-[10px] font-semibold"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      Restaurar
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {notice ? (
            <p
              role="status"
              className="rounded-lg border px-2.5 py-1.5 text-[11px] font-medium"
              style={{
                color:
                  notice.kind === 'ok'
                    ? 'var(--badge-success)'
                    : 'var(--badge-danger)',
                borderColor:
                  notice.kind === 'ok'
                    ? 'color-mix(in srgb, var(--badge-success) 35%, transparent)'
                    : 'color-mix(in srgb, var(--badge-danger) 35%, transparent)',
                backgroundColor:
                  notice.kind === 'ok'
                    ? 'color-mix(in srgb, var(--badge-success) 10%, transparent)'
                    : 'color-mix(in srgb, var(--badge-danger) 10%, transparent)',
              }}
            >
              {notice.text}
            </p>
          ) : null}
        </section>
      </div>
    </div>
  )
}
