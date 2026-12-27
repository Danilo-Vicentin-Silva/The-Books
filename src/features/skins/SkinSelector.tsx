import { Check, Palette } from 'lucide-react'
import { updateSettings } from '@/db/repositories'
import { SKIN_CATALOG } from '@/features/skins/skinCatalog'
import type { SkinId } from '@/types/studio'

interface SkinSelectorProps {
  activeSkin: SkinId
}

export function SkinSelector({ activeSkin }: SkinSelectorProps) {
  const handleSelect = (skinId: SkinId) => {
    document.documentElement.setAttribute('data-skin', skinId)
    try {
      window.localStorage.setItem('thebooks:skin', skinId)
    } catch {
      // Ignora falhas de localStorage.
    }
    void updateSettings({ activeSkin: skinId })
  }

  return (
    <section aria-label="Skins e atmosferas" className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <span
          className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase"
          style={{ color: 'var(--ink-muted)' }}
        >
          <Palette className="h-3.5 w-3.5" />
          Atmosfera
        </span>
        <span
          className="font-mono-meta text-[10px]"
          style={{ color: 'var(--ink-muted)' }}
        >
          6 skins
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {SKIN_CATALOG.map((skin) => {
          const isActive = skin.id === activeSkin
          return (
            <button
              key={skin.id}
              type="button"
              onClick={() => handleSelect(skin.id)}
              title={`${skin.name} — ${skin.tagline}`}
              aria-pressed={isActive}
              className="group relative flex flex-col gap-1.5 rounded-lg border px-2.5 py-2 text-left transition-all"
              style={{
                backgroundColor: isActive
                  ? 'var(--accent-soft)'
                  : 'var(--surface-elevated)',
                borderColor: isActive
                  ? 'var(--accent-primary)'
                  : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center -space-x-1">
                  {skin.swatches.map((hex, index) => (
                    <span
                      key={hex}
                      className="h-3 w-3 rounded-full border"
                      style={{
                        backgroundColor: hex,
                        borderColor:
                          index === 0
                            ? 'rgba(255,255,255,0.28)'
                            : 'rgba(0,0,0,0.25)',
                      }}
                    />
                  ))}
                </span>
                {isActive ? (
                  <Check
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: 'var(--accent-primary)' }}
                  />
                ) : null}
              </div>
              <span
                className="text-[10.5px] font-medium leading-tight"
                style={{
                  color: isActive ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                }}
              >
                {skin.name}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
