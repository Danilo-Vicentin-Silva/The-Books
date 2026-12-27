import type { Book, Chapter, TypesettingConfig } from '@/types/studio'

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function htmlToValidXhtmlBody(html: string): string {
  const doc = new DOMParser().parseFromString(html || '<p></p>', 'text/html')

  const serialize = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return escapeXml(node.textContent ?? '')
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return ''
    const el = node as HTMLElement
    const tag = el.tagName.toUpperCase()
    const inner = Array.from(el.childNodes).map(serialize).join('')

    if (tag === 'BR') return '<br/>'
    if (tag === 'HR') return '<hr class="scene-break"/>'
    if (tag === 'B' || tag === 'STRONG') return `<strong>${inner}</strong>`
    if (tag === 'I' || tag === 'EM') return `<em>${inner}</em>`
    if (tag === 'H1' || tag === 'H2') return `<h2>${inner}</h2>`
    if (tag === 'H3') return `<h3>${inner}</h3>`
    if (tag === 'BLOCKQUOTE') return `<blockquote>${inner}</blockquote>`
    if (tag === 'UL') return `<ul>${inner}</ul>`
    if (tag === 'OL') return `<ol>${inner}</ol>`
    if (tag === 'LI') return `<li>${inner}</li>`
    if (tag === 'P') {
      return `<p>${inner || '&#160;'}</p>`
    }
    return inner
  }

  const out = Array.from(doc.body.childNodes)
    .map(serialize)
    .join('\n')
    .trim()

  return out || '<p>&#160;</p>'
}

function dataUrlToBinary(dataUrl: string): { bytes: Uint8Array; mime: string; ext: string } {
  const match = /^data:(image\/[a-zA-Z+]+);base64,(.+)$/.exec(dataUrl)
  if (!match) {
    throw new Error('Formato de imagem de capa inválido.')
  }
  const mime = match[1]
  const base64 = match[2]
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  const ext = mime.includes('png') ? 'png' : 'jpg'
  return { bytes, mime, ext }
}

function renderFallbackCoverDataUrl(book: Book): string {
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const grad = ctx.createLinearGradient(0, 0, 900, 1350)
  grad.addColorStop(0, book.cover.backgroundColor || '#1f1412')
  grad.addColorStop(1, book.cover.secondaryColor || '#3c201b')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 900, 1350)

  ctx.strokeStyle = book.cover.accentColor || '#d4af37'
  ctx.lineWidth = 4
  ctx.strokeRect(48, 48, 804, 1254)
  ctx.lineWidth = 1.5
  ctx.strokeRect(68, 68, 764, 1214)

  ctx.fillStyle = book.cover.accentColor || '#d4af37'
  ctx.font = '600 28px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillText(book.genre.toUpperCase(), 450, 160)

  ctx.fillStyle = book.cover.textColor || '#f7efe3'
  ctx.font = 'bold 74px Georgia, serif'
  const words = book.title.split(' ')
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width <= 680) {
      line = test
    } else {
      if (line) lines.push(line)
      line = w
    }
  }
  if (line) lines.push(line)
  let y = 500
  for (const l of lines) {
    ctx.fillText(l, 450, y)
    y += 92
  }

  if (book.subtitle) {
    ctx.font = 'italic 34px Georgia, serif'
    ctx.fillStyle = book.cover.textColor || '#efe5d6'
    ctx.fillText(book.subtitle, 450, y + 40)
  }

  ctx.font = '600 34px Georgia, serif'
  ctx.fillStyle = book.cover.accentColor || '#d4af37'
  ctx.fillText(book.author.toUpperCase(), 450, 1180)

  return canvas.toDataURL('image/png')
}

export interface EpubExportResult {
  blob: Blob
  filename: string
  chapterCount: number
  bytesLength: number
}

