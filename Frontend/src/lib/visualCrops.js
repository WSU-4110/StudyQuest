import { MAX_CARD_IMAGES } from './cardImages.js'

export const CROP_PADDING = 0.02
export const MAX_PAGE_SIDE = 2400
const MAX_UPLOAD_BYTES = 1_900_000
const MIN_INK = 0.002
const MIN_AREA = 0.002
const MAX_AREA = 0.9

export function boxToRect(box, width, height, padding = CROP_PADDING) {
  const [ymin, xmin, ymax, xmax] = box
  const padX = padding > 0 ? Math.max(8, width * padding) : 0
  const padY = padding > 0 ? Math.max(8, height * padding) : 0
  const left = Math.max(0, Math.floor((xmin / 1000) * width - padX))
  const top = Math.max(0, Math.floor((ymin / 1000) * height - padY))
  const right = Math.min(width, Math.ceil((xmax / 1000) * width + padX))
  const bottom = Math.min(height, Math.ceil((ymax / 1000) * height + padY))
  return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }
}

export function rectToBox(rect, width, height) {
  const clamp = (n) => Math.min(1000, Math.max(0, Math.round(n)))
  return [
    clamp((rect.y / height) * 1000),
    clamp((rect.x / width) * 1000),
    clamp(((rect.y + rect.height) / height) * 1000),
    clamp(((rect.x + rect.width) / width) * 1000),
  ]
}

const luminance = (data, i) => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]

function samplesOf({ data, width, height }) {
  const step = Math.max(1, Math.floor(Math.sqrt((width * height) / 40000)))
  const samples = []
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) samples.push(luminance(data, (y * width + x) * 4))
  }
  return samples
}

function backgroundOf(samples) {
  const buckets = new Array(16).fill(0)
  for (const value of samples) buckets[Math.min(15, Math.floor(value / 16))]++
  return buckets.indexOf(Math.max(...buckets)) * 16 + 8
}

const isInk = (value, background) => Math.abs(value - background) > 40

export function inkRatio(imageData) {
  if (!imageData.width || !imageData.height) return 0
  const samples = samplesOf(imageData)
  const background = backgroundOf(samples)
  return samples.filter((value) => isInk(value, background)).length / samples.length
}

function isBlankLine({ data }, background) {
  for (let i = 0; i < data.length; i += 4) {
    if (isInk(luminance(data, i), background)) return false
  }
  return true
}

// Moves each padded edge that would cut through text or lines inward to the
// nearest blank row or column, stopping at the edge of the detected box.
export function trimToWhitespace(context, padded, box) {
  if (padded.width <= 0 || padded.height <= 0) return padded
  const right0 = padded.x + padded.width - 1
  const bottom0 = padded.y + padded.height - 1
  const edges = [
    context.getImageData(padded.x, padded.y, padded.width, 1),
    context.getImageData(padded.x, bottom0, padded.width, 1),
    context.getImageData(padded.x, padded.y, 1, padded.height),
    context.getImageData(right0, padded.y, 1, padded.height),
  ]
  const background = backgroundOf(edges.flatMap(samplesOf))
  const inward = (from, to, blank) => {
    const step = from <= to ? 1 : -1
    for (let at = from; at !== to; at += step) if (blank(at)) return at
    return to
  }
  const row = (y) => isBlankLine(context.getImageData(padded.x, y, padded.width, 1), background)
  const top = inward(padded.y, box.y, row)
  const bottom = inward(bottom0, box.y + box.height - 1, row)
  const height = bottom - top + 1
  const column = (x) => isBlankLine(context.getImageData(x, top, 1, height), background)
  const left = inward(padded.x, box.x, column)
  const right = inward(right0, box.x + box.width - 1, column)
  return { x: left, y: top, width: right - left + 1, height }
}

export function checkCrop({ rect, pageWidth, pageHeight, ink }) {
  const area = (rect.width * rect.height) / (pageWidth * pageHeight)
  if (rect.width < 24 || rect.height < 16 || area < MIN_AREA) {
    return { ok: false, reason: 'The detected area was too small.' }
  }
  if (ink < MIN_INK) return { ok: false, reason: 'The detected area was blank.' }
  if (area > MAX_AREA) {
    return { ok: true, review: 'This picture covers almost the whole page. Adjust the crop.' }
  }
  return { ok: true }
}

function newCanvas(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const context = canvas.getContext('2d')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  return { canvas, context }
}

export function cropCanvas(page, rect) {
  const { canvas, context } = newCanvas(rect.width, rect.height)
  context.drawImage(page, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height)
  return canvas
}

