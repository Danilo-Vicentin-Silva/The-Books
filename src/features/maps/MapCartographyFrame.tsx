import { Circle, Group, Line, Rect, Text } from 'react-konva'
import type { MapThemeBg } from '@/types/studio'

interface MapCartographyFrameProps {
  width: number
  height: number
  themeBg: MapThemeBg
  mapName: string
  subtitle?: string
  showCartouche: boolean
  scaleKmPer100Px: number
}

function formatScaleLabel(km: number): string {
  if (km >= 1) return `${Math.round(km)} km`
  return `${Math.round(km * 1000)} m`
}

export function MapCartographyFrame({
  width,
  height,
  themeBg,
  mapName,
  subtitle,
  showCartouche,
  scaleKmPer100Px,
}: MapCartographyFrameProps) {
  const isDark = themeBg === 'mar-profundo' || themeBg === 'noite-estelar'
  const ink = isDark ? '#e5dec9' : '#352718'
  const fillBg = isDark ? 'rgba(13, 21, 31, 0.84)' : 'rgba(246, 238, 216, 0.92)'
  const pad = 12
  const innerPad = 18
  const fw = width - pad * 2
  const fh = height - pad * 2

  const hSegments: number[] = []
  const segStep = 64
  for (let x = innerPad; x < width - innerPad; x += segStep) {
    hSegments.push(x)
  }
  const vSegments: number[] = []
  for (let y = innerPad; y < height - innerPad; y += segStep) {
    vSegments.push(y)
  }

  return (
    <Group listening={false}>
      {/* Borda externa e interna dupla com marcações de latitude/longitude */}
      <Rect x={pad} y={pad} width={fw} height={fh} stroke={ink} strokeWidth={2.2} opacity={0.85} />
      <Rect
        x={innerPad}
        y={innerPad}
        width={width - innerPad * 2}
        height={height - innerPad * 2}
        stroke={ink}
        strokeWidth={1}
        opacity={0.78}
      />

      {hSegments.map((x, idx) => {
        const w = Math.min(segStep, width - innerPad - x)
        if (idx % 2 === 1) return null
        return (
          <Group key={`ht_${idx}`}>
            <Rect x={x} y={pad + 1} width={w} height={4} fill={ink} opacity={0.62} />
            <Rect
              x={x}
              y={height - innerPad + 1}
              width={w}
              height={4}
              fill={ink}
              opacity={0.62}
            />
          </Group>
        )
      })}

      {vSegments.map((y, idx) => {
        const h = Math.min(segStep, height - innerPad - y)
        if (idx % 2 === 1) return null
        return (
          <Group key={`vt_${idx}`}>
            <Rect x={pad + 1} y={y} width={4} height={h} fill={ink} opacity={0.62} />
            <Rect
              x={width - innerPad + 1}
              y={y}
              width={4}
              height={h}
              fill={ink}
              opacity={0.62}
            />
          </Group>
        )
      })}

      {/* Cantoneiras ornamentais */}
      {[
        [pad, pad, 1, 1],
        [width - pad, pad, -1, 1],
        [pad, height - pad, 1, -1],
        [width - pad, height - pad, -1, -1],
      ].map(([cx, cy, sx, sy], idx) => (
        <Group key={`cn_${idx}`} x={cx} y={cy} scaleX={sx} scaleY={sy}>
          <Rect x={0} y={0} width={16} height={16} fill={ink} opacity={0.85} />
          <Rect x={3} y={3} width={10} height={10} fill={isDark ? '#162230' : '#efe3c6'} />
          <Circle x={8} y={8} radius={2.2} fill={ink} />
        </Group>
      ))}

      {/* Rosa dos Ventos de 8 Pontas */}
      <Group x={width - 82} y={82} opacity={0.86}>
        <Circle radius={42} stroke={ink} strokeWidth={1.3} />
        <Circle radius={36} stroke={ink} strokeWidth={0.7} dash={[3, 3]} />
        {/* Pontas intercardinais */}
        <Line
          points={[-26, -26, 0, -6, 26, -26, 6, 0, 26, 26, 0, 6, -26, 26, -6, 0]}
          closed
          fill={ink}
          opacity={0.42}
        />
        {/* Pontas cardinais */}
        <Line points={[0, -40, 6, 0, 0, 40, -6, 0]} closed fill={ink} />
        <Line points={[-40, 0, 0, -6, 40, 0, 0, 6]} closed fill={ink} opacity={0.75} />
        <Circle radius={3.5} fill={isDark ? '#d4af37' : '#8c4a2f'} stroke={ink} strokeWidth={1} />
        <Text
          x={-12}
          y={-56}
          width={24}
          text="N"
          align="center"
          fontFamily="Cormorant Garamond, Georgia, serif"
          fontSize={14}
          fontStyle="bold"
          fill={ink}
        />
        <Text
          x={-12}
          y={43}
          width={24}
          text="S"
          align="center"
          fontFamily="Cormorant Garamond, Georgia, serif"
          fontSize={11}
          fontStyle="bold"
          fill={ink}
          opacity={0.75}
        />
        <Text
          x={43}
          y={-6}
          width={18}
          text="L"
          align="center"
          fontFamily="Cormorant Garamond, Georgia, serif"
          fontSize={11}
          fontStyle="bold"
          fill={ink}
          opacity={0.75}
        />
        <Text
          x={-61}
          y={-6}
          width={18}
          text="O"
          align="center"
          fontFamily="Cormorant Garamond, Georgia, serif"
          fontSize={11}
          fontStyle="bold"
          fill={ink}
          opacity={0.75}
        />
      </Group>

      {/* Cartucho de Título Cartográfico + Barra de Escala */}
      {showCartouche ? (
        <Group x={34} y={height - 102}>
          <Rect
            x={0}
            y={0}
            width={248}
            height={70}
            cornerRadius={4}
            fill={fillBg}
            stroke={ink}
            strokeWidth={1.6}
          />
          <Rect
            x={4}
            y={4}
            width={240}
            height={62}
            cornerRadius={2}
            stroke={ink}
            strokeWidth={0.7}
            opacity={0.65}
          />
          <Text
            x={12}
            y={10}
            width={224}
            text={mapName.toUpperCase()}
            align="center"
            fontFamily="Cormorant Garamond, Georgia, serif"
            fontSize={15}
            fontStyle="bold"
            letterSpacing={1.4}
            fill={ink}
            ellipsis
            wrap="none"
          />
          <Text
            x={12}
            y={29}
            width={224}
            text={subtitle || 'Carta Geográfica'}
            align="center"
            fontFamily="Lora, Georgia, serif"
            fontSize={9.5}
            fontStyle="italic"
            fill={ink}
            opacity={0.78}
            ellipsis
            wrap="none"
          />
          {/* Escala gráfica */}
          <Group x={44} y={48}>
            <Rect x={0} y={0} width={80} height={4} fill={ink} />
            <Rect x={80} y={0} width={80} height={4} stroke={ink} strokeWidth={1} />
            <Text x={-6} y={5} text="0" fontSize={7.5} fill={ink} fontFamily="JetBrains Mono, monospace" />
            <Text
              x={62}
              y={5}
              width={36}
              align="center"
              text={formatScaleLabel(scaleKmPer100Px * 0.8)}
              fontSize={7.5}
              fill={ink}
              fontFamily="JetBrains Mono, monospace"
            />
            <Text
              x={136}
              y={5}
              width={48}
              align="right"
              text={formatScaleLabel(scaleKmPer100Px * 1.6)}
              fontSize={7.5}
              fill={ink}
              fontFamily="JetBrains Mono, monospace"
            />
          </Group>
        </Group>
      ) : null}
    </Group>
  )
}