export async function exportBookToEpub(
  book: Book,
  chapters: Chapter[],
  config: TypesettingConfig,
  overrideCoverDataUrl?: string,
): Promise<EpubExportResult> {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()

  // EPUB 3 exige mimetype como primeiro item SEM compressão.
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' })

  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`,
  )

  const coverSource =
    overrideCoverDataUrl ||
    book.cover.customImageDataUrl ||
    renderFallbackCoverDataUrl(book)
  const coverBinary = dataUrlToBinary(coverSource)
  const coverPath = `images/cover.${coverBinary.ext}`
  zip.file(`OEBPS/${coverPath}`, coverBinary.bytes)

  const bookCss = `
body {
  font-family: Georgia, "Times New Roman", serif;
  line-height: ${config.lineHeight};
  margin: 0;
  padding: 0 4%;
  color: #1c1917;
}
h1, h2, h3 {
  font-family: Georgia, serif;
  font-weight: bold;
  text-align: center;
  margin: 1.4em 0 0.7em;
}
p {
  text-indent: 1.5em;
  margin: 0 0 0.35em;
  text-align: justify;
}
p.first-para {
  text-indent: 0;
}
.chapter-label {
  text-align: center;
  font-size: 0.78em;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  margin-top: 2em;
  margin-bottom: 0.3em;
  text-indent: 0;
}
.chapter-title {
  text-align: center;
  font-size: 1.6em;
  margin-top: 0;
  margin-bottom: 1.6em;
}
hr.scene-break {
  border: none;
  text-align: center;
  margin: 1.5em 0;
}
hr.scene-break::after {
  content: "* * *";
  letter-spacing: 0.5em;
}
blockquote {
  margin: 1em 1.5em;
  font-style: italic;
}
.title-page, .credits-page, .cover-page {
  text-align: center;
  margin: 0;
  padding: 0;
}
.cover-page img {
  max-width: 100%;
  max-height: 100vh;
}
.credits-page p {
  text-indent: 0;
  text-align: left;
  font-size: 0.85em;
  margin-bottom: 0.6em;
}
`.trim()
  zip.file('OEBPS/styles/book.css', bookCss)

  const xhtmlWrap = (title: string, bodyInner: string) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeXml(config.language || 'pt-BR')}" lang="${escapeXml(config.language || 'pt-BR')}">
  <head>
    <meta charset="UTF-8"/>
    <title>${escapeXml(title)}</title>
    <link rel="stylesheet" type="text/css" href="styles/book.css"/>
  </head>
  <body>
${bodyInner}
  </body>
</html>`

  zip.file(
    'OEBPS/cover.xhtml',
    xhtmlWrap(
      'Capa',
      `    <div class="cover-page">
      <img src="${coverPath}" alt="Capa de ${escapeXml(book.title)}"/>
    </div>`,
    ),
  )

  zip.file(
    'OEBPS/titlepage.xhtml',
    xhtmlWrap(
      book.title,
      `    <div class="title-page">
      <p style="text-indent:0;text-align:center;margin-top:20%;letter-spacing:0.15em;text-transform:uppercase;">${escapeXml(book.author)}</p>
      <h1 style="margin-top:1.5em;">${escapeXml(book.title)}</h1>
      ${book.subtitle ? `<p style="text-indent:0;text-align:center;font-style:italic;">${escapeXml(book.subtitle)}</p>` : ''}
      <p style="text-indent:0;text-align:center;margin-top:35%;font-size:0.9em;">${escapeXml(config.publisherName || 'Edição do Autor')}<br/>${escapeXml([config.city, config.publicationYear].filter(Boolean).join(' — '))}</p>
    </div>`,
    ),
  )

  zip.file(
    'OEBPS/credits.xhtml',
    xhtmlWrap(
      'Créditos',
      `    <div class="credits-page">
      <p><strong>${escapeXml(book.title)}</strong></p>
      <p>&#169; ${escapeXml(config.publicationYear)} ${escapeXml(config.copyrightHolder || book.author)}</p>
      <p>${escapeXml(config.editionLabel || '1ª edição')}</p>
      ${config.isbn ? `<p>ISBN: ${escapeXml(config.isbn)}</p>` : ''}
      <p>${escapeXml(config.creditsText || '')}</p>
    </div>`,
    ),
  )

  const listToRender: Chapter[] =
    chapters.length > 0
      ? chapters
      : [
          {
            id: 'empty',
            bookId: book.id,
            title: 'Capítulo 1',
            order: 0,
            contentHtml: '<p>&#160;</p>',
            wordCount: 0,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        ]

  const chapterItems: Array<{ id: string; href: string; title: string }> = []
  listToRender.forEach((chapter, idx) => {
    const fileName = `chapters/chapter-${String(idx + 1).padStart(2, '0')}.xhtml`
    const bodyHtml = htmlToValidXhtmlBody(chapter.contentHtml)
    const xhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeXml(config.language || 'pt-BR')}" lang="${escapeXml(config.language || 'pt-BR')}">
  <head>
    <meta charset="UTF-8"/>
    <title>${escapeXml(chapter.title)}</title>
    <link rel="stylesheet" type="text/css" href="../styles/book.css"/>
  </head>
  <body>
    <p class="chapter-label">Capítulo ${idx + 1}</p>
    <h1 class="chapter-title">${escapeXml(chapter.title)}</h1>
${bodyHtml}
  </body>
</html>`
    zip.file(`OEBPS/${fileName}`, xhtml)
    chapterItems.push({
      id: `ch-${idx + 1}`,
      href: fileName,
      title: chapter.title,
    })
  })

  // Navigation Document (EPUB 3)
  const navItemsXml = chapterItems
    .map((item) => `        <li><a href="${item.href}">${escapeXml(item.title)}</a></li>`)
    .join('\n')
  zip.file(
    'OEBPS/nav.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeXml(config.language || 'pt-BR')}" lang="${escapeXml(config.language || 'pt-BR')}">
  <head>
    <meta charset="UTF-8"/>
    <title>Sumário</title>
    <link rel="stylesheet" type="text/css" href="styles/book.css"/>
  </head>
  <body>
    <nav epub:type="toc" id="toc">
      <h1>Sumário</h1>
      <ol>
        <li><a href="titlepage.xhtml">Folha de Rosto</a></li>
${navItemsXml}
        <li><a href="credits.xhtml">Créditos</a></li>
      </ol>
    </nav>
  </body>
</html>`,
  )

  const identifier = config.isbn.trim()
    ? `urn:isbn:${config.isbn.trim().replace(/[^0-9Xx]/g, '')}`
    : `urn:uuid:${book.id}`

  // NCX (compatibilidade Kindle / EPUB 2)
  const ncxPoints = chapterItems
    .map(
      (item, i) => `    <navPoint id="navPoint-${i + 1}" playOrder="${i + 1}">
      <navLabel><text>${escapeXml(item.title)}</text></navLabel>
      <content src="${item.href}"/>
    </navPoint>`,
    )
    .join('\n')
  zip.file(
    'OEBPS/toc.ncx',
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${escapeXml(identifier)}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${escapeXml(book.title)}</text></docTitle>
  <navMap>
${ncxPoints}
  </navMap>
</ncx>`,
  )

  const manifestChapters = chapterItems
    .map(
      (item) =>
        `    <item id="${item.id}" href="${item.href}" media-type="application/xhtml+xml"/>`,
    )
    .join('\n')
  const spineChapters = chapterItems
    .map((item) => `    <itemref idref="${item.id}"/>`)
    .join('\n')
  const modifiedIso = new Date().toISOString().replace(/\.\d+Z$/, 'Z')

  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${escapeXml(config.language || 'pt-BR')}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${escapeXml(identifier)}</dc:identifier>
    <dc:title>${escapeXml(book.title)}</dc:title>
    <dc:creator>${escapeXml(book.author)}</dc:creator>
    <dc:language>${escapeXml(config.language || 'pt-BR')}</dc:language>
    <dc:publisher>${escapeXml(config.publisherName || 'Edição do Autor')}</dc:publisher>
    ${book.synopsis ? `<dc:description>${escapeXml(book.synopsis)}</dc:description>` : ''}
    <dc:date>${escapeXml(config.publicationYear || String(new Date().getFullYear()))}</dc:date>
    <meta property="dcterms:modified">${modifiedIso}</meta>
    <meta name="cover" content="cover-image"/>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="css" href="styles/book.css" media-type="text/css"/>
    <item id="cover-image" href="${coverPath}" media-type="${coverBinary.mime}" properties="cover-image"/>
    <item id="cover-page" href="cover.xhtml" media-type="application/xhtml+xml"/>
    <item id="titlepage" href="titlepage.xhtml" media-type="application/xhtml+xml"/>
    <item id="credits" href="credits.xhtml" media-type="application/xhtml+xml"/>
${manifestChapters}
  </manifest>
  <spine toc="ncx">
    <itemref idref="cover-page"/>
    <itemref idref="titlepage"/>
${spineChapters}
    <itemref idref="credits"/>
  </spine>
</package>`,
  )

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/epub+zip',
  })

  const slug = book.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')

  return {
    blob,
    filename: `${slug || 'livro'}.epub`,
    chapterCount: listToRender.length,
    bytesLength: blob.size,
  }
}
