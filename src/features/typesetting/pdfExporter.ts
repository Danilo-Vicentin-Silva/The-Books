import type { PDFFont, PDFPage, RGB } from 'pdf-lib'
import { TRIM_FORMATS } from '@/features/typesetting/typesettingMeta'
import type { Book, Chapter, TypesettingConfig } from '@/types/studio'

const MM_TO_PT = 72 / 25.4

interface PdfBlock {
  kind: 'paragraph' | 'heading' | 'quote' | 'scene-break'
  text: string
}

/**
 * Converte caracteres fora do intervalo WinAnsi de forma segura
 * preservando integralmente acentuação do português, travessão, aspas e ©.
 */
function sanitizeWinAnsi(input: string): string {
  return input
    .replace(/\u2026/g, '...')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2013/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7e\xa0-\xff\u2014]/g, '')
}

function parseChapterBlocks(html: string): PdfBlock[] {
  const doc = new DOMParser().parseFromString(html || '', 'text/html')
  const blocks: PdfBlock[] = []

  const visit = (node: Node) => {
    if (node.nodeType !== Node.ELEMENT_NODE) {
      const txt = sanitizeWinAnsi((node.textContent ?? '').trim())
      if (txt) blocks.push({ kind: 'paragraph', text: txt })
      return
    }
    const el = node as HTMLElement
    const tag = el.tagName.toUpperCase()
    if (tag === 'HR') {
      blocks.push({ kind: 'scene-break', text: '*   *   *' })
      return
    }
    if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
      const txt = sanitizeWinAnsi((el.textContent ?? '').trim())
      if (txt) blocks.push({ kind: 'heading', text: txt })
      return
    }
    if (tag === 'BLOCKQUOTE') {
      const txt = sanitizeWinAnsi((el.textContent ?? '').trim())
      if (txt) blocks.push({ kind: 'quote', text: txt })
      return
    }
    if (tag === 'UL' || tag === 'OL') {
      const items = Array.from(el.querySelectorAll(':scope > li'))
      items.forEach((li, i) => {
        const txt = sanitizeWinAnsi((li.textContent ?? '').trim())
        if (!txt) return
        blocks.push({
          kind: 'paragraph',
          text: tag === 'OL' ? `${i + 1}. ${txt}` : `- ${txt}`,
        })
      })
      return
    }
    const txt = sanitizeWinAnsi((el.textContent ?? '').trim())
    if (txt) blocks.push({ kind: 'paragraph', text: txt })
  }

  Array.from(doc.body.childNodes).forEach(visit)
  return blocks
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
  firstLineMaxWidth = maxWidth,
): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const limit = lines.length === 0 ? firstLineMaxWidth : maxWidth
    const candidate = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(candidate, fontSize) <= limit) {
      current = candidate
    } else {
      if (current) lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines
}

function drawCenteredText(
  page: PDFPage,
  text: string,
  y: number,
  font: PDFFont,
  size: number,
  leftX: number,
  textWidth: number,
  color: RGB,
) {
  const safe = sanitizeWinAnsi(text)
  const w = font.widthOfTextAtSize(safe, size)
  page.drawText(safe, {
    x: leftX + (textWidth - w) / 2,
    y,
    size,
    font,
    color,
  })
}

function drawChapterOrnament(
  page: PDFPage,
  style: TypesettingConfig['chapterOpening'],
  centerX: number,
  y: number,
  ink: RGB,
) {
  if (style === 'modern-minimal') {
    page.drawLine({
      start: { x: centerX - 42, y },
      end: { x: centerX + 18, y },
      thickness: 1.6,
      color: ink,
    })
    page.drawCircle({ x: centerX + 27, y, size: 2.2, color: ink })
    return
  }

  if (style === 'imperial-crest') {
    page.drawLine({
      start: { x: centerX - 54, y },
      end: { x: centerX - 14, y },
      thickness: 0.7,
      color: ink,
    })
    page.drawLine({
      start: { x: centerX + 14, y },
      end: { x: centerX + 54, y },
      thickness: 0.7,
      color: ink,
    })
    page.drawLine({
      start: { x: centerX - 7, y: y + 6 },
      end: { x: centerX + 7, y: y + 6 },
      thickness: 0.9,
      color: ink,
    })
    page.drawLine({
      start: { x: centerX - 7, y: y + 6 },
      end: { x: centerX, y: y - 7 },
      thickness: 0.9,
      color: ink,
    })
    page.drawLine({
      start: { x: centerX + 7, y: y + 6 },
      end: { x: centerX, y: y - 7 },
      thickness: 0.9,
      color: ink,
    })
    return
  }

  // classic-ornament & botanical-vine
  page.drawLine({
    start: { x: centerX - 48, y },
    end: { x: centerX - 10, y },
    thickness: 0.65,
    color: ink,
  })
  page.drawLine({
    start: { x: centerX + 10, y },
    end: { x: centerX + 48, y },
    thickness: 0.65,
    color: ink,
  })
  page.drawCircle({ x: centerX, y, size: 2.6, color: ink })
}

