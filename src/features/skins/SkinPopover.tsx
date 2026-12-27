import { updateSettings } from '@/db/repositories'
import { SKIN_CATALOG, getSkinDefinition } from '@/features/skins/skinCatalog'
import type { SkinId } from '@/types/studio'

interface SkinPopoverProps {
  activeSkin: SkinId
  onClose?: () => void
  inline?: boolean
}

export function SkinPopover({
  activeSkin,
  onClose,
  inline = false,
}: SkinPopoverProps) {
  const activeMeta = getSkinDefinition(activeSkin)

  const handleSelect = (skinId: SkinId) => {
    document.documentElement.setAttribute('data-skin', skinId)
    try {
      window.localStorage.setItem('thebooks:skin', skinId)
    } catch {
      // Ignora restrições de localStorage.
    }
    void updateSettings({ activeSkin: skinId })
  }

  return (
    <div
      role="dialog"
      aria-label="Trocar skin"
      className={`${
        inline ? 'w-full' : 'glass-card w-[248px] border shadow-2xl'
      } rounded-2xl p-3.5`}
      style={{
        borderColor: 'var(--border-strong)',
      }}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span
          className="text-[10px] font-semibold tracking-[0.18em] uppercase"
          style={{ color: 'var(--ink-secondary)' }}
        >
          Trocar skin
        </span>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="text-[10px] hover:underline"
            style={{ color: 'var(--ink-muted)' }}
          >
            Fechar
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-6 gap-2">
        {SKIN_CATALOG.map((skin) => {
          const isActive = skin.id === activeSkin
          return (
            <button
              key={skin.id}
              type="button"
              title={`${skin.name} — ${skin.tagline}`}
              aria-label={`Ativar skin ${skin.name}`}
              aria-pressed={isActive}
              onClick={() => handleSelect(skin.id)}
              className="group relative h-7 w-7 rounded-full transition-transform hover:scale-110 focus:outline-none"
              style={{
                background: skin.orbGradient,
                boxShadow: isActive
                  ? '0 0 0 2px var(--surface-elevated), 0 0 0 4px var(--accent-primary)'
                  : 'inset 0 1px 2px rgba(255,255,255,0.28), 0 2px 6px rgba(0,0,0,0.4)',
              }}
            />
          )
        })}
      </div>

      <div
        className="mt-3 flex items-center justify-between border-t pt-2 text-[11px]"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span className="font-medium" style={{ color: 'var(--ink-primary)' }}>
          {activeMeta.name}
        </span>
        <span
          className="font-mono-meta text-[9px] uppercase"
          style={{ color: 'var(--accent-primary)' }}
        >
          {activeMeta.mode === 'light' ? 'Claro' : 'Escuro'}
        </span>
      </div>
    </div>
  )
}
