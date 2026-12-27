import type { Chapter } from '@/types/studio'

export type NovelPlatform = 'wattpad' | 'spirit' | 'plain'

export interface NovelFormatOptions {
  platform: NovelPlatform
  includeChapterHeading: boolean
  normalizeDialogues: boolean
  preserveEmphasisInSpirit: boolean
  sceneBreak: '• • •' | '***' | '~ ~ ~'
}

function normalizeDialogueLine(text: string): string {
  return text.replace(/^[-–]\s+/, '— ').replace(/\s+--\s+/g, ' — ')
}

function serializeInline(
  node: Node,
  options: NovelFormatOptions,
): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/\u00a0/g, ' ')
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return ''

  const el = node as HTMLElement
  const tag = el.tagName.toUpperCase()
  if (tag === 'BR') return '\n'

  const inner = Array.from(el.childNodes)
    .map((child) => serializeInline(child, options))
    .join('')

  if (options.platform === 'spirit' && options.preserveEmphasisInSpirit) {
    if (tag === 'STRONG' || tag === 'B') return `[b]${inner}[/b]`
    if (tag === 'EM' || tag === 'I') return `[i]${inner}[/i]`
  }

  return inner
}

export function formatChapterForNovel(
  chapter: Chapter,
  chapterNumber: number,
  options: NovelFormatOptions,
): string {
  const doc = new DOMParser().parseFromString(chapter.contentHtml || '', 'text/html')
  const blocks: string[] = []

  const processNode = (node: Node) => {
    if (node.nodeType !== Node.ELEMENT_NODE) {
      const text = (node.textContent ?? '').trim()
      if (text) {
        blocks.push(options.normalizeDialogues ? normalizeDialogueLine(text) : text)
      }
      return
    }

    const el = node as HTMLElement
    const tag = el.tagName.toUpperCase()

    if (tag === 'HR') {
      blocks.push(options.sceneBreak)
      return
    }

    if (tag === 'UL' || tag === 'OL') {
      const items = Array.from(el.querySelectorAll(':scope > li'))
      items.forEach((li, index) => {
        const text = serializeInline(li, options).trim()
        if (!text) return
        blocks.push(tag === 'OL' ? `${index + 1}. ${text}` : `• ${text}`)
      })
      return
    }

    if (tag === 'BLOCKQUOTE') {
      const raw = serializeInline(el, options).trim()
      if (!raw) return
      if (options.platform === 'spirit' && options.preserveEmphasisInSpirit) {
        blocks.push(`[quote]${raw}[/quote]`)
      } else {
        blocks.push(`"${raw}"`)
      }
      return
    }

    let text = serializeInline(el, options)
      .split('\n')
      .map((line) => line.trim())
      .join('\n')
      .trim()

    if (!text) return

    if (options.normalizeDialogues) {
      text = text
        .split('\n')
        .map((line) => normalizeDialogueLine(line))
        .join('\n')
    }

    blocks.push(text)
  }

  Array.from(doc.body.childNodes).forEach(processNode)

  const headerLines: string[] = []
  if (options.includeChapterHeading) {
    const cleanTitle = chapter.title.trim()
    const hasPrefix = /^cap[íi]tulo\s+\d+/i.test(cleanTitle)
    headerLines.push(
      hasPrefix ? cleanTitle : `Capítulo ${chapterNumber} — ${cleanTitle}`,
    )
  }

  const body = blocks.join('\n\n')
  if (headerLines.length === 0) return body
  return body ? `${headerLines.join('\n')}\n\n${body}` : headerLines.join('\n')
}

export function formatBookForNovel(
  bookTitle: string,
  chapters: Chapter[],
  options: NovelFormatOptions,
): string {
  const parts = chapters.map((ch, idx) =>
    formatChapterForNovel(ch, idx + 1, options),
  )
  return `${bookTitle}\n${'═'.repeat(Math.min(40, Math.max(12, bookTitle.length)))}\n\n${parts.join('\n\n' + options.sceneBreak + '\n\n')}`
}