export interface PdfExportResult {
  bytes: Uint8Array
  pageCount: number
  filename: string
}

export async function exportBookToPdf(
  book: Book,
  chapters: Chapter[],
  config: TypesettingConfig,
): Promise<PdfExportResult> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
  const trim = TRIM_FORMATS[config.trimFormat]
  const pageW = trim.widthMm * MM_TO_PT
  const pageH = trim.heightMm * MM_TO_PT
  const innerPt = config.innerMarginMm * MM_TO_PT
  const outerPt = config.outerMarginMm * MM_TO_PT
  const topPt = config.topMarginMm * MM_TO_PT
  const bottomPt = config.bottomMarginMm * MM_TO_PT

  const pdfDoc = await PDFDocument.create()
  pdfDoc.setTitle(sanitizeWinAnsi(book.title))
  pdfDoc.setAuthor(sanitizeWinAnsi(book.author))
  pdfDoc.setCreator('TheBooks Studio')
  pdfDoc.setProducer('TheBooks Studio (pdf-lib)')
  if (book.synopsis) {
    pdfDoc.setSubject(sanitizeWinAnsi(book.synopsis.slice(0, 180)))
  }

  const fontRegular = await pdfDoc.embedFont(StandardFonts.TimesRoman)
  const fontBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold)
  const fontItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic)
  const fontSans = await pdfDoc.embedFont(StandardFonts.Helvetica)

  const ink = rgb(0.11, 0.09, 0.08)
  const muted = rgb(0.42, 0.37, 0.32)

  let pageNumber = 0
  let currentPage: PDFPage | null = null
  let cursorY = 0
  let isChapterOpeningPage = false

  const getMarginsForPage = (num: number) => {
    // Margens espelhadas: páginas ímpares (recto/direita) têm calha à esquerda; pares à direita.
    const isOdd = num % 2 === 1
    const leftX = isOdd ? innerPt : outerPt
    const rightX = pageW - (isOdd ? outerPt : innerPt)
    return { leftX, rightX, textWidth: rightX - leftX, isOdd }
  }

  const addPage = (options?: {
    hideChrome?: boolean
    chapterOpening?: boolean
  }) => {
    pageNumber += 1
    currentPage = pdfDoc.addPage([pageW, pageH])
    isChapterOpeningPage = Boolean(options?.chapterOpening)
    cursorY = pageH - topPt
    const { leftX, rightX, textWidth, isOdd } = getMarginsForPage(pageNumber)

    if (!options?.hideChrome) {
      if (config.showRunningHeader && !isChapterOpeningPage) {
        const headerText = sanitizeWinAnsi(isOdd ? book.title : book.author).toUpperCase()
        drawCenteredText(
          currentPage,
          headerText,
          pageH - topPt * 0.56,
          fontSans,
          7,
          leftX,
          textWidth,
          muted,
        )
        currentPage.drawLine({
          start: { x: leftX, y: pageH - topPt * 0.68 },
          end: { x: rightX, y: pageH - topPt * 0.68 },
          thickness: 0.35,
          color: rgb(0.75, 0.72, 0.68),
        })
      }

      if (config.showPageNumbers) {
        const numLabel = String(pageNumber)
        const numW = fontRegular.widthOfTextAtSize(numLabel, 9)
        const x = isOdd ? rightX - numW : leftX
        currentPage.drawText(numLabel, {
          x,
          y: bottomPt * 0.52,
          size: 9,
          font: fontRegular,
          color: muted,
        })
      }
    }

    return { page: currentPage, leftX, rightX, textWidth, isOdd }
  }

  // 1. Falsa folha de rosto
  if (config.includeHalfTitle) {
    const { page, leftX, textWidth } = addPage({ hideChrome: true })
    const lines = wrapText(sanitizeWinAnsi(book.title), fontBold, 16, textWidth * 0.85)
    let y = pageH * 0.62
    for (const line of lines) {
      drawCenteredText(page, line, y, fontBold, 16, leftX, textWidth, ink)
      y -= 22
    }
  }

  // 2. Folha de rosto
  if (config.includeTitlePage) {
    const { page, leftX, textWidth } = addPage({ hideChrome: true })
    drawCenteredText(
      page,
      sanitizeWinAnsi(book.author).toUpperCase(),
      pageH * 0.78,
      fontSans,
      10,
      leftX,
      textWidth,
      muted,
    )

    const titleLines = wrapText(sanitizeWinAnsi(book.title), fontBold, 24, textWidth * 0.9)
    let y = pageH * 0.62
    for (const line of titleLines) {
      drawCenteredText(page, line, y, fontBold, 24, leftX, textWidth, ink)
      y -= 30
    }

    drawChapterOrnament(
      page,
      config.chapterOpening,
      leftX + textWidth / 2,
      y - 6,
      rgb(0.28, 0.2, 0.14),
    )
    y -= 28

    if (book.subtitle) {
      const subLines = wrapText(sanitizeWinAnsi(book.subtitle), fontItalic, 12, textWidth * 0.82)
      for (const line of subLines) {
        drawCenteredText(page, line, y, fontItalic, 12, leftX, textWidth, muted)
        y -= 17
      }
    }

    drawCenteredText(
      page,
      sanitizeWinAnsi(config.publisherName || 'Edição do Autor'),
      bottomPt * 1.45,
      fontBold,
      10,
      leftX,
      textWidth,
      ink,
    )
    drawCenteredText(
      page,
      sanitizeWinAnsi([config.city, config.publicationYear].filter(Boolean).join(' · ')),
      bottomPt * 1.05,
      fontSans,
      8.5,
      leftX,
      textWidth,
      muted,
    )
  }

  // 3. Página de créditos
  if (config.includeCreditsPage) {
    const { page, leftX, textWidth } = addPage({ hideChrome: true })
    const lines = [
      `© ${config.publicationYear || new Date().getFullYear()} ${config.copyrightHolder || book.author}`,
      config.editionLabel || '1ª edição',
      config.publisherName ? `Editora: ${config.publisherName}` : '',
      config.isbn ? `ISBN: ${config.isbn}` : '',
      config.city ? `Publicado em ${config.city}` : '',
      `Formato: ${trim.label}`,
      '',
      ...wrapText(sanitizeWinAnsi(config.creditsText || ''), fontRegular, 8.5, textWidth),
    ].filter((line, idx, arr) => line !== '' || arr[idx - 1] !== '')

    let y = bottomPt + lines.length * 13 + 12
    for (const line of lines) {
      page.drawText(sanitizeWinAnsi(line), {
        x: leftX,
        y,
        size: 8.5,
        font: fontRegular,
        color: muted,
      })
      y -= 13
    }
  }

  // 4. Dedicatória (opcional)
  if (config.dedication.trim()) {
    const { page, leftX, textWidth } = addPage({ hideChrome: true })
    const dedLines = wrapText(sanitizeWinAnsi(config.dedication.trim()), fontItalic, 11.5, textWidth * 0.75)
    let y = pageH * 0.62
    for (const line of dedLines) {
      drawCenteredText(page, line, y, fontItalic, 11.5, leftX, textWidth, ink)
      y -= 18
    }
  }

  // 5. Capítulos
  const bodyFontSize = config.fontSizePt
  const leading = bodyFontSize * config.lineHeight
  const indentPt = 18

  const listToRender: Chapter[] =
    chapters.length > 0
      ? chapters
      : [
          {
            id: 'empty',
            bookId: book.id,
            title: 'Capítulo 1',
            order: 0,
            contentHtml: '<p></p>',
            wordCount: 0,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        ]

  listToRender.forEach((chapter, chapterIdx) => {
    let ctx = addPage({ chapterOpening: true })

    cursorY = pageH - topPt - 46
    drawChapterOrnament(
      ctx.page,
      config.chapterOpening,
      ctx.leftX + ctx.textWidth / 2,
      cursorY + 18,
      rgb(0.28, 0.2, 0.14),
    )
    drawCenteredText(
      ctx.page,
      `CAPÍTULO ${chapterIdx + 1}`,
      cursorY,
      fontSans,
      8.5,
      ctx.leftX,
      ctx.textWidth,
      muted,
    )
    cursorY -= 24

    const chTitleLines = wrapText(sanitizeWinAnsi(chapter.title), fontBold, 16, ctx.textWidth * 0.9)
    for (const tLine of chTitleLines) {
      drawCenteredText(ctx.page, tLine, cursorY, fontBold, 16, ctx.leftX, ctx.textWidth, ink)
      cursorY -= 22
    }
    cursorY -= 22

    const blocks = parseChapterBlocks(chapter.contentHtml)
    let firstParagraphDone = false

    const ensureSpace = (neededHeight: number) => {
      if (cursorY - neededHeight < bottomPt) {
        ctx = addPage({ chapterOpening: false })
      }
    }

    for (const block of blocks) {
      if (block.kind === 'scene-break') {
        ensureSpace(leading * 2)
        cursorY -= leading * 0.5
        drawCenteredText(ctx.page, block.text, cursorY, fontRegular, bodyFontSize, ctx.leftX, ctx.textWidth, muted)
        cursorY -= leading * 1.4
        continue
      }

      if (block.kind === 'heading') {
        ensureSpace(leading * 2.5)
        cursorY -= leading * 0.5
        const hLines = wrapText(block.text, fontBold, bodyFontSize + 1.5, ctx.textWidth)
        for (const hl of hLines) {
          ensureSpace(leading)
          ctx.page.drawText(hl, {
            x: ctx.leftX,
            y: cursorY,
            size: bodyFontSize + 1.5,
            font: fontBold,
            color: ink,
          })
          cursorY -= leading * 1.1
        }
        cursorY -= leading * 0.35
        continue
      }

      if (block.kind === 'quote') {
        const qMargin = 20
        const qLines = wrapText(block.text, fontItalic, bodyFontSize - 0.5, ctx.textWidth - qMargin * 2)
        cursorY -= leading * 0.3
        for (const ql of qLines) {
          ensureSpace(leading)
          ctx.page.drawText(ql, {
            x: ctx.leftX + qMargin,
            y: cursorY,
            size: bodyFontSize - 0.5,
            font: fontItalic,
            color: muted,
          })
          cursorY -= leading * 0.96
        }
        cursorY -= leading * 0.35
        continue
      }

      // Parágrafo com capitular opcional no primeiro parágrafo do capítulo
      if (config.useDropCap && !firstParagraphDone && block.text.length > 2) {
        firstParagraphDone = true
        const dropLetter = block.text.charAt(0).toUpperCase()
        const restText = block.text.slice(1)
        const dropSize = bodyFontSize * 2.9
        const dropWidth = fontBold.widthOfTextAtSize(dropLetter, dropSize) + 6

        ensureSpace(leading * 2.4)
        ctx.page.drawText(dropLetter, {
          x: ctx.leftX,
          y: cursorY - bodyFontSize * 0.95,
          size: dropSize,
          font: fontBold,
          color: rgb(0.32, 0.18, 0.12),
        })

        // Duas primeiras linhas recuadas ao lado da capitular
        const line1Max = ctx.textWidth - dropWidth
        const words = restText.split(/\s+/).filter(Boolean)
        const renderedLines: Array<{ text: string; offsetX: number }> = []
        let current = ''
        let lineIdx = 0

        for (const word of words) {
          const offset = lineIdx < 2 ? dropWidth : 0
          const limit = lineIdx < 2 ? line1Max : ctx.textWidth
          const candidate = current ? `${current} ${word}` : word
          if (fontRegular.widthOfTextAtSize(candidate, bodyFontSize) <= limit) {
            current = candidate
          } else {
            if (current) {
              renderedLines.push({ text: current, offsetX: offset })
              lineIdx += 1
            }
            current = word
          }
        }
        if (current) {
          renderedLines.push({ text: current, offsetX: lineIdx < 2 ? dropWidth : 0 })
        }

        for (const rl of renderedLines) {
          ensureSpace(leading)
          ctx.page.drawText(rl.text, {
            x: ctx.leftX + rl.offsetX,
            y: cursorY,
            size: bodyFontSize,
            font: fontRegular,
            color: ink,
          })
          cursorY -= leading
        }
        cursorY -= leading * 0.16
        continue
      }

      firstParagraphDone = true
      const lines = wrapText(
        block.text,
        fontRegular,
        bodyFontSize,
        ctx.textWidth,
        ctx.textWidth - indentPt,
      )
      for (let i = 0; i < lines.length; i += 1) {
        ensureSpace(leading)
        ctx.page.drawText(lines[i], {
          x: ctx.leftX + (i === 0 ? indentPt : 0),
          y: cursorY,
          size: bodyFontSize,
          font: fontRegular,
          color: ink,
        })
        cursorY -= leading
      }
      cursorY -= leading * 0.16
    }
  })

  const bytes = await pdfDoc.save()
  const slug = book.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')

  return {
    bytes,
    pageCount: pdfDoc.getPageCount(),
    filename: `${slug || 'livro'}-${config.trimFormat}.pdf`,
  }
}
