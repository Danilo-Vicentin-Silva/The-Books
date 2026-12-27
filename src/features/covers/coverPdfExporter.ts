const MM_TO_PT = 72 / 25.4

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? ''
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

export async function exportCoverToPdf(params: {
  dataUrl: string
  widthMm: number
  heightMm: number
  bleedMm?: number
  title: string
  filename: string
}): Promise<{ bytes: Uint8Array; filename: string }> {
  const { PDFDocument, rgb } = await import('pdf-lib')
  const bleedMm = params.bleedMm ?? 3
  const doc = await PDFDocument.create()
  doc.setTitle(`${params.title} — Capa`)
  doc.setCreator('TheBooks Studio')

  const pageW = params.widthMm * MM_TO_PT
  const pageH = params.heightMm * MM_TO_PT
  const bleedPt = bleedMm * MM_TO_PT

  const page = doc.addPage([pageW, pageH])
  const bytes = dataUrlToUint8Array(params.dataUrl)
  const embedded = params.dataUrl.includes('image/png')
    ? await doc.embedPng(bytes)
    : await doc.embedJpg(bytes)

  page.drawImage(embedded, {
    x: 0,
    y: 0,
    width: pageW,
    height: pageH,
  })

  // Marcas de corte vetoriais nos 4 cantos
  const cropLen = 10
  const cropColor = rgb(0.95, 0.2, 0.2)
  const corners = [
    { x: bleedPt, y: bleedPt, dx: -1, dy: -1 },
    { x: pageW - bleedPt, y: bleedPt, dx: 1, dy: -1 },
    { x: bleedPt, y: pageH - bleedPt, dx: -1, dy: 1 },
    { x: pageW - bleedPt, y: pageH - bleedPt, dx: 1, dy: 1 },
  ]
  for (const c of corners) {
    page.drawLine({
      start: { x: c.x, y: c.y },
      end: { x: c.x + c.dx * cropLen, y: c.y },
      thickness: 0.6,
      color: cropColor,
    })
    page.drawLine({
      start: { x: c.x, y: c.y },
      end: { x: c.x, y: c.y + c.dy * cropLen },
      thickness: 0.6,
      color: cropColor,
    })
  }

  return { bytes: await doc.save(), filename: params.filename }
}