function scaledCanvas(source, scale) {
  const { canvas, context } = newCanvas(source.width * scale, source.height * scale)
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

const toBlob = (canvas, type, quality) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality))

export async function cropBlob(canvas) {
  const png = await toBlob(canvas, 'image/png')
  if (png && png.size <= MAX_UPLOAD_BYTES) return png
  return pageBlob(canvas)
}

export async function pageBlob(canvas) {
  let current = canvas
  for (let attempt = 0; attempt < 4; attempt++) {
    const jpeg = await toBlob(current, 'image/jpeg', 0.88)
    if (jpeg && jpeg.size <= MAX_UPLOAD_BYTES) return jpeg
    current = scaledCanvas(current, 0.75)
  }
  throw new Error('That picture is too large to upload.')
}

async function openPdf(file) {
  const pdfjs = await import('pdfjs-dist')
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  return {
    pageCount: pdf.numPages,
    async render(number) {
      const page = await pdf.getPage(number)
      const base = page.getViewport({ scale: 1 })
      const scale = Math.min(3, MAX_PAGE_SIDE / Math.max(base.width, base.height))
      const viewport = page.getViewport({ scale })
      const { canvas } = newCanvas(viewport.width, viewport.height)
      await page.render({ canvas, viewport }).promise
      return canvas
    },
  }
}

async function openPicture(file) {
  const bitmap = await createImageBitmap(file)
  return {
    pageCount: 1,
    async render() {
      const scale = Math.min(1, 4096 / Math.max(bitmap.width, bitmap.height))
      return scaledCanvas(bitmap, scale)
    },
  }
}

export async function openPageSource(file) {
  const name = String(file?.name ?? '').toLowerCase()
  const opened =
    name.endsWith('.pdf') || file?.type === 'application/pdf'
      ? await openPdf(file)
      : file?.type?.startsWith('image/') || /\.(png|jpe?g|webp)$/.test(name)
        ? await openPicture(file)
        : null
  if (!opened) return null
  const pages = new Map()
  return {
    pageCount: opened.pageCount,
    page(number) {
      if (!pages.has(number)) pages.set(number, opened.render(number))
      return pages.get(number)
    },
  }
}

function withoutVisuals(card) {
  const rest = { ...card }
  delete rest.visuals
  return rest
}

export async function attachVisuals(cards, { source, upload }) {
  if (!cards.some((card) => card.visuals?.length)) return cards.map(withoutVisuals)

  const pageUploads = new Map()
  const uploadPage = (number, canvas) => {
    if (!pageUploads.has(number)) pageUploads.set(number, pageBlob(canvas).then(upload))
    return pageUploads.get(number)
  }

  const results = []
  for (const card of cards) {
    const visuals = (card.visuals ?? []).slice(0, MAX_CARD_IMAGES)
    if (visuals.length === 0) {
      results.push(withoutVisuals(card))
      continue
    }
    const images = []
    const missing = []
    for (const visual of visuals) {
      const note = { page: visual.page, kind: visual.kind }
      if (!source || visual.page > source.pageCount) {
        missing.push({ ...note, reason: 'The page could not be found in your file.' })
        continue
      }
      try {
        const page = await source.page(visual.page)
        const rect = trimToWhitespace(
          page.getContext('2d'),
          boxToRect(visual.box, page.width, page.height),
          boxToRect(visual.box, page.width, page.height, 0),
        )
        const crop = cropCanvas(page, rect)
        const pixels = crop.getContext('2d').getImageData(0, 0, crop.width, crop.height)
        const check = checkCrop({
          rect,
          pageWidth: page.width,
          pageHeight: page.height,
          ink: inkRatio(pixels),
        })
        if (!check.ok) {
          missing.push({ ...note, reason: check.reason })
          continue
        }
        const path = await upload(await cropBlob(crop))
        const pagePath = await uploadPage(visual.page, page)
        images.push({
          path,
          kind: visual.kind,
          ...(visual.text ? { text: visual.text } : {}),
          source: { path: pagePath, box: rectToBox(rect, page.width, page.height), page: visual.page },
          ...(check.review ? { review: check.review } : {}),
        })
      } catch {
        missing.push({ ...note, reason: 'The picture could not be cropped or uploaded.' })
      }
    }
    results.push({
      ...withoutVisuals(card),
      ...(images.length > 0 ? { images, imagePath: images[0].path } : {}),
      ...(missing.length > 0 ? { missingVisuals: missing } : {}),
    })
  }
  return results
}
