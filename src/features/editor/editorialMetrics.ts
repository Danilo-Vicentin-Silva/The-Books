const WORD_REGEX = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu

export function extractPlainTextFromHtml(html: string): string {
  if (!html) return ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return doc.body.textContent?.replace(/\u00a0/g, ' ').trim() ?? ''
}

export function extractParagraphsFromHtml(html: string): string[] {
  if (!html) return []
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const blocks = doc.body.querySelectorAll('p, h1, h2, h3, blockquote, li')
  if (blocks.length === 0) {
    const raw = doc.body.textContent?.trim() ?? ''
    return raw ? [raw] : []
  }
  const paragraphs: string[] = []
  blocks.forEach((el) => {
    const text = el.textContent?.replace(/\u00a0/g, ' ').trim() ?? ''
    if (text) paragraphs.push(text)
  })
  return paragraphs
}

export function countWords(text: string): number {
  if (!text) return 0
  const matches = text.match(WORD_REGEX)
  return matches ? matches.length : 0
}

export function countWordsInHtml(html: string): number {
  return countWords(extractPlainTextFromHtml(html))
}

export function estimateReadingTime(words: number): {
  minutes: number
  label: string
} {
  if (words <= 0) return { minutes: 0, label: '0 min' }
  const rawMinutes = words / 220
  if (rawMinutes < 1) return { minutes: 1, label: '< 1 min' }
  const totalMinutes = Math.round(rawMinutes)
  if (totalMinutes < 60) {
    return { minutes: totalMinutes, label: `${totalMinutes} min` }
  }
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  return {
    minutes: totalMinutes,
    label: mins > 0 ? `${hours}h ${mins}min` : `${hours}h`,
  }
}

/**
 * Estima páginas no formato editorial brasileiro 16 × 23 cm
 * (mancha gráfica de 12,0 × 18,6 cm).
 * Na referência 18px / entrelinha 1.85: ~56 caracteres por linha e ~31 linhas por página.
 */
export function estimatePages16x23(
  paragraphs: string[],
  fontSizePx: number,
  lineHeight: number,
): number {
  if (paragraphs.length === 0) return 0

  const safeFont = Math.max(12, Math.min(28, fontSizePx))
  const safeLine = Math.max(1.2, Math.min(2.6, lineHeight))

  const charsPerLine = Math.max(28, Math.round(56 * (18 / safeFont)))
  const linesPerPage = Math.max(
    14,
    Math.round(31 * (18 / safeFont) * (1.85 / safeLine)),
  )

  // Abertura de capítulo ocupa aproximadamente 4 linhas equivalentes.
  let visualLines = 4
  for (const para of paragraphs) {
    const lengthWithIndent = para.length + 3
    visualLines += Math.max(1, Math.ceil(lengthWithIndent / charsPerLine))
  }

  return visualLines / linesPerPage
}

export function formatEstimatedPages(pages: number): string {
  if (pages <= 0) return '0 pág.'
  if (pages < 10) {
    return `${pages.toFixed(1).replace('.', ',')} pág.`
  }
  return `${Math.ceil(pages)} pág.`
}
