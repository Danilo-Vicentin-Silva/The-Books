import { useEffect, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/database'
import { VALID_SKIN_IDS } from '@/features/skins/skinCatalog'
import type { SkinId } from '@/types/studio'

export function SkinProvider({ children }: { children: ReactNode }) {
  const settings = useLiveQuery(() => db.settings.get('main'))
  const rawSkin = settings?.activeSkin
  const activeSkin: SkinId =
    rawSkin && VALID_SKIN_IDS.has(rawSkin) ? rawSkin : 'abyssal-emerald'

  useEffect(() => {
    if (!settings) return
    document.documentElement.setAttribute('data-skin', activeSkin)
    try {
      window.localStorage.setItem('thebooks:skin', activeSkin)
    } catch {
      // Ignora restrições de storage do navegador.
    }
  }, [activeSkin, settings])

  return <>{children}</>
}
