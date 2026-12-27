import { countWordsInHtml } from '@/features/editor/editorialMetrics'

export interface ImportedChapterDraft {
  title: string
  contentHtml: string
  wordCount: number
}

const ALLOWED_TAGS = new Set([
  'P',
  'H1',
  'H2',
  'H3',
  'STRONG',
  'B',
  'EM',
  'I',
  'BLOCKQUOTE',
  'HR',
  'BR',
  'UL',
  'OL',
  'LI',
])

function sanitizeNode(node: Node, targetDoc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return targetDoc.createTextNode(node.textContent ?? '')
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null

  const el = node as HTMLElement
  const tag = el.tagName.toUpperCase()

  if (!ALLOWED_TAGS.has(tag)) {
    const frag = targetDoc.createDocumentFragment()
    el.childNodes.forEach((child) => {
      const sanitized = sanitizeNode(child, targetDoc)
      if (sanitized) frag.appendChild(sanitized)
    })
    return frag
  }

  const normalizedTag = tag === 'B' ? 'strong' : tag === 'I' ? 'em' : tag.toLowerCase()
  const out = targetDoc.createElement(normalizedTag)
  el.childNodes.forEach((child) => {
    const sanitized = sanitizeNode(child, targetDoc)
    if (sanitized) out.appendChild(sanitized)
  })
  return out
}

function splitHtmlIntoChapters(
  rawHtml: string,
  fallbackTitle: string,
): ImportedChapterDraft[] {
  const parser = new DOMParser()
  const sourceDoc = parser.parseFromString(rawHtml, 'text/html')
  const cleanDoc = document.implementation.createHTMLDocument('clean')

  const topNodes = Array.from(sourceDoc.body.childNodes)
  const h1Count = topNodes.filter(
    (n) => n.nodeType === Node.ELEMENT_NODE && (n as HTMLElement).tagName === 'H1',
  ).length

  const chapters: Array<{ title: string; container: HTMLElement }> = []
  let current: { title: string; container: HTMLElement } | null = null

  const ensureCurrent = (title: string) => {
    if (!current) {
      current = { title, container: cleanDoc.createElement('div') }
      chapters.push(current)
    }
    return current
  }

  const shouldSplitOnHeading = (el: HTMLElement): boolean => {
    if (el.tagName === 'H1') return true
    if (h1Count === 0 && el.tagName === 'H2') {
      const text = (el.textContent ?? '').trim()
      return /^(cap[íi]tulo|pr[óo]logo|ep[íi]logo|parte)\b/i.test(text)
    }
    return false
  }

  for (const node of topNodes) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement
      const headingText = (el.textContent ?? '').trim()
      if (headingText && shouldSplitOnHeading(el)) {
        current = {
          title: headingText,
          container: cleanDoc.createElement('div'),
        }
        chapters.push(current)
        continue
      }
    }

    const sanitized = sanitizeNode(node, cleanDoc)
    if (!sanitized) continue
    if (
      sanitized.nodeType === Node.TEXT_NODE &&
      !(sanitized.textContent ?? '').trim()
    ) {
      continue
    }
    ensureCurrent(fallbackTitle).container.appendChild(sanitized)
  }

  const drafts: ImportedChapterDraft[] = chapters
    .map((ch) => {
      const html = ch.container.innerHTML.trim() || '<p></p>'
      return {
        title: ch.title.trim() || fallbackTitle,
        contentHtml: html,
        wordCount: countWordsInHtml(html),
      }
    })
    .filter((ch) => ch.wordCount > 0 || ch.title !== fallbackTitle)

  if (drafts.length === 0) {
    return [
      {
        title: fallbackTitle,
        contentHtml: '<p></p>',
        wordCount: 0,
      },
    ]
  }

  return drafts
}

export async function parseDocxFile(file: File): Promise<ImportedChapterDraft[]> {
  if (!file.name.toLowerCase().endsWith('.docx')) {
    throw new Error('Selecione um arquivo no formato .docx.')
  }

  const arrayBuffer = await file.arrayBuffer()
  const mammoth = (await import('mammoth')).default
  const result = await mammoth.convertToHtml({ arrayBuffer })
  const fallbackTitle = file.name.replace(/\.docx$/i, '').trim() || 'Capítulo importado'

  return splitHtmlIntoChapters(result.value, fallbackTitle)
}
