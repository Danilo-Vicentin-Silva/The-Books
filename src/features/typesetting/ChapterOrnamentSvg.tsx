import type { ChapterOpeningStyle } from '@/types/studio'

interface ChapterOrnamentSvgProps {
  style: ChapterOpeningStyle
  className?: string
  color?: string
}

export function ChapterOrnamentSvg({
  style,
  className = 'w-28 h-6',
  color = 'currentColor',
}: ChapterOrnamentSvgProps) {
  if (style === 'modern-minimal') {
    return (
      <svg
        viewBox="0 0 120 16"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <line x1="12" y1="8" x2="72" y2="8" stroke={color} strokeWidth="2.2" />
        <circle cx="84" cy="8" r="2.6" fill={color} />
        <line x1="94" y1="8" x2="108" y2="8" stroke={color} strokeWidth="1" opacity="0.6" />
      </svg>
    )
  }

  if (style === 'imperial-crest') {
    return (
      <svg
        viewBox="0 0 120 26"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <line x1="4" y1="13" x2="46" y2="13" stroke={color} strokeWidth="1" opacity="0.65" />
        <line x1="74" y1="13" x2="116" y2="13" stroke={color} strokeWidth="1" opacity="0.65" />
        <path
          d="M52 4 H68 L66 15 L60 22 L54 15 Z"
          stroke={color}
          strokeWidth="1.4"
          fill="none"
        />
        <line x1="60" y1="7" x2="60" y2="18" stroke={color} strokeWidth="1" />
        <circle cx="46" cy="13" r="1.5" fill={color} />
        <circle cx="74" cy="13" r="1.5" fill={color} />
      </svg>
    )
  }

  if (style === 'botanical-vine') {
    return (
      <svg
        viewBox="0 0 120 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M10 12 Q28 4 46 12 Q54 16 60 12 Q66 16 74 12 Q92 4 110 12"
          stroke={color}
          strokeWidth="1.2"
          fill="none"
        />
        <path
          d="M60 12 Q56 6 60 3 Q64 6 60 12 Z"
          fill={color}
          opacity="0.78"
        />
        <circle cx="32" cy="9" r="1.6" fill={color} opacity="0.7" />
        <circle cx="88" cy="9" r="1.6" fill={color} opacity="0.7" />
      </svg>
    )
  }

  // classic-ornament
  return (
    <svg
      viewBox="0 0 120 20"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <line x1="8" y1="9" x2="50" y2="9" stroke={color} strokeWidth="1" opacity="0.7" />
      <line x1="18" y1="12" x2="50" y2="12" stroke={color} strokeWidth="0.6" opacity="0.45" />
      <polygon points="60,4 66,10 60,16 54,10" stroke={color} strokeWidth="1.3" fill="none" />
      <circle cx="60" cy="10" r="1.6" fill={color} />
      <line x1="70" y1="9" x2="112" y2="9" stroke={color} strokeWidth="1" opacity="0.7" />
      <line x1="70" y1="12" x2="102" y2="12" stroke={color} strokeWidth="0.6" opacity="0.45" />
    </svg>
  )
}
